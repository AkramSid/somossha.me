import Link from 'next/link'
import { notFound } from 'next/navigation'
import TransparencyGrid from '@/components/TransparencyGrid'
import { fetchPlaceRows } from '@/lib/db'
import { fmt } from '@/lib/format'
import { isLang, path, strings, type Lang } from '@/lib/i18n'
import { pageMeta } from '@/lib/seo'
import { parseView } from '@/lib/model/places'
import { MIN_REPORTS } from '@/lib/model/transparency'

/**
 * The place-level index.
 *
 * `revalidate = 0` rather than the 60 the rest of the site uses. Every other
 * page here is a document that happens to carry figures and is fine a minute
 * stale; this one is a live instrument the reader filters and re-filters, and
 * an ISR copy would hand two people at the same URL two different grids with no
 * way to tell which was older. The client re-reads on its own interval from
 * here on, so the cost is one query per visit, over a nine-column projection.
 *
 * IT READS THE FILTERS OUT OF THE QUERY STRING, so a link to a narrowed grid
 * opens narrowed on its first paint rather than opening the national default
 * and correcting itself. That is what makes the citation under the grid a real
 * one: the URL in the sentence reopens the table the sentence describes.
 */
export const revalidate = 0

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params
  const l: Lang = isLang(lang) ? lang : 'bn'
  const s = strings(l)
  return pageMeta(l, '/transparency', `${s.grid.title} | ${s.brand.name}`, s.grid.lead)
}

export default async function Transparency({
  params, searchParams,
}: {
  params: Promise<{ lang: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const { lang: raw } = await params
  if (!isLang(raw)) notFound()
  const lang: Lang = raw
  const s = strings(lang)
  const f = fmt(lang)
  const p = (href: string) => path(lang, href)

  const [rows, view] = await Promise.all([fetchPlaceRows(), searchParams.then(parseView)])

  return (
    <main className="shell py-12">
      <h1 className="text-3xl">{s.grid.title}</h1>
      <p className="mt-3 max-w-3xl text-ink-soft">{s.grid.lead}</p>

      <div className="mt-6 grid gap-3 border border-line bg-paper-dim p-5 sm:grid-cols-2">
        <div>
          <h2 className="text-lg">{s.offices.howTitle}</h2>
          <p className="mt-2 mb-0 text-sm leading-relaxed text-ink-soft">{s.grid.method}</p>
        </div>
        <div>
          <h2 className="text-lg">{s.grid.level.upazila}</h2>
          <p className="mt-2 mb-0 text-sm leading-relaxed text-ink-soft">{s.grid.noMunicipality}</p>
        </div>
      </div>

      <div className="mt-10">
        <TransparencyGrid initialRows={rows} lang={lang} view={view}
                          fetchedAt={new Date().toISOString()} />
      </div>

      <p className="mt-16 text-sm text-ink-mute">
        {s.offices.title}:{' '}
        <Link href={p('/offices')} className="text-brand underline">{s.nav.offices}</Link>
        {' · '}
        <Link href={p('/explore')} className="text-brand underline">{s.nav.data}</Link>
      </p>
      <p className="mt-2 mb-0 text-xs text-ink-mute">{s.offices.guard(f.num(MIN_REPORTS))}</p>
    </main>
  )
}
