import Link from 'next/link'
import { notFound } from 'next/navigation'
import { fetchAllPetitionTotals, fetchPetitions } from '@/lib/petitions'
import { fmt } from '@/lib/format'
import { isLang, path, pick, strings, type Lang } from '@/lib/i18n'
import { pageMeta } from '@/lib/seo'
import { districtById } from '@/lib/registry/geography'
import PetitionMeter from '@/components/PetitionMeter'
import ShareLink from '@/components/ShareLink'
import { officeById } from '@/lib/registry/offices'

export const revalidate = 30

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params
  const l: Lang = isLang(lang) ? lang : 'bn'
  const s = strings(l)
  return pageMeta(l, '/petition', `${s.petition.title} | ${s.brand.name}`, s.petition.lead)
}

export default async function Petitions({ params }: { params: Promise<{ lang: string }> }) {
  const { lang: raw } = await params
  if (!isLang(raw)) notFound()
  const lang: Lang = raw
  const s = strings(lang)
  const f = fmt(lang)
  const p = (href: string) => path(lang, href)

  const [list, totals] = await Promise.all([fetchPetitions(), fetchAllPetitionTotals()])

  // Every figure is counted, never estimated. Signatures sum across petitions
  // because a signature belongs to one petition and cannot be double counted;
  // the taka and days each petition carries are deliberately NOT summed here,
  // because two petitions may rest on the same report and adding them would
  // invent loss that nobody suffered twice.
  const signatures = list.reduce((n, pt) => n + (totals.get(pt.id)?.signatures ?? 0), 0)
  const ready = list.filter(pt => totals.get(pt.id)?.ready).length
  const offices = new Set(list.map(pt => pt.addressedTo)).size

  return (
    <main className="shell py-12">
      <h1 className="text-3xl">{s.petition.title}</h1>
      <p className="mt-3 max-w-3xl text-ink-soft">{s.petition.lead}</p>
      <Link href={p('/petition/new')}
            className="mt-6 inline-block bg-brand px-5 py-3 font-medium text-white transition hover:bg-brand-deep">
        {s.petition.startNew}
      </Link>

      <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label={s.petition.statOpen} value={f.num(list.length)} />
        <Stat label={s.petition.statSignatures} value={f.num(signatures)} />
        <Stat label={s.petition.statReady} value={f.num(ready)} />
        <Stat label={s.petition.statOffices} value={f.num(offices)} />
      </div>

      {/* The same shape as the transparency index: the method sits above the
          instrument, in the reader's language, rather than in a help page
          nobody opens. */}
      <div className="mt-6 grid gap-6 border border-line bg-paper-dim p-5 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <h2 className="text-lg">{s.petition.howTitle}</h2>
          <p className="mt-2 mb-0 text-sm leading-relaxed text-ink-soft">{s.petition.howNote}</p>
        </div>
        <div>
          <h2 className="text-lg">{s.petition.barTitle}</h2>
          <p className="mt-2 mb-0 text-sm leading-relaxed text-ink-soft">{s.petition.barNote}</p>
        </div>
        <div>
          <h2 className="text-lg">{s.petition.sourceTitle}</h2>
          <p className="mt-2 mb-0 text-sm leading-relaxed text-ink-soft">{s.petition.sourceNote}</p>
        </div>
      </div>

      {list.length === 0 ? (
        <p className="mt-12 border border-dashed border-line px-6 py-12 text-center text-sm text-ink-mute">{s.petition.none}</p>
      ) : (
        <ul className="mt-10 grid gap-4 lg:grid-cols-2">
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

      <p className="mt-16 text-sm text-ink-mute">
        <Link href={p('/')} className="text-brand underline">{s.nav.ledger}</Link>
        {' · '}
        <Link href={p('/transparency')} className="text-brand underline">{s.nav.grid}</Link>
        {' · '}
        <Link href={p('/offices')} className="text-brand underline">{s.nav.offices}</Link>
      </p>
    </main>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="border border-line bg-paper-dim px-4 py-3">
      <p className="mb-1 text-xs tracking-wide text-ink-mute uppercase">{label}</p>
      <p className="mb-0 text-2xl font-bold">{value}</p>
    </div>
  )
}
