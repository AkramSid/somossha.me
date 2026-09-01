import { loadInbox } from '@/lib/model/admin-inbox'
import { H, Stat, when, dailyFrom, Chip } from '../../ui/bits'
import { Chart } from '../../ui/Chart'
import { RepliesTable } from './RepliesTable'

export const dynamic = 'force-dynamic'

/**
 * What came back.
 *
 * Every other page here reports what this project sent. This one is the other
 * direction, and until migration 0023 it did not exist: mail to ops@ went
 * through Cloudflare into a personal Gmail inbox and stopped, so the answers
 * from 486 offices and 2,711 agencies were visible to exactly one person
 * remembering to look.
 *
 * WAITING IS THE NUMBER THAT MATTERS, and it is first for that reason. Total
 * replies is a vanity figure; replies nobody has dealt with is a queue, and a
 * civic project that writes to three thousand organisations and leaves their
 * answers unread has a worse problem than any bug on this dashboard.
 *
 * EMPTY IS NOT AN ERROR HERE, and the page says which empty it is. Before the
 * Cloudflare worker is pointed at /api/inbound nothing can arrive, so "no
 * replies yet" would be a lie of omission: the honest reading is "nothing has
 * been received", which is also true when the pipe is not connected.
 */
export default async function RepliesPage() {
  const inbox = await loadInbox()
  const arrivals = dailyFrom(inbox.rows.map(r => r.receivedAt), 30)
  const recent = arrivals.reduce((n, p) => n + p.count, 0)

  return (
    <>
      <H right={<span className="xtx-sub">read {when(new Date().toISOString())}</span>}>Replies</H>

      {!inbox.ok && (
        <p className="xtx-card" style={{ borderColor: 'var(--color-brand)' }}>
          The reply queue could not be read. It is missing, not empty.
        </p>
      )}

      {inbox.notForwarded > 0 && (
        <p className="xtx-card" style={{ borderColor: 'var(--color-brand)' }}>
          {inbox.notForwarded} repl{inbox.notForwarded === 1 ? 'y' : 'ies'} reached this page but did
          NOT reach the mailbox. The text is stored below, so nothing is lost, but nobody was
          emailed about it. Open the row for what the forward said. Machine mail is excluded:
          reports are recorded and deliberately never forwarded.
        </p>
      )}

      <div className="xtx-grid">
        <Stat label="Waiting" value={inbox.waiting.toLocaleString()} sub="human replies, unanswered" />
        <Stat label="Last 7 days" value={inbox.recent.toLocaleString()} />
        <Stat label="Received" value={inbox.rows.length.toLocaleString()} sub="since replies were recorded" />
        <Stat label="Machine" value={inbox.machine.toLocaleString()} sub="reports, not forwarded" />
      </div>

      {inbox.ok && inbox.rows.length === 0 && (
        <p className="xtx-card">
          Nothing has arrived yet. Replies are recorded only once the Cloudflare Email Worker in{' '}
          <code>workers/inbound-email.js</code> is pointed at this site, so an empty queue here means
          either that nobody has written back or that the worker is not connected. Mail to ops@ is
          forwarded to the mailbox either way.
        </p>
      )}

      {inbox.rows.length > 0 && (
        <>
          <H right={<span className="xtx-sub">last 30 days</span>}>Replies per day</H>
          {recent > 0
            ? <Chart points={arrivals} unit="replies" />
            : <p className="xtx-sub">Nothing has arrived in the last 30 days.</p>}

          <H right={<Chip kind={inbox.waiting ? 'bad' : 'plain'}>{inbox.waiting} waiting</Chip>}>Every reply</H>
          <RepliesTable rows={inbox.rows} />
        </>
      )}
    </>
  )
}
