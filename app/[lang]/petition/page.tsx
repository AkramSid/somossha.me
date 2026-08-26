import Link from 'next/link'
import { notFound } from 'next/navigation'
import { fetchAllPetitionTotals, fetchPetitions } from '@/lib/petitions'
import { fmt } from '@/lib/format'
import { isLang, path, pick, strings, type Lang } from '@/lib/i18n'
import { districtById } from '@/lib/registry/geography'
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
  const f = fmt(lang)
  const p = (href: string) => path(lang, href)

  const [list, totals] = await Promise.all([fetchPetitions(), fetchAllPetitionTotals()])

  return (
    <main className="mx-auto max-w-4xl px-5 py-12">
      <h1 className="text-3xl">{s.petition.title}</h1>
      <p className="mt-3 max-w-2xl text-ink-soft">{s.petition.lead}</p>
      <Link href={p('/petition/new')}
            className="mt-6 inline-block rounded-md bg-brand px-5 py-3 font-medium text-white transition hover:bg-brand-deep">
        {s.petition.startNew}
      </Link>

      {list.length === 0 ? (
        <p className="mt-12 rounded-lg border border-dashed border-line px-6 py-12 text-center text-sm text-ink-mute">{s.petition.none}</p>
      ) : (
        <ul className="mt-10 space-y-4">
          {list.map(pt => {
            const t = totals.get(pt.id)
            const sig = t?.signatures ?? 0
            const need = t?.threshold ?? pt.threshold
            const pct = Math.min(100, Math.round((sig / Math.max(1, need)) * 100))
            return (
              <li key={pt.id} className="rounded-lg border border-line p-5 transition hover:border-brand">
                <Link href={path(lang, `/petition/${pt.id}`)}>
                  <p className="mb-1 text-xs text-ink-mute">
                    {pick(officeById(pt.officeId), lang)} · {pick(districtById(pt.districtId), lang)}
                    {' › '}<span className="text-brand">{pick(officeById(pt.addressedTo), lang)}</span>
                  </p>
                  <h2 className="mb-2 text-lg font-semibold">{pt.title}</h2>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-line">
                    <div className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
                  </div>
                  <p className="tnum mt-2 mb-0 text-sm text-ink-soft">
                    {f.num(sig)} / {f.num(need)} {s.petition.signatures}
                    {t && t.takaLost > 0 && <> · {f.cur}{f.taka(t.takaLost)} {s.petition.lossSuffix}</>}
                  </p>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </main>
  )
}
