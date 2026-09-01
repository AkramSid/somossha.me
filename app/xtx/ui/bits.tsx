import type { DailyPoint, Growth } from '@/lib/model/admin-stats'

/** A figure that was never measured prints an em-space, never a zero. The rule
 *  is the public site's and it matters more here: "0 opens" is a claim about
 *  government officers that this project has no data to make. */
export const NOT_MEASURED = '—'

export function H({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <h2 className="xtx-h" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
      <span>{children}</span>
      {right ? <span style={{ textTransform: 'none', letterSpacing: 0 }}>{right}</span> : null}
    </h2>
  )
}

export function Stat({ label, value, sub }: { label: string; value: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div className="xtx-card">
      <div className="xtx-label">{label}</div>
      <div className="xtx-num">{value}</div>
      {sub ? <div className="xtx-sub">{sub}</div> : null}
    </div>
  )
}

function Pct({ v }: { v: number | null }) {
  if (v === null) return <span className="xtx-sub">new</span>
  return <span style={{ color: v >= 0 ? 'var(--color-ink-soft)' : 'var(--color-brand)' }}>
    {v >= 0 ? '+' : ''}{v}%
  </span>
}

export function Cards({ g }: { g: Growth }) {
  return (
    <div className="xtx-grid">
      <Stat label="Today" value={g.today.toLocaleString()} sub={`${g.yesterday.toLocaleString()} yesterday`} />
      <Stat label="7 days" value={g.week.toLocaleString()} sub={<><Pct v={g.weekPct} /> vs {g.prevWeek.toLocaleString()}</>} />
      <Stat label="30 days" value={g.month.toLocaleString()} sub={<><Pct v={g.monthPct} /> vs {g.prevMonth.toLocaleString()}</>} />
      <Stat label="365 days" value={g.year.toLocaleString()} sub={<><Pct v={g.yearPct} /> vs {g.prevYear.toLocaleString()}</>} />
      <Stat label="All time" value={g.total.toLocaleString()} />
    </div>
  )
}

/** Bars in one brand ramp. Two palettes on one page read as a stale component,
 *  so the sections differ by their heading, not by colour. */
export function Bars({ points, height = 64 }: { points: DailyPoint[]; height?: number }) {
  const max = Math.max(1, ...points.map(p => p.count))
  if (points.length === 0) return <p className="xtx-sub">nothing yet</p>
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 3, height, margin: '12px 0 4px' }}>
      {points.map(p => (
        <div key={p.date} title={`${p.date}: ${p.count.toLocaleString()}`}
          style={{ flex: 1, minWidth: 2, height: Math.max(2, (p.count / max) * height),
                   background: p.count === 0 ? 'var(--color-nodata)' : 'var(--color-brand)' }} />
      ))}
    </div>
  )
}

export function Chip({ kind = 'plain', children }: { kind?: 'plain' | 'bad' | 'unknown'; children: React.ReactNode }) {
  return <span className={kind === 'plain' ? 'xtx-chip' : `xtx-chip ${kind}`}>{children}</span>
}

export const when = (iso: string | null | undefined): string =>
  iso ? new Date(iso).toISOString().slice(0, 16).replace('T', ' ') : NOT_MEASURED

/** Counts dated things into a dense daily series ending today.
 *
 *  Lives here rather than beside ui/Chart.tsx because server components call
 *  it: every export of a "use client" module is a client reference, and calling
 *  one on the server is a runtime error rather than a function call. */
export function dailyFrom(dates: (string | null | undefined)[], days: number): DailyPoint[] {
  const acc = new Map<string, number>()
  for (const d of dates) {
    if (!d) continue
    const key = d.slice(0, 10)
    acc.set(key, (acc.get(key) ?? 0) + 1)
  }
  const out: DailyPoint[] = []
  for (let i = days - 1; i >= 0; i--) {
    const key = new Date(Date.now() - i * 86_400_000).toISOString().slice(0, 10)
    out.push({ date: key, count: acc.get(key) ?? 0 })
  }
  return out
}
