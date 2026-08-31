'use client'

import { useState } from 'react'
import type { AdminStats, DailyPoint } from '@/lib/model/admin-stats'
import type { Fact, Named, PanelData } from '@/lib/model/admin-panels'
import { Panel, EmptyState, type Slice } from './Panel'

/**
 * The overview, as one interactive surface.
 *
 * EVERY CLICK IS LOCAL. The server sent the rows once; a range, a metric or a
 * filter re-counts an array that is already in memory, so the page never
 * round-trips and never shows a loading state. See the header of
 * lib/model/admin-panels.ts for when that stops being the right trade.
 *
 * NO useMemo, DELIBERATELY. The React Compiler memoizes this component, and it
 * refuses to compile a component whose manual memoization it cannot prove it
 * preserves -- which is every hook here, because they all read `filters[dim]`
 * through a computed key. Hand-written deps would cost the compiler's
 * optimisation of the whole file to re-derive what it already does.
 *
 * TWO STREAMS, NOT ONE, and the page does not pretend otherwise. Vercel can
 * cross-filter country against everything because its whole dashboard reads one
 * event stream. Here, traffic is `visits` (a daily-rotating hash and a country)
 * and reports are `reports`, and the two share no key by design -- a reader is
 * deliberately not linkable to a filing. So a country filter narrows traffic,
 * report filters narrow reports, and the Countries panel says so rather than
 * quietly appearing to do something it cannot.
 */

type RangeId = 'today' | '7d' | '30d' | '365d' | 'all'
const RANGES: { id: RangeId; label: string; days: number | null }[] = [
  { id: 'today', label: 'Today', days: 1 },
  { id: '7d', label: '7 days', days: 7 },
  { id: '30d', label: '30 days', days: 30 },
  { id: '365d', label: '365 days', days: 365 },
  { id: 'all', label: 'All time', days: null },
]

type MetricId = 'visitors' | 'pageviews' | 'reports' | 'letters'

/** Report axes. A filter on any of these narrows every report panel and the
 *  reports series; `country` and `delivery` are deliberately not in this list. */
type ReportDim = 'division' | 'district' | 'office' | 'category' | 'outcome' | 'flag' | 'state' | 'evidence' | 'reply'
type Dim = ReportDim | 'country' | 'delivery'
type Filters = Partial<Record<Dim, string>>

const REPORT_DIMS: ReportDim[] = ['division', 'district', 'office', 'category', 'outcome', 'flag', 'state', 'evidence', 'reply']

const DIM_LABEL: Record<Dim, string> = {
  division: 'Division', district: 'District', office: 'Office', category: 'Category',
  outcome: 'Outcome', flag: 'Flag', state: 'State', evidence: 'Evidence', reply: 'Reply',
  country: 'Country', delivery: 'Delivery',
}

const dayISO = (offset: number): string =>
  new Date(Date.now() - offset * 86_400_000).toISOString().slice(0, 10)

/** Inclusive first day of a range, or null for all time. */
const startOf = (days: number | null): string | null => (days === null ? null : dayISO(days - 1))

const inRange = (day: string, from: string | null): boolean => from === null || day >= from

// ---------------------------------------------------------------------------
// Country naming. Intl carries the names and the flag falls out of the ISO
// code arithmetically, so neither costs a table in the bundle.

const REGIONS = (() => {
  try { return new Intl.DisplayNames(['en'], { type: 'region' }) } catch { return null }
})()

function flagOf(code: string): string {
  if (!/^[A-Z]{2}$/.test(code)) return '🏴'
  return String.fromCodePoint(...[...code].map(c => 0x1f1e6 + c.charCodeAt(0) - 65))
}

function countryLabel(code: string): string {
  if (code === 'ZZ') return '🏴 Unknown'
  let name: string | undefined
  try { name = REGIONS?.of(code) } catch { name = undefined }
  return `${flagOf(code)} ${name ?? code}`
}

// ---------------------------------------------------------------------------

/** Counts facts along one axis, largest first. A fact with no value on that
 *  axis is not counted as a zero; it is not counted at all. */
function tally(facts: Fact[], pick: (f: Fact) => (Named | string)[]): Slice[] {
  const acc = new Map<string, { label: string; value: number }>()
  for (const f of facts) {
    for (const v of pick(f)) {
      const id = typeof v === 'string' ? v : v.id
      const label = typeof v === 'string' ? v : v.label
      const at = acc.get(id) ?? { label, value: 0 }
      at.value += 1
      acc.set(id, at)
    }
  }
  return [...acc.entries()]
    .map(([id, v]) => ({ id, label: v.label, value: v.value }))
    .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label))
}

function matches(f: Fact, dim: ReportDim, value: string): boolean {
  switch (dim) {
    case 'division': return f.division?.id === value
    case 'district': return f.district?.id === value
    case 'office': return f.office?.id === value
    case 'category': return f.categories.some(c => c.id === value)
    case 'outcome': return f.outcome === value
    case 'flag': return f.reasons.includes(value)
    case 'state': return f.state === value
    case 'evidence': return (f.evidence ? 'yes' : 'no') === value
    case 'reply': return (f.replied ? 'yes' : 'no') === value
  }
}

/** Sums a daily series over a range. */
const sumSeries = (series: DailyPoint[], from: string | null): number =>
  series.reduce((s, p) => (inRange(p.date, from) ? s + p.count : s), 0)

/** Fills every day between `from` and today, so a gap draws as a gap rather
 *  than closing up and moving the days either side of it. */
function densify(series: DailyPoint[], days: number | null): DailyPoint[] {
  if (days === null) return [...series].sort((a, b) => a.date.localeCompare(b.date))
  const have = new Map(series.map(p => [p.date, p.count]))
  const out: DailyPoint[] = []
  for (let i = days - 1; i >= 0; i--) {
    const d = dayISO(i)
    out.push({ date: d, count: have.get(d) ?? 0 })
  }
  return out
}

/** Percent change against the window immediately before this one. */
function delta(series: DailyPoint[], days: number | null): { pct: number | null; prev: number } {
  if (days === null) return { pct: null, prev: 0 }
  const curr = sumSeries(series, dayISO(days - 1))
  let prev = 0
  for (const p of series) if (p.date >= dayISO(days * 2 - 1) && p.date < dayISO(days - 1)) prev += p.count
  if (prev === 0) return { pct: curr === 0 ? 0 : null, prev }
  return { pct: Math.round(((curr - prev) / prev) * 1000) / 10, prev }
}

// ---------------------------------------------------------------------------

function Chart({ points, unit }: { points: DailyPoint[]; unit: string }) {
  const [at, setAt] = useState<number | null>(null)
  const max = Math.max(1, ...points.map(p => p.count))

  if (points.length === 0) return <div className="xtx-chart"><EmptyState>Nothing in this range</EmptyState></div>

  const hovered = at === null ? null : points[at]
  return (
    <div className="xtx-chart" onMouseLeave={() => setAt(null)}>
      <div className="xtx-chart-bars">
        {points.map((p, i) => (
          <div key={p.date} className={i === at ? 'xtx-slot is-on' : 'xtx-slot'}
            onMouseEnter={() => setAt(i)} onFocus={() => setAt(i)} tabIndex={-1}>
            <span className={p.count === 0 ? 'xtx-cbar is-zero' : 'xtx-cbar'}
              style={{ height: `${Math.max(p.count === 0 ? 1.5 : 4, (p.count / max) * 100)}%` }} />
          </div>
        ))}
      </div>
      {hovered ? (
        <div className="xtx-tip" style={{ left: `${((at! + 0.5) / points.length) * 100}%` }}>
          <strong>{hovered.count.toLocaleString()}</strong> {unit}
          <span>{hovered.date}</span>
        </div>
      ) : null}
      <div className="xtx-chart-axis">
        <span>{points[0].date}</span>
        <span>{points[points.length - 1].date}</span>
      </div>
    </div>
  )
}

function Kpi({
  label, value, sub, on, onClick,
}: { label: string; value: string; sub: React.ReactNode; on: boolean; onClick: () => void }) {
  return (
    <button type="button" className={on ? 'xtx-kpi is-on' : 'xtx-kpi'} aria-pressed={on} onClick={onClick}>
      <span className="xtx-label">{label}</span>
      <span className="xtx-num">{value}</span>
      <span className="xtx-sub">{sub}</span>
    </button>
  )
}

function Pct({ pct, prev }: { pct: number | null; prev: number }) {
  if (pct === null) return <>new</>
  return (
    <>
      <span style={{ color: pct < 0 ? 'var(--color-brand)' : 'var(--color-ink-soft)' }}>
        {pct >= 0 ? '+' : ''}{pct}%
      </span>{' '}vs {prev.toLocaleString()}
    </>
  )
}

// ---------------------------------------------------------------------------

export function Analytics({ stats, data }: { stats: AdminStats; data: PanelData }) {
  const [range, setRange] = useState<RangeId>('30d')
  const [metric, setMetric] = useState<MetricId>('visitors')
  const [filters, setFilters] = useState<Filters>({})
  const [catTab, setCatTab] = useState<'category' | 'outcome'>('category')
  const [evTab, setEvTab] = useState<'evidence' | 'reply'>('evidence')
  const [ctryMetric, setCtryMetric] = useState<'visitors' | 'pageviews'>('visitors')

  const days = RANGES.find(r => r.id === range)!.days
  const from = startOf(days)

  const set = (dim: Dim, value: string) =>
    setFilters(f => (f[dim] === value ? { ...f, [dim]: undefined } : { ...f, [dim]: value }))
  const clear = (dim: Dim) => setFilters(f => ({ ...f, [dim]: undefined }))
  const active = (Object.entries(filters).filter(([, v]) => v) as [Dim, string][])

  /** Reports surviving the range and every report filter. Every report panel
   *  and the reports series read this one array. */
  const facts = data.facts.filter(f => {
    if (!inRange(f.day, from)) return false
    for (const d of REPORT_DIMS) {
      const v = filters[d]
      if (v && !matches(f, d, v)) return false
    }
    return true
  })

  /** Country rows in range, narrowed by the country filter. */
  const ctryRows = data.countries
    .filter(c => inRange(c.day, from))
    .filter(c => !filters.country || c.code === filters.country)

  /** Traffic series. Derived from the country rows whenever a country filter is
   *  on, so the chart moves with the filter; otherwise from `traffic_daily`,
   *  which reaches back further than the 365 days of `visits` this page reads. */
  const trafficSeries = ((): DailyPoint[] => {
    const base = metric === 'pageviews' ? stats.pageviews.full : stats.visitors.full
    if (!filters.country) return base
    const acc = new Map<string, number>()
    for (const c of ctryRows) {
      acc.set(c.day, (acc.get(c.day) ?? 0) + (metric === 'pageviews' ? c.pageviews : c.visitors))
    }
    return [...acc.entries()].map(([date, count]) => ({ date, count })).sort((a, b) => a.date.localeCompare(b.date))
  })()

  const reportSeries = ((): DailyPoint[] => {
    const acc = new Map<string, number>()
    for (const f of data.facts) {
      if (REPORT_DIMS.some(d => filters[d] && !matches(f, d, filters[d]!))) continue
      acc.set(f.day, (acc.get(f.day) ?? 0) + 1)
    }
    return [...acc.entries()].map(([date, count]) => ({ date, count })).sort((a, b) => a.date.localeCompare(b.date))
  })()

  const series: Record<MetricId, DailyPoint[]> = {
    visitors: metric === 'visitors' ? trafficSeries : stats.visitors.full,
    pageviews: metric === 'pageviews' ? trafficSeries : stats.pageviews.full,
    reports: reportSeries,
    letters: stats.outreach.sent.full,
  }

  const shown = densify(series[metric].filter(p => inRange(p.date, from)), days)

  // --- panels ------------------------------------------------------------

  const countries: Slice[] = ((): Slice[] => {
    const acc = new Map<string, number>()
    for (const c of ctryRows) {
      acc.set(c.code, (acc.get(c.code) ?? 0) + (ctryMetric === 'pageviews' ? c.pageviews : c.visitors))
    }
    return [...acc.entries()]
      .map(([id, value]) => ({ id, label: countryLabel(id), value }))
      .sort((a, b) => b.value - a.value)
  })()

  const delivery: Slice[] = ((): Slice[] => {
    const LABEL: Record<string, string> = {
      delivered: 'Delivered', bounced: 'Bounced', unverifiable: 'Unverifiable',
      pending: 'Pending', unsent: 'Never written to', 'no-address': 'No address',
    }
    const rows = filters.delivery ? data.offices.filter(o => o.status === filters.delivery) : data.offices
    const acc = new Map<string, number>()
    for (const o of rows) acc.set(o.status, (acc.get(o.status) ?? 0) + 1)
    return [...acc.entries()]
      .map(([id, value]) => ({ id, label: LABEL[id] ?? id, value }))
      .sort((a, b) => b.value - a.value)
  })()

  const yesNo = (on: string, off: string, pick: (f: Fact) => boolean, dim: 'evidence' | 'reply'): Slice[] => {
    const rows = [
      { id: 'yes', label: on, value: facts.filter(pick).length },
      { id: 'no', label: off, value: facts.filter(f => !pick(f)).length },
    ].filter(r => r.value > 0 || !filters[dim])
    return rows
  }

  const kpi = (id: MetricId, label: string, s: DailyPoint[]) => {
    const d = delta(s, days)
    return (
      <Kpi key={id} label={label} value={sumSeries(s, from).toLocaleString()}
        sub={days === null ? 'all time' : <Pct pct={d.pct} prev={d.prev} />}
        on={metric === id} onClick={() => setMetric(id)} />
    )
  }

  const UNIT: Record<MetricId, string> = {
    visitors: 'visitors', pageviews: 'pageviews', reports: 'reports', letters: 'letters sent',
  }

  return (
    <>
      <div className="xtx-controls">
        <div className="xtx-seg" role="group" aria-label="Date range">
          {RANGES.map(r => (
            <button key={r.id} type="button" aria-pressed={range === r.id}
              className={range === r.id ? 'xtx-seg-b is-on' : 'xtx-seg-b'}
              onClick={() => setRange(r.id)}>{r.label}</button>
          ))}
        </div>
        <div className="xtx-active">
          {active.length === 0
            ? <span className="xtx-sub">no filters</span>
            : (
              <>
                {active.map(([dim, v]) => (
                  <button key={dim} type="button" className="xtx-chip-x" onClick={() => clear(dim)}>
                    {DIM_LABEL[dim]}: {dim === 'country' ? countryLabel(v) : v} <span aria-hidden="true">×</span>
                  </button>
                ))}
                <button type="button" className="xtx-ghost" onClick={() => setFilters({})}>Reset all</button>
              </>
            )}
        </div>
      </div>

      <div className="xtx-kpis">
        {kpi('visitors', 'Visitors', series.visitors)}
        {kpi('pageviews', 'Pageviews', series.pageviews)}
        {kpi('reports', 'Reports', series.reports)}
        {kpi('letters', 'Letters sent', series.letters)}
      </div>

      <Chart points={shown} unit={UNIT[metric]} />

      <div className="xtx-panels">
        <Panel
          title="Countries"
          metrics={[{ id: 'visitors', label: 'Visitors' }, { id: 'pageviews', label: 'Pageviews' }]}
          metric={ctryMetric} onMetric={id => setCtryMetric(id as 'visitors' | 'pageviews')}
          filter={filters.country ? countryLabel(filters.country) : null}
          onClearFilter={() => clear('country')}
          rows={countries} onPick={id => set('country', id)}
          empty={data.countryError ? `Visits could not be read (${data.countryError})` : 'No visits in this range'}
          note="Traffic and reports are separate streams by design, so this filter narrows the visitor chart and nothing else."
        />

        <Panel
          title="Divisions"
          metrics={[{ id: 'reports', label: 'Reports' }]} metric="reports"
          filter={filters.division ?? null} onClearFilter={() => clear('division')}
          rows={tally(facts, f => (f.division ? [f.division] : []))}
          onPick={id => set('division', id)}
        />

        <Panel
          title="Districts"
          metrics={[{ id: 'reports', label: 'Reports' }]} metric="reports"
          filter={filters.district ?? null} onClearFilter={() => clear('district')}
          rows={tally(facts, f => (f.district ? [f.district] : []))}
          onPick={id => set('district', id)}
        />

        <Panel
          title="Offices"
          metrics={[{ id: 'reports', label: 'Reports' }]} metric="reports"
          filter={filters.office ?? null} onClearFilter={() => clear('office')}
          rows={tally(facts, f => (f.office ? [f.office] : []))}
          onPick={id => set('office', id)}
        />

        <Panel
          tabs={[{ id: 'category', label: 'Categories' }, { id: 'outcome', label: 'Outcomes' }]}
          tab={catTab} onTab={id => setCatTab(id as 'category' | 'outcome')}
          metrics={[{ id: 'reports', label: 'Reports' }]} metric="reports"
          filter={filters[catTab] ?? null} onClearFilter={() => clear(catTab)}
          rows={catTab === 'category'
            ? tally(facts, f => f.categories)
            : tally(facts, f => (f.outcome ? [f.outcome] : []))}
          onPick={id => set(catTab, id)}
          note={catTab === 'outcome'
            ? 'paid, refused, pending or na, derived from the service grid rather than asked twice.'
            : undefined}
        />

        <Panel
          title="Open flags"
          metrics={[{ id: 'reports', label: 'Reports' }]} metric="reports"
          filter={filters.flag ?? null} onClearFilter={() => clear('flag')}
          rows={tally(facts, f => f.reasons)}
          onPick={id => set('flag', id)}
          empty="Nothing flagged in this range"
          note="A reason counts until it is dismissed. Reaching its threshold pulls the report; nothing is deleted."
        />

        <Panel
          title="State"
          metrics={[{ id: 'reports', label: 'Reports' }]} metric="reports"
          filter={filters.state ?? null} onClearFilter={() => clear('state')}
          rows={tally(facts, f => [f.state])}
          onPick={id => set('state', id)}
        />

        <Panel
          tabs={[{ id: 'evidence', label: 'Evidence' }, { id: 'reply', label: 'Right of reply' }]}
          tab={evTab} onTab={id => setEvTab(id as 'evidence' | 'reply')}
          metrics={[{ id: 'reports', label: 'Reports' }]} metric="reports"
          filter={filters[evTab] ?? null} onClearFilter={() => clear(evTab)}
          rows={evTab === 'evidence'
            ? yesNo('With evidence', 'No evidence', f => f.evidence, 'evidence')
            : yesNo('Office replied', 'Awaiting reply', f => f.replied, 'reply')}
          onPick={id => set(evTab, id)}
        />

        <Panel
          title="Outreach delivery"
          metrics={[{ id: 'offices', label: 'Offices' }]} metric="offices"
          filter={filters.delivery ?? null} onClearFilter={() => clear('delivery')}
          rows={delivery} total={data.offices.length}
          onPick={id => set('delivery', id)}
          empty="The office roster could not be read"
          note="All 509 offices, not a time series: the range above does not narrow this panel. Opens and replies are not measured."
        />
      </div>

      <h2 className="xtx-h">Last 24 hours</h2>
      <Chart points={stats.hourly24} unit="pageviews" />
      <p className="xtx-sub">
        pageviews per hour, {stats.hourly24.reduce((s, p) => s + p.count, 0).toLocaleString()} today so far.
        Hourly buckets carry no visitor identity at all.
      </p>
    </>
  )
}
