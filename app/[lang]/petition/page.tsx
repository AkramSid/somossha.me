import Link from 'next/link'
import { notFound } from 'next/navigation'
import { fetchAllPetitionTotals, fetchPetitions } from '@/lib/petitions'
import { isLang, path, pick, strings, type Lang } from '@/lib/i18n'
import { districtById } from '@/lib/registry/geography'
import PetitionMeter from '@/components/PetitionMeter'
import ShareLink from '@/components/ShareLink'
import { officeById } from '@/lib/registry/offices'

export const revalidate = 30

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params
  const s = strings(isLang(lang) ? lang : 'bn')
  return { title: `${s.petition.title} | ${s.brand.name}` }
}

export default async function Petitions({ params }: { params: Promise<{ lang: string }> }) {
  const { lang: raw } = await params
  if (!isLang(raw)) notFound()
  const lang: Lang = raw
  const s = strings(lang)
  const p = (href: string) => path(lang, href)

  const [list, totals] = await Promise.all([fetchPetitions(), fetchAllPetitionTotals()])

  return (
    <main className="mx-auto max-w-4xl px-5 py-12">
      <h1 className="text-3xl">{s.petition.title}</h1>
      <p className="mt-3 max-w-2xl text-ink-soft">{s.petition.lead}</p>
      <Link href={p('/petition/new')}
            className="mt-6 inline-block bg-brand px-5 py-3 font-medium text-white transition hover:bg-brand-deep">
        {s.petition.startNew}
      </Link>

      {list.length === 0 ? (
        <p className="mt-12 border border-dashed border-line px-6 py-12 text-center text-sm text-ink-mute">{s.petition.none}</p>
      ) : (
        <ul className="mt-10 space-y-4">
          {list.map(pt => {
            // The server's figures are the first paint; the meter keeps them
            // moving. Every meter on the page shares one poll, so a list of
            // fifty costs the same request as a list of one.
            const t = totals.get(pt.id) ?? {
              signatures: 0, directSignatures: 0, inheritedSupport: 0,
              takaLost: 0, daysLost: 0, threshold: pt.threshold, ready: false,
            }
            return (
              // `relative`, with the share control positioned over the card
              // rather than inside the Link. Nesting a button inside an anchor
              // is invalid HTML and browsers resolve it by dropping one of them.
              <li key={pt.id} className="relative border border-line p-5 transition hover:border-brand">
                <ShareLink
                  url={path(lang, `/petition/${pt.id}`)}
                  title={pt.title}
                  text={s.petition.shareMessage(pt.title)}
                  lang={lang}
                  className="absolute top-3 right-3 z-10"
                />
                <Link href={path(lang, `/petition/${pt.id}`)}>
                  {/* Right padding clears the share control on a narrow screen,
                      where the office line is the thing that would run under it. */}
                  <p className="mb-1 pr-10 text-xs text-ink-mute">
                    {pick(officeById(pt.officeId), lang)} · {pick(districtById(pt.districtId), lang)}
                    {' › '}<span className="text-brand">{pick(officeById(pt.addressedTo), lang)}</span>
                  </p>
                  <h2 className="mb-2 text-lg font-semibold">{pt.title}</h2>
                  <PetitionMeter id={pt.id} initial={t} lang={lang} />
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </main>
  )
}
