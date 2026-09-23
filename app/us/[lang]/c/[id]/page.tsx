import Link from 'next/link'
import { notFound } from 'next/navigation'
import { fetchCategoryTotalsUs } from '@/lib/db'
import { fmt } from '@/lib/us-format'
import { isUsLang, path, strings, type UsLang } from '@/lib/us-i18n'
import { US_CATEGORIES, US_GROUPS, usCategoriesIn, usCategoryById } from '@/lib/registry/us-categories'
import type { LossClass } from '@/lib/registry/categories'

/**
 * One kind of wrongdoing, and every published US report filed under it.
 * Direct analog of `app/[lang]/c/[id]/page.tsx`. No report list section: with
 * zero US reports possible today (the report form does not exist), a list
 * that can only ever render empty is a stat box, not a list — see the section
 * below for that honest version instead of a component built to hold rows
 * that cannot exist yet.
 */
export const revalidate = 60

export function generateStaticParams() {
  return US_CATEGORIES.map(c => ({ id: c.id }))
}

export async function generateMetadata({ params }: { params: Promise<{ lang: string; id: string }> }) {
  const { lang, id } = await params
  const l: UsLang = isUsLang(lang) ? lang : 'en'
  const s = strings(l)
  const c = usCategoryById(id)
  if (!c) return {}
  return { title: `${l === 'es' ? c.es : c.en} | ${s.brand.name}` }
}

export default async function UsCategoryPage({ params }: { params: Promise<{ lang: string; id: string }> }) {
  const { lang: raw, id } = await params
  if (!isUsLang(raw)) notFound()
  const lang: UsLang = raw
  const cat = usCategoryById(id)
  if (!cat) notFound()

  const s = strings(lang)
  const f = fmt(lang)
  const p = (href: string) => path(lang, href)

  const cats = await fetchCategoryTotalsUs()
  const totals = cats.find(c => c.category === cat.id)
  const group = US_GROUPS.find(g => g.id === cat.group)
  const siblings = usCategoriesIn(cat.group).filter(c => c.id !== cat.id)
  const name = lang === 'es' ? cat.es : cat.en

  const lossLabel: Record<LossClass, string> = {
    citizen_money: s.cat.lossMoney,
    citizen_time: s.cat.lossTime,
    public_money: s.cat.lossPublic,
    people: s.cat.lossPeople,
  }

  return (
    <main className="shell py-12">
      <p className="text-xs tracking-[0.12em] text-ink-mute uppercase">
        {s.cat.kicker}
        {group && <> · <span className="text-brand">{lang === 'es' ? group.es : group.en}</span></>}
      </p>
      <h1 className="mt-2 text-3xl">{name}</h1>

      <p className="mt-3 max-w-2xl text-ink-soft">
        <span className="text-ink-mute">{s.cat.hintLead}:</span> {lang === 'es' ? cat.hint.es : cat.hint.en}
      </p>

      <ul className="mt-5 flex flex-wrap gap-2">
        {cat.losses.map(l => (
          <li key={l} className="border border-line px-2.5 py-1 text-xs text-ink-mute">
            {lossLabel[l]}
          </li>
        ))}
      </ul>

      <section className="mt-10 grid gap-4 sm:grid-cols-3">
        <Stat label={s.cat.statReports} value={f.count(totals?.reports ?? 0)} />
        <Stat label={s.cat.statCitizen} value={`${f.cur}${f.dollars(totals?.citizenDollars ?? 0)}`} />
        <Stat label={s.cat.statPublic} value={`${f.cur}${f.dollars(totals?.publicDollars ?? 0)}`} />
      </section>

      <section className="mt-16">
        <h2 className="text-2xl">{s.cat.listTitle}</h2>
        <p className="mt-6 border border-dashed border-line px-6 py-10 text-center text-sm text-ink-mute">
          {s.cat.empty} {s.cat.emptyCta}
        </p>
      </section>

      <div className="mt-10 flex flex-wrap gap-3">
        <Link href={p('/report')} className="bg-brand px-5 py-3 font-medium text-white transition hover:bg-brand-deep">
          {s.cat.file}
        </Link>
        <Link href="#kinds" className="border border-line px-5 py-3 font-medium text-ink-soft transition hover:border-brand hover:text-brand">
          {s.cat.allKinds}
        </Link>
      </div>

      {siblings.length > 0 && (
        <section className="mt-16 border-t border-line pt-8">
          <h2 className="text-sm font-semibold text-brand">{s.cat.siblings}</h2>
          <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
            {siblings.map(c => (
              <li key={c.id}>
                <Link href={p(`/c/${c.id}`)} className="text-sm text-ink-soft underline decoration-line underline-offset-4 transition hover:text-brand hover:decoration-brand">
                  {lang === 'es' ? c.es : c.en}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="border border-line bg-paper-dim p-5">
      <p className="mb-1 text-xs tracking-wide text-ink-mute uppercase">{label}</p>
      <p className="tnum mb-0 text-2xl font-extrabold text-brand">{value}</p>
    </div>
  )
}
