import Link from 'next/link'
import { loadMail } from '@/lib/model/admin-mail'
import { H, Stat, Chip, when, NOT_MEASURED } from '../../ui/bits'
import { Filtered } from '../../ui/Filter'

export const dynamic = 'force-dynamic'

/**
 * Every message sent from somossha.me, campaign letters and transactional mail
 * together, straight from the provider with no local record in between.
 *
 * Filtered to our sending domain. The Resend account also holds pliho.com, so
 * an unfiltered list would put a second project's recipients on this page --
 * one more consequence of a shared account that a filter patches over and does
 * not fix.
 */
export default async function MailPage() {
  const mail = await loadMail()
  const byEvent = new Map<string, number>()
  for (const m of mail.all) byEvent.set(m.event, (byEvent.get(m.event) ?? 0) + 1)

  return (
    <>
      <H right={<Link href="/data" className="xtx-sub">export CSV</Link>}>Mail</H>

      {mail.error && (
        <p className="xtx-card" style={{ borderColor: 'var(--color-brand)' }}>{mail.error}</p>
      )}

      <div className="xtx-grid">
        <Stat label="Messages" value={mail.all.length.toLocaleString()} sub="from somossha.me" />
        {[...byEvent.entries()].sort((a, b) => b[1] - a[1]).map(([event, n]) => (
          <Stat key={event} label={event.replace(/_/g, ' ')} value={n.toLocaleString()} />
        ))}
        <Stat label="Opened" value={NOT_MEASURED} sub="tracking off, by choice" />
      </div>

      <H right={<span className="xtx-sub">read {when(mail.fetchedAt)}</span>}>Every message</H>
      <Filtered
        rows={mail.all}
        placeholder="recipient or subject"
        match={(m, q) => m.to.toLowerCase().includes(q) || m.subject.toLowerCase().includes(q)}
        facets={[{ key: 'bad', label: 'Not delivered', test: m => m.event !== 'delivered' }]}
        render={rows => (
          <div className="xtx-scroll">
            <table>
              <thead>
                <tr><th>Sent</th><th>To</th><th>Subject</th><th>State</th><th>Opened</th></tr>
              </thead>
              <tbody>
                {rows.map(m => (
                  <tr key={m.id}>
                    <td>{when(m.sentAt)}</td>
                    <td style={{ wordBreak: 'break-all' }}>{m.to}</td>
                    <td>{m.subject}</td>
                    <td>
                      <Chip kind={m.event === 'delivered' ? 'plain' : m.event === 'bounced' ? 'bad' : 'unknown'}>
                        {m.event}
                      </Chip>
                    </td>
                    <td className="xtx-sub">{NOT_MEASURED}</td>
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
