import { redirect } from 'next/navigation'
import { currentSession } from '@/lib/admin-auth'
import { loadAdminStats, sumCustomRange, type DailyPoint, type Growth } from '@/lib/model/admin-stats'
import { Wordmark } from '@/components/Logo'

export const dynamic = 'force-dynamic'

function Pct({ v }: { v: number | null }) {
  if (v === null) return <span style={{ color: '#9aa2b1' }}>new</span>
  const up = v >= 0
  return <span style={{ color: up ? '#4ade80' : '#f87171' }}>{up ? '▲' : '▼'} {Math.abs(v)}%</span>
}

function Cards({ g }: { g: Growth }) {
  const cell = (label: string, curr: number, prev: number, pct: number | null) => (
    <div style={{ background: '#12151c', border: '1px solid #22262f', borderRadius: 10, padding: '12px 16px', minWidth: 140 }}>
      <div style={{ fontSize: 12, color: '#9aa2b1', textTransform: 'uppercase', letterSpacing: '.04em' }}>{label}</div>
      <div style={{ fontSize: 24, fontWeight: 700 }}>{curr.toLocaleString()}</div>
      <div style={{ fontSize: 13 }}>
        <Pct v={pct} /> <span style={{ color: '#6b7280' }}>vs {prev.toLocaleString()} prior</span>
      </div>
    </div>
  )
  return (
    <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', margin: '10px 0 18px' }}>
      <div style={{ background: '#12151c', border: '1px solid #22262f', borderRadius: 10, padding: '12px 16px', minWidth: 140 }}>
        <div style={{ fontSize: 12, color: '#9aa2b1', textTransform: 'uppercase', letterSpacing: '.04em' }}>Today</div>
        <div style={{ fontSize: 24, fontWeight: 700 }}>{g.today.toLocaleString()}</div>
        <div style={{ fontSize: 13, color: '#6b7280' }}>{g.yesterday.toLocaleString()} yesterday</div>
      </div>
      {cell('7 days', g.week, g.prevWeek, g.weekPct)}
      {cell('30 days', g.month, g.prevMonth, g.monthPct)}
      {cell('365 days', g.year, g.prevYear, g.yearPct)}
      <div style={{ background: '#12151c', border: '1px solid #22262f', borderRadius: 10, padding: '12px 16px', minWidth: 140 }}>
        <div style={{ fontSize: 12, color: '#9aa2b1', textTransform: 'uppercase', letterSpacing: '.04em' }}>All time</div>
        <div style={{ fontSize: 24, fontWeight: 700 }}>{g.total.toLocaleString()}</div>
      </div>
    </div>
  )
}

function Bars({ points, color }: { points: DailyPoint[]; color: string }) {
  const max = Math.max(1, ...points.map(p => p.count))
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 4, height: 80, margin: '8px 0 4px' }}>
      {points.map(p => (
        <div key={p.date} title={`${p.date}: ${p.count}`} style={{ flex: 1, textAlign: 'center' }}>
          <div style={{ height: Math.max(2, (p.count / max) * 72), background: color, borderRadius: '3px 3px 0 0' }} />
        </div>
      ))}
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section style={{ marginBottom: 32 }}>
      <h2 style={{ fontSize: 15, textTransform: 'uppercase', letterSpacing: '.06em', color: '#9aa2b1', borderBottom: '1px solid #22262f', paddingBottom: 8 }}>
        {title}
      </h2>
      {children}
    </section>
  )
}

export default async function AdminDashboard({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>
}) {
  if (!(await currentSession())) redirect('/login')

  const stats = await loadAdminStats()
  const sp = await searchParams
  const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
  const hasRange = DATE_RE.test(sp.from ?? '') && DATE_RE.test(sp.to ?? '')

  return (
    <main style={{ maxWidth: 960, margin: '0 auto', padding: '32px 20px 80px' }}>
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Wordmark className="h-6 w-auto" />
          <span className="text-xs uppercase tracking-[0.2em] text-ink-mute">admin</span>
        </div>
        <form action="/logout" method="post">
          <button type="submit" className="border border-line bg-transparent text-ink-mute hover:bg-transparent hover:text-ink">
            Sign out
          </button>
        </form>
      </div>

      {!stats.ok && (
        <p style={{ background: '#2e1414', border: '1px solid #4a1c1c', padding: 12, borderRadius: 8 }}>
          Service role is not configured — every figure below is zero.
        </p>
      )}

      <Section title="Visitors">
        <Cards g={stats.visitors} />
        <Bars points={stats.visitors.daily14} color="#2563eb" />
      </Section>

      <Section title="Pageviews">
        <Cards g={stats.pageviews} />
        <Bars points={stats.pageviews.daily14} color="#7c3aed" />
      </Section>

      <Section title="Last 24 hours">
        <Bars points={stats.hourly24} color="#0891b2" />
        <div style={{ fontSize: 12, color: '#6b7280' }}>pageviews per hour, {stats.hourly24.reduce((s, p) => s + p.count, 0).toLocaleString()} total today so far</div>
      </Section>

      <Section title="Reports">
        <Cards g={stats.reports} />
        <Bars points={stats.reports.daily14} color="#16a34a" />
        <div style={{ display: 'flex', gap: 24, marginTop: 10, fontSize: 14 }}>
          <div><strong>{stats.hidden}</strong> <span style={{ color: '#9aa2b1' }}>currently hidden by a flag</span></div>
          <div><strong>{stats.replied}</strong> <span style={{ color: '#9aa2b1' }}>have an office reply</span></div>
        </div>
      </Section>

      <Section title="Outreach">
        <Cards g={stats.outreach.sent} />
        <Bars points={stats.outreach.daily14} color="#ea580c" />
        <div style={{ display: 'flex', gap: 24, marginTop: 10, fontSize: 14 }}>
          <div><strong>{stats.outreach.delivered.toLocaleString()}</strong> <span style={{ color: '#9aa2b1' }}>delivered</span></div>
          <div><strong>{stats.outreach.replied.toLocaleString()}</strong> <span style={{ color: '#9aa2b1' }}>replied</span></div>
          <div>
            <strong>{stats.outreach.replyRatePct === null ? '—' : `${stats.outreach.replyRatePct}%`}</strong>{' '}
            <span style={{ color: '#9aa2b1' }}>reply rate of delivered</span>
          </div>
        </div>
      </Section>

      <Section title="Custom range">
        <form method="get" style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 14 }}>
          <input type="date" name="from" defaultValue={sp.from} required />
          <span style={{ color: '#6b7280' }}>to</span>
          <input type="date" name="to" defaultValue={sp.to} required />
          <button type="submit">Sum</button>
        </form>
        {hasRange ? (
          <table>
            <thead>
              <tr><th>Metric</th><th>{sp.from} – {sp.to}</th></tr>
            </thead>
            <tbody>
              <tr><td>Visitors</td><td>{sumCustomRange(stats.visitors.full, sp.from!, sp.to!).toLocaleString()}</td></tr>
              <tr><td>Pageviews</td><td>{sumCustomRange(stats.pageviews.full, sp.from!, sp.to!).toLocaleString()}</td></tr>
              <tr><td>Reports</td><td>{sumCustomRange(stats.reports.full, sp.from!, sp.to!).toLocaleString()}</td></tr>
              <tr><td>Emails sent</td><td>{sumCustomRange(stats.outreach.sent.full, sp.from!, sp.to!).toLocaleString()}</td></tr>
            </tbody>
          </table>
        ) : (
          <p style={{ color: '#6b7280', fontSize: 13 }}>Pick two dates to sum each metric across that range.</p>
        )}
      </Section>
    </main>
  )
}
