import Link from 'next/link'
import { loadMail, type OfficeRow } from '@/lib/model/admin-mail'
import { H, Stat, when, dailyFrom, NOT_MEASURED } from '../../ui/bits'
import { Panel, type Slice } from '../../ui/Panel'
import { Chart } from '../../ui/Chart'
import { OfficesTable } from './OfficesTable'

export const dynamic = 'force-dynamic'

/**
 * All 509 upazila offices and what happened to each letter.
 *
 * The status column is the point of this page. `sent` is not `delivered`, and
 * conflating them is what let fourteen bounced offices sit inside a campaign
 * that believed it had reached them. Every state here except `unverifiable`
 * comes from Resend rather than from our own tracker.
 *
 * THE PANELS ANSWER "WHERE IS THE HOLE". A campaign that is 80% delivered is
 * not 80% done if the missing fifth is one district, because the ledger for
 * that district then has no office that was ever told it exists. So the second
 * panel counts unreached offices by district rather than reporting one national
 * percentage that hides exactly the thing worth knowing.
 */

const STATUS_LABEL: Record<OfficeRow['status'], string> = {
  delivered: 'Delivered', bounced: 'Bounced', unverifiable: 'Unverifiable',
  pending: 'In flight', unsent: 'Never written to', 'no-address': 'No address',
}

export default async function OutreachPage() {
  const mail = await loadMail()

  const byStatus: Slice[] = (Object.entries(mail.counts) as [OfficeRow['status'], number][])
    .filter(([, n]) => n > 0)
    .map(([status, n]) => ({ id: status, label: STATUS_LABEL[status], value: n }))
    .sort((a, b) => b.value - a.value)

  // Districts with at least one office we cannot say we reached.
  const gaps = new Map<string, { missing: number; total: number }>()
  for (const o of mail.offices) {
    const at = gaps.get(o.districtEn) ?? { missing: 0, total: 0 }
    at.total += 1
    if (o.status !== 'delivered') at.missing += 1
    gaps.set(o.districtEn, at)
  }
  const unreached: Slice[] = [...gaps.entries()]
    .filter(([, v]) => v.missing > 0)
    .map(([district, v]) => ({
      id: district,
      label: district,
      value: v.missing,
      hint: `${district}: ${v.missing} of ${v.total} offices not confirmed`,
    }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 12)

  const sends = dailyFrom(mail.offices.map(o => o.sentAt), 30)
  const sentAtAll = sends.some(p => p.count > 0)

  return (
    <>
      <H right={<Link href="/data" className="xtx-sub">export CSV</Link>}>Outreach</H>

      <div className="xtx-grid">
        <Stat label="Offices" value={mail.offices.length.toLocaleString()} sub="the whole registry" />
        <Stat label="Delivered" value={mail.counts.delivered.toLocaleString()} sub="provider confirmed" />
        <Stat label="Bounced" value={mail.counts.bounced.toLocaleString()} sub="accepted, never arrived" />
        <Stat label="Unverifiable" value={mail.counts.unverifiable.toLocaleString()} sub="zeptomail" />
        <Stat label="Not written to" value={mail.counts.unsent.toLocaleString()} />
        <Stat label="No address" value={mail.counts['no-address'].toLocaleString()} />
        <Stat label="Opened" value={NOT_MEASURED} sub="not collected" />
        <Stat label="Replied" value={NOT_MEASURED} sub="not observable" />
      </div>

      {mail.error && (
        <p className="xtx-card" style={{ borderColor: 'var(--color-brand)', marginTop: 10 }}>
          Delivery states could not be read just now.{' '}
          {mail.stale
            ? 'The states below are the last ones read, not current.'
            : 'Delivery states below are missing, not zero.'}
        </p>
      )}

      <div className="xtx-panels">
        <Panel
          title="Delivery"
          metrics={[{ id: 'offices', label: 'Offices' }]} metric="offices"
          rows={byStatus} total={mail.offices.length}
          empty="The office roster could not be read"
          note={`Reach is ${mail.reachConfirmed.toLocaleString()} confirmed, at most ${mail.reachCeiling.toLocaleString()} if every unverifiable send also landed.`}
        />
        <Panel
          title="Districts not fully reached"
          metrics={[{ id: 'offices', label: 'Unreached' }]} metric="offices"
          rows={unreached}
          empty="Every district has every office confirmed"
          note="Offices whose delivery is not confirmed, counted by district, worst twelve. A district here has a hole in its ledger's coverage, not necessarily a bad address."
        />
      </div>

      <H right={<span className="xtx-sub">last 30 days</span>}>Letters sent</H>
      {sentAtAll
        ? <Chart points={sends} unit="letters sent" />
        : <p className="xtx-sub">Nothing was sent in the last 30 days. The campaign dates are in the table below.</p>}

      <p className="xtx-sub" style={{ margin: '14px 0 0', maxWidth: '70ch' }}>
        <strong>Why two of those are dashes rather than numbers.</strong> Open tracking is off on
        somossha.me{mail.openTracking ? ' — except the account now reports it as ON, so this text is stale' : ''}.
        It works by embedding a pixel that reports when a government officer reads their mail, which
        this project decided not to do to the people it is asking to trust it; there is no historical
        open data to recover, because none was ever collected. Replies land at ops@somossha.me through
        Cloudflare Email Routing into a mailbox, and nothing here receives a webhook, so a reply is a
        human check rather than a query. A zero in either column would be a claim, not a measurement.
      </p>

      <H right={<span className="xtx-sub">read {when(mail.fetchedAt)}</span>}>Every office</H>
      <OfficesTable rows={mail.offices} />
    </>
  )
}
