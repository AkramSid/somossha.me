import Link from 'next/link'
import { loadAdminStats, sumCustomRange } from '@/lib/model/admin-stats'
import { loadMail } from '@/lib/model/admin-mail'
import { loadReports } from '@/lib/model/admin-reports'
import { loadCountryDays, panelData } from '@/lib/model/admin-panels'
import { Analytics } from '../ui/Analytics'
import { H, Stat, NOT_MEASURED } from '../ui/bits'

export const dynamic = 'force-dynamic'

/**
 * Everything at a glance, and nothing here is a stored aggregate: traffic comes
 * from `traffic_daily` and `visits`, reports from `reports`, delivery from
 * Resend's API. A figure on this page is as current as the request that drew it.
 *
 * The page is a server component that loads and hands off. Every range, metric
 * and filter above lives in ui/Analytics.tsx and runs in the browser over rows
 * this request already sent, so a click costs nothing and shows no spinner.
 */
export default async function Overview({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>
}) {
  const [stats, mail, inv, countries] = await Promise.all([
    loadAdminStats(), loadMail(), loadReports(), loadCountryDays(),
  ])
  const panels = panelData(inv, mail, countries)

  const sp = await searchParams
  const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
  const hasRange = DATE_RE.test(sp.from ?? '') && DATE_RE.test(sp.to ?? '')

  return (
    <>
      {!stats.ok && (
        <p className="xtx-card" style={{ borderColor: 'var(--color-brand)' }}>
          Service role is not configured. Every database figure below is zero, and that zero means nothing.
        </p>
      )}
      {mail.error && (
        <p className="xtx-card" style={{ borderColor: 'var(--color-brand)' }}>
          Delivery states could not be read just now.{' '}
          {mail.stale
            ? 'The states below are the last ones read, not current.'
            : 'Delivery figures are missing, not zero.'}
        </p>
      )}

      <Analytics stats={stats} data={panels} />

      <H right={<Link href="/reports" className="xtx-sub">all reports</Link>}>Ledger</H>
      <div className="xtx-grid">
        <Stat label="Published" value={inv.counts.published.toLocaleString()} sub="visible in the ledger" />
        <Stat label="Pulled" value={inv.counts.hidden.toLocaleString()} sub="hidden by a flag, never deleted" />
        <Stat label="Open flags" value={inv.openFlags.length.toLocaleString()} sub="nobody has decided yet" />
        <Stat label="With evidence" value={inv.counts.withEvidence.toLocaleString()} />
        <Stat label="Office replies" value={inv.counts.replied.toLocaleString()} sub="right of reply exercised" />
      </div>

      <H right={<Link href="/outreach" className="xtx-sub">all 509 offices</Link>}>Reach</H>
      <p className="xtx-sub">
        Reach is <strong>{mail.reachConfirmed.toLocaleString()}</strong> confirmed, at most{' '}
        <strong>{mail.reachCeiling.toLocaleString()}</strong> if every unverifiable send also landed.
        Opens are {NOT_MEASURED} and replies are {NOT_MEASURED}: neither is collected. See Outreach for why.
      </p>

      <H right={<Link href="/data" className="xtx-sub">export</Link>}>Custom range</H>
      <p className="xtx-sub" style={{ marginBottom: 10 }}>
        The picker above covers the usual windows. This sums any two dates.
      </p>
      <form method="get" style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 12 }}>
        <input type="date" name="from" defaultValue={sp.from} required />
        <span className="xtx-sub">to</span>
        <input type="date" name="to" defaultValue={sp.to} required />
        <button type="submit">Sum</button>
      </form>
      {hasRange ? (
        <div className="xtx-scroll">
          <table>
            <thead><tr><th>Metric</th><th className="num">{sp.from} to {sp.to}</th></tr></thead>
            <tbody>
              <tr><td>Visitors</td><td className="num">{sumCustomRange(stats.visitors.full, sp.from!, sp.to!).toLocaleString()}</td></tr>
              <tr><td>Pageviews</td><td className="num">{sumCustomRange(stats.pageviews.full, sp.from!, sp.to!).toLocaleString()}</td></tr>
              <tr><td>Reports</td><td className="num">{sumCustomRange(stats.reports.full, sp.from!, sp.to!).toLocaleString()}</td></tr>
              <tr><td>Letters sent</td><td className="num">{sumCustomRange(stats.outreach.sent.full, sp.from!, sp.to!).toLocaleString()}</td></tr>
            </tbody>
          </table>
        </div>
      ) : (
        <p className="xtx-sub">Pick two dates to sum each metric across that range.</p>
      )}
    </>
  )
}
