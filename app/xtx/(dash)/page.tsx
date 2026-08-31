import Link from 'next/link'
import { loadAdminStats, sumCustomRange } from '@/lib/model/admin-stats'
import { loadMail } from '@/lib/model/admin-mail'
import { loadReports } from '@/lib/model/admin-reports'
import { Cards, Bars, H, Stat, NOT_MEASURED } from '../ui/bits'

export const dynamic = 'force-dynamic'

/**
 * Everything at a glance, and nothing here is a stored aggregate: traffic comes
 * from `traffic_daily`, reports from `reports`, delivery from Resend's API. A
 * figure on this page is as current as the request that drew it.
 */
export default async function Overview({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>
}) {
  const [stats, mail, inv] = await Promise.all([loadAdminStats(), loadMail(), loadReports()])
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
          Resend could not be read ({mail.error}). Delivery figures are missing, not zero.
        </p>
      )}

      <H right={<Link href="/data" className="xtx-sub">export</Link>}>Visitors</H>
      <Cards g={stats.visitors} />
      <Bars points={stats.visitors.daily14} />

      <H>Pageviews</H>
      <Cards g={stats.pageviews} />
      <Bars points={stats.pageviews.daily14} />

      <H>Last 24 hours</H>
      <Bars points={stats.hourly24} />
      <p className="xtx-sub">
        pageviews per hour, {stats.hourly24.reduce((s, p) => s + p.count, 0).toLocaleString()} today so far
      </p>

      <H right={<Link href="/reports" className="xtx-sub">all reports</Link>}>Reports</H>
      <Cards g={stats.reports} />
      <Bars points={stats.reports.daily14} />
      <div className="xtx-grid" style={{ marginTop: 10 }}>
        <Stat label="Published" value={inv.counts.published.toLocaleString()} sub="visible in the ledger" />
        <Stat label="Pulled" value={inv.counts.hidden.toLocaleString()} sub="hidden by a flag, never deleted" />
        <Stat label="Open flags" value={inv.openFlags.length.toLocaleString()} sub="nobody has decided yet" />
        <Stat label="With evidence" value={inv.counts.withEvidence.toLocaleString()} />
        <Stat label="Office replies" value={inv.counts.replied.toLocaleString()} sub="right of reply exercised" />
      </div>

      <H right={<Link href="/outreach" className="xtx-sub">all 509 offices</Link>}>Outreach</H>
      <Cards g={stats.outreach.sent} />
      <Bars points={stats.outreach.daily14} />
      <div className="xtx-grid" style={{ marginTop: 10 }}>
        <Stat label="Delivered" value={mail.reachConfirmed.toLocaleString()} sub="confirmed by the provider" />
        <Stat label="Bounced" value={mail.counts.bounced.toLocaleString()} sub="accepted, never arrived" />
        <Stat label="Unverifiable" value={mail.counts.unverifiable.toLocaleString()} sub="zeptomail, no readable state" />
        <Stat label="Never written to" value={mail.counts.unsent.toLocaleString()} sub="address known, not yet sent" />
        <Stat label="No address" value={mail.counts['no-address'].toLocaleString()} sub="no UNO email found" />
      </div>
      <p className="xtx-sub" style={{ marginTop: 8 }}>
        Reach is <strong>{mail.reachConfirmed.toLocaleString()}</strong> confirmed, at most{' '}
        <strong>{mail.reachCeiling.toLocaleString()}</strong> if every unverifiable send also landed.
        Opens are {NOT_MEASURED} and replies are {NOT_MEASURED}: neither is collected. See Outreach for why.
      </p>

      <H>Custom range</H>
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
