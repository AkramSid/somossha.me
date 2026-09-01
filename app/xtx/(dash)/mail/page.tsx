import Link from 'next/link'
import { loadMail } from '@/lib/model/admin-mail'
import { H, Stat, when, dailyFrom, NOT_MEASURED } from '../../ui/bits'
import { Panel, type Slice } from '../../ui/Panel'
import { Chart } from '../../ui/Chart'
import { MessagesTable } from './MessagesTable'

export const dynamic = 'force-dynamic'

/**
 * Every message sent from somossha.me, campaign letters and transactional mail
 * together, straight from the provider with no local record in between.
 *
 * Filtered to our sending domain. The Resend account also holds pliho.com, so
 * an unfiltered list would put a second project's recipients on this page --
 * one more consequence of a shared account that a filter patches over and does
 * not fix.
 *
 * THE DELIVERY PANEL IS NOT THE OUTREACH ONE. Outreach counts offices, of which
 * there are exactly 509 and each has one state. This counts messages, of which
 * an office may have several. Two pages, two denominators, and mixing them is
 * how "we reached 509" becomes a number nobody can reproduce.
 */
export default async function MailPage() {
  const mail = await loadMail()

  const byEvent = new Map<string, number>()
  for (const m of mail.all) byEvent.set(m.event, (byEvent.get(m.event) ?? 0) + 1)

  const events: Slice[] = [...byEvent.entries()]
    .map(([id, value]) => ({ id, label: id.replace(/_/g, ' '), value }))
    .sort((a, b) => b.value - a.value)

  const recipients = new Map<string, number>()
  for (const m of mail.all) {
    const domain = m.to.split('@')[1]?.toLowerCase() ?? 'unknown'
    recipients.set(domain, (recipients.get(domain) ?? 0) + 1)
  }
  const byDomain: Slice[] = [...recipients.entries()]
    .map(([id, value]) => ({ id, label: id, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 10)

  const sends = dailyFrom(mail.all.map(m => m.sentAt), 30)
  const recent = sends.reduce((s, p) => s + p.count, 0)

  return (
    <>
      <H right={<Link href="/data" className="xtx-sub">export CSV</Link>}>Mail</H>

      {mail.volume.unobservable > 0 && (
        <p className="xtx-sub">
          {mail.volume.campaignSent.toLocaleString()} campaign letters have gone out.
          Only the {mail.volume.observable.toLocaleString()} sent through Resend have a delivery
          state; the other {mail.volume.unobservable.toLocaleString()} went through ZeptoMail,
          whose message ids are opaque and whose token is send-only, so nothing on this page can
          report on them. Everything below counts Resend&rsquo;s {mail.all.length.toLocaleString()} messages
          and no others.
        </p>
      )}

      {mail.error && (
        <p className="xtx-card" style={{ borderColor: 'var(--color-brand)' }}>{mail.error}</p>
      )}

      <div className="xtx-grid">
        <Stat label="Messages" value={mail.all.length.toLocaleString()} sub="via Resend, all it can see" />
        <Stat label="No state" value={mail.volume.unobservable.toLocaleString()} sub="sent via ZeptoMail" />
        <Stat label="Last 30 days" value={recent.toLocaleString()} />
        {events.map(e => (
          <Stat key={e.id} label={e.label} value={e.value.toLocaleString()} />
        ))}
        <Stat label="Opened" value={NOT_MEASURED} sub="tracking off, by choice" />
      </div>

      <H right={<span className="xtx-sub">last 30 days</span>}>Sent per day</H>
      {recent > 0
        ? <Chart points={sends} unit="messages" />
        : <p className="xtx-sub">Nothing has been sent in the last 30 days.</p>}

      <div className="xtx-panels">
        <Panel
          title="Last event"
          metrics={[{ id: 'messages', label: 'Messages' }]} metric="messages"
          rows={events} total={mail.all.length}
          empty="The account returned no messages for this domain"
          note="Resend's last known event per message, over the messages Resend sent. Delivered is unmarked because receiving what you were sent is the baseline, not an achievement."
        />
        <Panel
          title="Recipient domains"
          metrics={[{ id: 'messages', label: 'Messages' }]} metric="messages"
          rows={byDomain}
          empty="Nothing sent yet"
          note="Where this project's Resend mail actually goes, top ten. Government addresses cluster here, which is the check that a batch went where it was meant to. The ZeptoMail sends are absent, so this is not the shape of the whole campaign."
        />
      </div>

      <H right={<span className="xtx-sub">read {when(mail.fetchedAt)}</span>}>Every message</H>
      <MessagesTable rows={mail.all} />
    </>
  )
}
