import Link from 'next/link'
import { notFound } from 'next/navigation'
import { fetchCategoryTotals, fetchReportsInCategory } from '@/lib/db'
import { fmt } from '@/lib/format'
import { isLang, path, pick, strings, type Lang } from '@/lib/i18n'
import { CATEGORIES, GROUPS, categoriesIn, categoryById, type LossClass } from '@/lib/registry/categories'
import { districtById } from '@/lib/registry/geography'
import { officeById } from '@/lib/registry/offices'

/**
 * One kind of wrongdoing, and every published complaint filed under it.
 *
 * The taxonomy on the front page listed forty-three kinds and none of them went
 * anywhere, so the longest list on the site was the one part of it a reader
 * could not act on. Each kind is now a page: what falls under it, what the
 * ledger has recorded against it, and the complaints themselves.
 *
 * The id is the registry id, not a slug and not a query string. `/c/ghush` is
 * stable, citable and independent of how the front page happens to be laid out,
 * and a bad id is a 404 rather than an empty filtered list, which would read as
 * "nothing has happened here" when it means "no such kind exists".
 */
export const revalidate = 60

export async function generateStaticParams() {
  return CATEGORIES.map(c => ({ id: c.id }))
}

export async function generateMetadata({ params }: { params: Promise<{ lang: string; id: string }> }) {
  const { lang, id } = await params
  const l: Lang = isLang(lang) ? lang : 'bn'
  const c = categoryById(id)
  if (!c) return {}
  return { title: `${pick(c, l)} | ${strings(l).brand.name}` }
}

export default async function CategoryPage({ params }: { params: Promise<{ lang: string; id: string }> }) {
  const { lang: raw, id } = await params
  if (!isLang(raw)) notFound()
  const lang: Lang = raw
  const cat = categoryById(id)
  if (!cat) notFound()

  const s = strings(lang)
  const f = fmt(lang)
  const p = (href: string) => path(lang, href)

  const [reports, cats] = await Promise.all([fetchReportsInCategory(cat.id), fetchCategoryTotals()])
  const totals = cats.find(c => c.category === cat.id)
  const group = GROUPS.find(g => g.id === cat.group)
  const siblings = categoriesIn(cat.group).filter(c => c.id !== cat.id)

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
        {group && <> · <span className="text-brand">{pick(group, lang)}</span></>}
      </p>
      <h1 className="mt-2 text-3xl">{pick(cat, lang)}</h1>

      {/* `hint` exists in Bangla only. Printing it on the English page would put
          untranslated source copy under an English heading, which is worse than
          leaving the line out. See the house rule in lib/i18n.ts. */}
      {/* Shown in both languages now that every category carries an English
          hint. It was Bangla-only because the registry had one hint and it was
          Bangla, so an English reader got no description at all. */}
      <p className="mt-3 max-w-2xl text-ink-soft">
        <span className="text-ink-mute">{s.cat.hintLead}:</span> {pick(cat.hint, lang)}
      </p>

      <ul className="mt-5 flex flex-wrap gap-2">
        {cat.losses.map(l => (
          <li key={l} className="rounded-surface border border-line px-2.5 py-1 text-xs text-ink-mute">
            {lossLabel[l]}
          </li>
        ))}
      </ul>

      <section className="mt-10 grid gap-4 sm:grid-cols-3">
        <Stat label={s.cat.statReports} value={f.num(totals?.reports ?? 0)} />
        <Stat label={s.cat.statCitizen} value={`${f.cur}${f.taka(totals?.citizenTaka ?? 0)}`} />
        <Stat label={s.cat.statPublic} value={`${f.cur}${f.taka(totals?.publicTaka ?? 0)}`} />
      </section>

      <section className="mt-16">
        <h2 className="text-2xl">{s.cat.listTitle}</h2>
        {reports.length === 0 ? (
          <p className="rounded-surface mt-6 border border-dashed border-line px-6 py-10 text-center text-sm text-ink-mute">
            {s.cat.empty} {s.cat.emptyCta}
          </p>
        ) : (
          <>
            <p className="mt-2 max-w-3xl text-sm text-ink-mute">{s.cat.listNote}</p>
            <ul className="mt-6 divide-y divide-line border-y border-line">
              {reports.map(r => {
                const d = districtById(r.districtId)
                const o = officeById(r.officeId)
                return (
                  <li key={r.id}>
                    <Link href={p(`/r/${r.id}`)} className="group flex flex-wrap items-baseline gap-x-3 gap-y-1 py-4">
                      <span className="flex-1 font-medium text-ink group-hover:text-brand">{r.subject}</span>
                      <span className="text-sm text-ink-mute">
                        {pick(o, lang)}{d ? ` · ${pick(d, lang)}` : ''}
                      </span>
                      {r.takaLost > 0 && <span className="tnum text-sm text-brand">{f.cur}{f.taka(r.takaLost)}</span>}
                      {r.publicAmount > 0 && (
                        <span className="tnum text-sm text-brand">
                          {f.cur}{f.taka(r.publicAmount)} ({s.home.govtPublic})
                        </span>
                      )}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </section>

      <div className="mt-10 flex flex-wrap gap-3">
        <Link href={p('/report')} className="rounded-surface bg-brand px-5 py-3 font-medium text-white transition hover:bg-brand-deep">
          {s.cat.file}
        </Link>
        {/* The directory is in the footer of every page now, so this is an
            anchor on the page you are already on. */}
        <Link href="#kinds" className="rounded-surface border border-line px-5 py-3 font-medium text-ink-soft transition hover:border-brand hover:text-brand">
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
                  {pick(c, lang)}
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
    <div className="rounded-surface border border-line bg-paper-dim p-5">
      <p className="mb-1 text-xs tracking-wide text-ink-mute uppercase">{label}</p>
      <p className="tnum mb-0 text-2xl font-extrabold text-brand">{value}</p>
    </div>
  )
}
