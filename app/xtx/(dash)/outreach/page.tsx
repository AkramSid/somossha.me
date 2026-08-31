import Link from 'next/link'
import { loadMail, type OfficeRow } from '@/lib/model/admin-mail'
import { H, Stat, Chip, when, NOT_MEASURED } from '../../ui/bits'
import { Filtered } from '../../ui/Filter'

export const dynamic = 'force-dynamic'

/**
 * All 509 upazila offices and what happened to each letter.
 *
 * The status column is the point of this page. `sent` is not `delivered`, and
 * conflating them is what let fourteen bounced offices sit inside a campaign
 * that believed it had reached them. Every state here except `unverifiable`
 * comes from Resend rather than from our own tracker.
 */

const STATUS_TEXT: Record<OfficeRow['status'], string> = {
  delivered: 'delivered',
  bounced: 'bounced',
  unverifiable: 'no readable state',
  pending: 'in flight',
  unsent: 'not written to',
  'no-address': 'no address',
}

export default async function OutreachPage() {
  const mail = await loadMail()

  return (
    <>
      <H right={<Link href="/data" className="xtx-sub">export CSV</Link>}>Outreach</H>

      <div className="xtx-grid">
        <Stat label="Delivered" value={mail.counts.delivered.toLocaleString()} sub="provider confirmed" />
        <Stat label="Bounced" value={mail.counts.bounced.toLocaleString()} sub="accepted, never arrived" />
        <Stat label="Unverifiable" value={mail.counts.unverifiable.toLocaleString()} sub="zeptomail" />
        <Stat label="Not written to" value={mail.counts.unsent.toLocaleString()} />
        <Stat label="No address" value={mail.counts['no-address'].toLocaleString()} />
        <Stat label="Opened" value={NOT_MEASURED} sub="not collected" />
        <Stat label="Replied" value={NOT_MEASURED} sub="not observable" />
      </div>

      <p className="xtx-sub" style={{ margin: '10px 0 0', maxWidth: '70ch' }}>
        <strong>Why two of those are dashes rather than numbers.</strong> Open tracking is off on
        somossha.me{mail.openTracking ? ' — except the account now reports it as ON, so this text is stale' : ''}.
        It works by embedding a pixel that reports when a government officer reads their mail, which
        this project decided not to do to the people it is asking to trust it; there is no historical
        open data to recover, because none was ever collected. Replies land at ops@somossha.me through
        Cloudflare Email Routing into a mailbox, and nothing here receives a webhook, so a reply is a
        human check rather than a query. A zero in either column would be a claim, not a measurement.
      </p>

      <H right={<span className="xtx-sub">read {when(mail.fetchedAt)}</span>}>
        Every office
      </H>
      <Filtered
        rows={mail.offices}
        placeholder="upazila, district, address or slug"
        match={(o, q) =>
          o.slug.includes(q) || o.upazilaEn.toLowerCase().includes(q) ||
          o.districtEn.toLowerCase().includes(q) || (o.email ?? '').toLowerCase().includes(q) ||
          o.upazilaBn.includes(q)}
        facets={[
          { key: 'bounced', label: 'Bounced', test: o => o.status === 'bounced' },
          { key: 'unsent', label: 'Not written to', test: o => o.status === 'unsent' },
          { key: 'unverifiable', label: 'Unverifiable', test: o => o.status === 'unverifiable' },
          { key: 'no-address', label: 'No address', test: o => o.status === 'no-address' },
        ]}
        render={rows => (
          <div className="xtx-scroll">
            <table>
              <thead>
                <tr>
                  <th>Upazila</th><th>District</th><th>Address</th><th>Status</th>
                  <th>Sent</th><th>Via</th><th>Opened</th><th>Replied</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(o => (
                  <tr key={o.slug}>
                    <td>{o.upazilaEn}<div className="xtx-sub">{o.upazilaBn}</div></td>
                    <td>{o.districtEn}</td>
                    <td style={{ wordBreak: 'break-all' }}>
                      {o.email ?? <span className="xtx-sub">{o.lookupNote ?? 'none found'}</span>}
                    </td>
                    <td>
                      <Chip kind={o.status === 'bounced' ? 'bad' : o.status === 'delivered' ? 'plain' : 'unknown'}>
                        {STATUS_TEXT[o.status]}
                      </Chip>
                    </td>
                    <td>{when(o.sentAt)}</td>
                    <td className="xtx-sub">{o.provider ?? '—'}</td>
                    <td className="xtx-sub">{NOT_MEASURED}</td>
                    <td className="xtx-sub">{o.repliedAt ? when(o.repliedAt) : NOT_MEASURED}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      />
    </>
  )
}
