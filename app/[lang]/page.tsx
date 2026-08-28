import Link from 'next/link'
import { notFound } from 'next/navigation'
import { fetchCategoryTotals, fetchDistrictTotals, fetchRecentReports, fetchServiceGrid, fetchServiceTotals, fetchTopReports, fetchTotals } from '@/lib/db'
import { duration, fmt } from '@/lib/format'
import { isLang, path, pick, strings, type Lang } from '@/lib/i18n'
import { CATEGORIES, GROUPS, categoriesIn, categoryById } from '@/lib/registry/categories'
import { districtById } from '@/lib/registry/geography'
import { BRANCHES, officeById } from '@/lib/registry/offices'
import { Donut } from '@/components/Charts'
import { Mark } from '@/components/Logo'
import BlockMotto from '@/components/BlockMotto'
import LiveCount from '@/components/LiveCount'
import LiveFeed from '@/components/LiveFeed'
import ServiceOutcomes from '@/components/ServiceOutcomes'

// The counters are the product, so they are re-read often but never per-request:
// a front page that hits the database on every hit is a front page that falls
// over on the day it matters.
export const revalidate = 60

export default async function Home({ params }: { params: Promise<{ lang: string }> }) {
  const { lang: raw } = await params
  if (!isLang(raw)) notFound()
  const lang: Lang = raw
  const s = strings(lang)
  const f = fmt(lang)
  const p = (href: string) => path(lang, href)

  const [{ totals: t, ok }, cats, districts, top, recent, { totals: svc }, grid] = await Promise.all([
    fetchTotals(), fetchCategoryTotals(), fetchDistrictTotals(), fetchTopReports(6), fetchRecentReports(12),
    fetchServiceTotals(), fetchServiceGrid(),
  ])
  const preLaunch = t.reports === 0

  return (
    <main className="shell py-12">
      {preLaunch && (
        <p className="mb-6 border border-brand/30 bg-brand-tint px-4 py-2.5 text-sm leading-relaxed text-ink-soft">
          <strong className="text-brand">{s.home.preLaunchLead}</strong> {s.home.preLaunch}
        </p>
      )}

      <section className="mb-12 overflow-hidden">
        <BlockMotto className="h-auto w-64 text-brand sm:w-80" />
        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-ink-soft">{s.brand.tagline}</p>
      </section>

      {/* The human number first. Taka and days are the accounting; this is who
          the accounting is about, and it is the figure a reader repeats. */}
      <section className="relative mb-6 overflow-hidden border border-brand/30 bg-brand-tint px-6 py-5">
        <Mark
          aria-hidden
          faceFill="none"
          className="pointer-events-none absolute -top-10 -right-6 hidden h-44 w-auto rotate-6 text-brand/20 select-none sm:block"
        />
        <div className="relative flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <p className="tnum mb-0 text-2xl font-extrabold text-ink sm:text-3xl">
            <span className="text-brand">{f.people(t.victims)}</span> {s.home.victims}{' '}
            <span className="text-brand">{f.num(t.reports)}</span> {s.home.inIssues}
          </p>
          <LiveCount className="my-1 text-sm text-ink-soft" lang={lang} />
        </div>
        <p className="mt-2 mb-0 text-sm text-ink-soft">{s.home.victimsNote}</p>
      </section>

      {/* Three ledgers, three numbers, each labelled with what it actually is.
          They are never added together, see lib/model/ledger.ts. */}
      <section className="grid gap-4 sm:grid-cols-3">
        {/* HOURS, not days. citizen_days counts only reports filed in whole
            days, so a ledger built entirely of morning-long counter visits
            printed a confident "0 days" underneath a real money figure. An
            empty measure says nothing at all rather than saying zero. */}
        <Ledger
          bn={s.home.ledgerCitizen}
          figure={`${f.cur}${f.taka(t.citizenTaka)}`}
          second={t.citizenHours > 0 ? duration(t.citizenHours, lang) : null}
          third={t.leaveDays > 0 ? s.home.leaveBurned(f.days(t.leaveDays)) : null}
          note={s.home.ledgerCitizenNote}
        />
        <Ledger
          bn={s.home.ledgerPublic}
          figure={`${f.cur}${f.taka(t.publicTaka)}`}
          second={t.publicReports > 0 ? `${f.num(t.publicReports)} ${s.home.projectsOrTenders}` : null}
          note={s.home.ledgerPublicNote}
          estimateLabel={s.home.estimate}
        />
        <Ledger
          bn={s.home.ledgerPeople}
          figure={f.people(t.peopleAffected)}
          second={`${f.num(t.reports)} ${s.home.verifiedReports}`}
          note={s.home.ledgerPeopleNote}
        />
      </section>

      {!ok && <p className="mt-3 text-sm text-brand">{s.home.unavailable}</p>}

      <div className="mt-8 flex flex-wrap gap-3">
        <Link href={p('/report')} className="bg-brand px-5 py-3 font-medium text-white transition hover:bg-brand-deep">
          {s.home.ctaReport}
        </Link>
        <Link href={p('/explore')} className="border border-line px-5 py-3 font-medium text-ink-soft transition hover:border-brand hover:text-brand">
          {s.home.ctaExplore}
        </Link>
      </div>

      {/* The feed sits directly under the ledgers: the figures say how much,
          this says what is arriving, and it is the reason to come back. */}
      <LiveFeed initial={recent} lang={lang} />

      {/* Rates, and the denominator they are computed over. Placed after the
          feed and before the charts: it is the answer to the question the feed
          provokes, which is "how often does this happen". */}
      <ServiceOutcomes totals={svc} grid={grid} lang={lang} />


      {top.length > 0 && (
        <section className="mt-20">
          <h2 className="text-2xl">{s.home.mostSerious}</h2>
          <p className="mt-2 max-w-3xl text-ink-soft">{s.home.mostSeriousNote}</p>
          <ul className="mt-6 divide-y divide-line border-y border-line">
            {top.map(r => {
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
        </section>
      )}

      <section className="mt-20 grid gap-x-12 gap-y-10 lg:grid-cols-2 lg:items-start">
        <div>
          <h2 className="text-2xl">{s.home.byCategory}</h2>
          <p className="mt-2 text-sm text-ink-mute lg:min-h-10">
            {s.home.byCategoryNote}{' '}
            <Link href={p('/explore')} className="text-brand underline">{s.home.inData}</Link>.
          </p>
          <div className="mt-6">
            <Donut
              lang={lang}
              emptyLabel={s.home.noReports}
              slices={cats.map(c => ({
                id: c.category,
                label: pick(categoryById(c.category), lang) || c.category,
                value: c.reports,
              }))}
            />
          </div>
        </div>
        <div>
          <h2 className="text-2xl">{s.home.byDistrict}</h2>
          <p className="mt-2 text-sm text-ink-mute lg:min-h-10">
            {s.home.byDistrictNote}{' '}
            <Link href={p('/explore')} className="text-brand underline">{s.home.inData}</Link>.
          </p>
          <div className="mt-6">
            {districts.length === 0 ? (
              <div className="flex h-56 items-center justify-center border border-dashed border-line text-sm text-ink-mute">
                {s.home.noReports}
              </div>
            ) : (
              <ul className="space-y-2">
                {districts.slice(0, 8).map(d => (
                  <li key={d.districtId} className="flex justify-between border-b border-line pb-1.5 text-sm">
                    <span className="text-ink-soft">{pick(districtById(d.districtId), lang) || d.districtId}</span>
                    <span className="tnum text-ink">{f.num(d.reports)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* mb-16 is load-bearing: this is the last section on the page and the
          footer opens with the creed at full weight. Without it the taxonomy
          and the creed read as one block. */}
      <section id="kinds" className="mt-20 mb-16 scroll-mt-24">
        <h2 className="text-2xl">{s.home.coverage}</h2>
        <p className="mt-2 max-w-3xl text-ink-soft">{s.home.coverageNote}</p>
        <div className="mt-6 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
          {GROUPS.map(g => (
            <div key={g.id}>
              <h3 className="text-sm font-semibold text-brand">{pick(g, lang)}</h3>
              {/* On a phone the column is full width, so the kinds run side by
                  side as chips (the same shape the report form uses) instead of
                  one per line. From sm up the column is narrow and a plain
                  stacked list reads better.

                  Every kind is a link to its own page. This was the longest
                  list on the site and the only one that went nowhere: a reader
                  who recognised what happened to them had no way through from
                  the word to the complaints filed under it.

                  No slice. It used to show six per group, which was fine while
                  the list was decoration and wrong the moment it became
                  navigation: four of the ten service kinds had no link on the
                  page at all. Showing all of them also makes the count below
                  describe what is on screen rather than a total for a list the
                  reader cannot see the end of. */}
              <ul className="mt-2 flex flex-wrap gap-1.5 sm:block sm:space-y-1">
                {categoriesIn(g.id).map(c => (
                  <li key={c.id}>
                    <Link
                      href={p(`/c/${c.id}`)}
                      className="block border border-line px-2.5 py-1 text-sm text-ink-soft transition hover:border-brand hover:text-brand sm:border-0 sm:px-0 sm:py-0.5 sm:hover:underline sm:hover:decoration-brand sm:hover:underline-offset-4"
                    >
                      {pick(c, lang)}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="mt-6 text-sm text-ink-mute">
          {s.home.coverageCount(f.num(CATEGORIES.length), f.num(BRANCHES.length))}
        </p>
      </section>
    </main>
  )
}

function Ledger({
  bn, figure, second, third, note, estimateLabel,
}: {
  bn: string; figure: string
  /** Null when there is nothing measured. A ledger that prints "0 days"
   *  under a real figure looks broken and reads as a claim that no time was
   *  lost, which is not what an absent measurement means. */
  second: string | null
  third?: string | null
  note: string; estimateLabel?: string
}) {
  return (
    <div className="border border-line bg-paper-dim p-6">
      <div className="flex items-center gap-2">
        <h2 className="text-sm font-semibold tracking-wide text-ink-mute uppercase">{bn}</h2>
        {estimateLabel && (
          <span className="border border-line px-2 py-0.5 text-[10px] text-ink-mute">{estimateLabel}</span>
        )}
      </div>
      <p className="tnum mt-3 mb-0 text-3xl font-extrabold tracking-tight text-brand">{figure}</p>
      {second && <p className="tnum mt-1 mb-0 text-sm text-ink-soft">{second}</p>}
      {third && <p className="tnum mt-0.5 mb-0 text-sm font-medium text-ink-soft">{third}</p>}
      <p className="mt-3 mb-0 text-xs leading-relaxed text-ink-mute">{note}</p>
    </div>
  )
}
