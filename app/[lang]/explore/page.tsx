import Link from 'next/link'
import { notFound } from 'next/navigation'
import { fetchCategoryTotals, fetchDistrictTotals, fetchOfficeTotals, fetchPatternRows, fetchTotals } from '@/lib/db'
import { MIN_CORPUS, detectPatterns } from '@/lib/model/patterns'
import { BarList, Donut, Scatter, SegmentBar } from '@/components/Charts'
import ChartCite from '@/components/ChartCite'
import { MIN_FOR_RATE } from '@/lib/model/service'
import { duration, fmt } from '@/lib/format'
import { isLang, path, pick, strings, type Lang } from '@/lib/i18n'
import { pageMeta } from '@/lib/seo'
import { categoryById } from '@/lib/registry/categories'
import { DIVISIONS, districtById, divisionById } from '@/lib/registry/geography'
import { officeById } from '@/lib/registry/offices'

export const revalidate = 60

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params
  const l: Lang = isLang(lang) ? lang : 'bn'
  const s = strings(l)
  return pageMeta(l, '/explore', `${s.explore.title} | ${s.brand.name}`, s.explore.lead)
}

export default async function Explore({ params }: { params: Promise<{ lang: string }> }) {
  const { lang: raw } = await params
  if (!isLang(raw)) notFound()
  const lang: Lang = raw
  const s = strings(lang)
  const f = fmt(lang)
  const p = (href: string) => path(lang, href)

  const [{ totals }, districts, cats, offices, patternRows] = await Promise.all([
    fetchTotals(), fetchDistrictTotals(), fetchCategoryTotals(), fetchOfficeTotals(), fetchPatternRows(),
  ])
  const patterns = detectPatterns(patternRows)
  const nameOf = (id: string) =>
    pick(categoryById(id), lang) || pick(officeById(id), lang) || pick(districtById(id), lang) || id
  const patLabel = { office_category: s.explore.patOfficeCat, district_rate: s.explore.patDistrict, category_pair: s.explore.patCatPair }

  const byDivision = DIVISIONS.map(d => {
    const rows = districts.filter(x => x.divisionId === d.id)
    return {
      id: d.id, label: pick(d, lang),
      value: rows.reduce((a, r) => a + r.reports, 0),
      taka: rows.reduce((a, r) => a + r.citizenTaka, 0),
      hours: rows.reduce((a, r) => a + r.citizenHours, 0),
    }
  }).sort((a, b) => b.value - a.value)

  return (
    <main className="shell py-12">
      <h1 className="text-3xl">{s.explore.title}</h1>
      <p className="mt-3 max-w-3xl text-ink-soft">
        {s.explore.lead} <strong>{s.home.ledgerCitizen}</strong> {lang === 'bn' ? 'ও' : 'and'}{' '}
        <strong>{s.home.ledgerPublic}</strong>: {s.explore.ledgersApart}
      </p>

      <section className="mt-10 grid gap-4 sm:grid-cols-4">
        <Stat label={s.explore.statReports} value={f.num(totals.reports)} />
        <Stat label={s.explore.statCitizen} value={`${f.cur}${f.taka(totals.citizenTaka)}`} />
        {/* Hours, matching the front page. days_counted only fills in when a
            whole day was lost, so a ledger of morning-long visits read "0 days". */}
        <Stat label={s.explore.statTime} value={totals.citizenHours > 0 ? duration(totals.citizenHours, lang) : s.explore.notMeasured} />
        <Stat label={s.explore.statPeople} value={f.people(totals.peopleAffected)} />
      </section>

      <section className="mt-16">
        <h2 className="text-2xl">{s.explore.scatterTitle}</h2>
        <p className="mt-2 mb-6 max-w-3xl text-sm text-ink-mute">{s.explore.scatterNote}</p>
        <div className="border border-line p-4">
          <ChartCite lang={lang} title={s.explore.scatterTitle} page={path(lang, '/explore')} set="districts" image>
          <Scatter
            lang={lang}
            xLabel={s.explore.axisReports}
            yLabel={`${s.explore.axisLoss} (${f.cur.trim()})`}
            emptyLabel={s.home.noReports}
            points={districts.map(d => ({
              id: d.districtId,
              label: pick(districtById(d.districtId), lang) || d.districtId,
              x: d.reports, y: d.citizenTaka, r: d.citizenHours,
            }))}
          />
          </ChartCite>
        </div>
      </section>

      <section className="mt-16">
        <h2 className="text-2xl">{s.explore.mixTitle}</h2>
        <div className="mt-6">
          {/* The same numbers the donut carries, read as shares of ONE
              denominator. The donut answers "what is the mix" and answers it
              badly at small N; this answers "how much of the whole", degrades
              honestly to a single block at N=1, and withholds percentages
              until there are MIN_FOR_RATE of them. */}
          <ChartCite lang={lang} title={s.explore.mixTitle} page={path(lang, '/explore')} set="categories">
          <SegmentBar
            lang={lang}
            emptyLabel={s.home.noReports}
            denominator={totals.reports}
            denominatorLabel={s.explore.complaints}
            minForRate={MIN_FOR_RATE}
            caption={s.explore.mixCaption}
            segments={cats.map(c => ({
              id: c.category,
              label: pick(categoryById(c.category), lang) || c.category,
              value: c.reports,
            }))}
          />
          </ChartCite>
        </div>
      </section>

      <section className="mt-16 grid gap-12 lg:grid-cols-2">
        <div>
          <h2 className="text-2xl">{s.home.byCategory}</h2>
          <div className="mt-6">
            <ChartCite lang={lang} title={s.home.byCategory} page={path(lang, '/explore')} set="categories" image>
            <Donut
            lang={lang}
              emptyLabel={s.home.noReports}
              centreLabel={s.common.reports}
              slices={cats.map(c => ({
                id: c.category, label: pick(categoryById(c.category), lang) || c.category, value: c.reports,
              }))}
            />
            </ChartCite>
          </div>
        </div>
        <div>
          <h2 className="text-2xl">{s.explore.byDivision}</h2>
          <div className="mt-6">
            <ChartCite lang={lang} title={s.explore.byDivision} page={path(lang, '/explore')} set="districts">
            <BarList
            lang={lang}
              emptyLabel={s.home.noReports}
              unit={s.explore.unit}
              items={byDivision.map(d => ({
                id: d.id, label: d.label, value: d.value,
                sub: [
                  d.taka > 0 && `${f.cur}${f.taka(d.taka)}`,
                  d.hours > 0 && duration(d.hours, lang),
                ].filter(Boolean).join(' · ') || undefined,
              }))}
            />
            </ChartCite>
          </div>
        </div>
      </section>

      {/* Derived, not curated. The method and the arithmetic are both on the page. */}
      <section className="mt-16">
        <h2 className="text-2xl">{s.explore.patterns}</h2>
        <p className="mt-2 mb-6 max-w-3xl text-sm text-ink-mute">{s.explore.patternsNote}</p>
        {patterns.length === 0 ? (
          <p className="border border-dashed border-line px-6 py-10 text-center text-sm text-ink-mute">
            {s.explore.patternsThin(f.num(MIN_CORPUS))}
          </p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {patterns.map((pt, i) => (
              <li key={i} className="border border-line p-5">
                <p className="mb-1.5 text-xs tracking-wide text-ink-mute uppercase">{patLabel[pt.kind]}</p>
                <p className="mb-2 font-medium text-ink">
                  {nameOf(pt.a)}{pt.b && <> <span className="text-brand">+</span> {nameOf(pt.b)}</>}
                </p>
                <p className="tnum mb-0 text-sm text-ink-soft">
                  {s.explore.patObserved} <strong className="text-brand">{f.num(pt.detail.observed)}</strong> {s.explore.patTimes},{' '}
                  {s.explore.patExpected} {f.num(pt.detail.expected.toFixed(1))}
                </p>
                {pt.kind === 'district_rate' && (
                  <p className="mt-2 mb-0 text-xs text-ink-mute">{s.explore.patShareNote}</p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-16">
        <h2 className="text-2xl">{s.explore.topOffices}</h2>
        <p className="mt-2 mb-6 text-sm text-ink-mute">
          {s.explore.topOfficesNote}{' '}
          <Link href={p('/offices')} className="text-brand underline">{s.offices.score}</Link>
        </p>
        <ChartCite lang={lang} title={s.explore.topOffices} page={path(lang, '/explore')} set="offices">
        <BarList
            lang={lang}
          emptyLabel={s.home.noReports}
          unit={s.explore.unit}
          items={offices.slice(0, 12).map(o => ({
            id: o.officeId,
            label: pick(officeById(o.officeId), lang) || o.officeId,
            value: o.reports,
            sub: o.citizenTaka > 0 ? `${f.cur}${f.taka(o.citizenTaka)}` : undefined,
          }))}
        />
        </ChartCite>
      </section>

      {districts.length > 0 && (
        <section className="mt-16">
          <h2 className="text-2xl">{s.explore.fullList}</h2>
          <ChartCite lang={lang} title={s.explore.fullList} page={path(lang, '/explore')} set="districts">
          <div className="mt-6 overflow-x-auto">
            <table className="w-full min-w-[600px] text-sm">
              <thead>
                <tr className="border-b border-ink text-left">
                  <th className="py-2 font-semibold">{s.explore.thDistrict}</th>
                  <th className="py-2 font-semibold">{s.explore.thDivision}</th>
                  <th className="py-2 text-right font-semibold">{s.explore.thReports}</th>
                  <th className="py-2 text-right font-semibold">{s.explore.thLoss}</th>
                  <th className="py-2 text-right font-semibold">{s.explore.thTime}</th>
                  <th className="py-2 text-right font-semibold">{s.explore.thPublic}</th>
                </tr>
              </thead>
              <tbody>
                {[...districts].sort((a, b) => b.reports - a.reports).map(d => (
                  <tr key={d.districtId} className="border-b border-line">
                    <td className="py-2">{pick(districtById(d.districtId), lang) || d.districtId}</td>
                    <td className="py-2 text-ink-mute">{pick(divisionById(d.divisionId), lang)}</td>
                    <td className="tnum py-2 text-right">{f.num(d.reports)}</td>
                    <td className="tnum py-2 text-right">{f.cur}{f.taka(d.citizenTaka)}</td>
                    <td className="tnum py-2 text-right">{d.citizenHours > 0 ? duration(d.citizenHours, lang) : '\u2014'}</td>
                    <td className="tnum py-2 text-right text-ink-mute">{f.cur}{f.taka(d.publicTaka)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </ChartCite>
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
