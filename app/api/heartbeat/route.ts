import { admin } from '@/lib/db-admin'
import { send } from '@/lib/mail'
import { sameSecret } from '@/lib/webhook-auth'

/**
 * The check that runs when nobody is looking.
 *
 * WHY IT LIVES HERE AND NOT IN THE WORKFLOW. Every question worth asking needs
 * the service-role key, the mail credentials, or both. Putting the checks in a
 * GitHub Action means copying those secrets into a second place and rotating
 * them in two -- and scripts/rotate.sh exists because they do rotate. So the
 * knowledge stays in Vercel, this route asks the questions, and the scheduled
 * job outside holds exactly one secret and does nothing but call it.
 *
 * A REQUEST THAT SUCCEEDS IS ITSELF A CHECK. If the site is down, the database
 * is unreachable or a deploy is broken, this route cannot answer, and the caller
 * sees that without this file having to test for it.
 *
 * IT ONLY WRITES WHEN THERE IS SOMETHING TO SAY. An alert that arrives every
 * day is an alert nobody reads by the second week, which is worse than no alert
 * because it is a false sense of being watched. Mail goes out when a count
 * crosses zero, not on a schedule.
 *
 * WHAT IT DELIBERATELY DOES NOT DO is act. It does not answer a reply, dismiss
 * a flag or re-send to a bounced address. Each of those is a judgement about
 * correspondence with a government office, and a cron job that makes them is
 * the thing this project should least become.
 */

export const dynamic = 'force-dynamic'

type Check = { waiting: number; pulled: number; bounced24h: number; reports: number }

/** null means the question could not be asked, which is never the same as 0. */
const counted = (r: { count: number | null; error: unknown }): number | null =>
  r.error ? null : Number(r.count ?? 0)

export async function GET(req: Request) {
  const key = process.env.SOMOSSHA_WEBHOOK_KEY ?? ''
  const url = new URL(req.url)
  const given = req.headers.get('x-heartbeat-key') ?? url.searchParams.get('k') ?? ''
  if (!key || !sameSecret(given, key)) return new Response('no', { status: 401 })

  if (!admin) {
    return Response.json({ ok: false, error: 'service role is not configured' }, { status: 500 })
  }

  const dayAgo = new Date(Date.now() - 24 * 3600 * 1000).toISOString()

  const head = { count: 'exact' as const, head: true }
  const [waiting, pulled, bounced24h, reports] = (await Promise.all([
    // MATCHES mail_inbound_waiting_idx, and must keep matching it. This counted
    // every unhandled row regardless of kind, so the daily mail said "27
    // repl(y/ies) are unanswered" when all 27 were this project's own outreach
    // previews arriving at ops@. An alert that fires on the sender's own mail is
    // the alert nobody reads, which is the one thing this heartbeat exists not
    // to be. Null is included because a pre-0026 row was forwarded as human mail
    // and never classified, so it is still someone's to answer.
    admin.from('mail_inbound').select('*', head).is('handled_at', null).or('kind.is.null,kind.eq.reply'),
    admin.from('reports').select('*', head).eq('state', 'hidden'),
    admin.from('mail_events').select('*', head).eq('event', 'bounced').gte('occurred_at', dayAgo),
    admin.from('reports').select('*', head),
  ])).map(counted)

  // A null is a failed query, which is itself the finding. It must not read as
  // a zero, for the same reason `opened` is never rendered as 0 on the dashboard.
  const unreadable = [waiting, pulled, bounced24h, reports].some(v => v === null)
  const c: Check = {
    waiting: waiting ?? 0, pulled: pulled ?? 0,
    bounced24h: bounced24h ?? 0, reports: reports ?? 0,
  }

  // A pulled report is the urgent one: it is off the public ledger right now,
  // with no timer and no page, until a person looks at it.
  const notes: string[] = []
  if (unreadable) notes.push('One or more checks could not be read. That is a failure, not a zero.')
  if (c.pulled > 0) notes.push(`${c.pulled} report(s) are hidden by the flag threshold and awaiting review: npm run flags`)
  if (c.waiting > 0) notes.push(`${c.waiting} repl(y/ies) are unanswered: https://xtx.somossha.me/replies`)

  if (notes.length) {
    try {
      await send({
        identity: 'office',
        to: process.env.SOMOSSHA_ALERT_EMAIL || 'ops@somossha.me',
        subject: `somossha.me needs a person: ${notes.length} item(s)`,
        text: [
          'The scheduled check found something that does not resolve itself.',
          '',
          ...notes.map(line => `  - ${line}`),
          '',
          `reports on the ledger   ${c.reports}`,
          `bounces in last 24h     ${c.bounced24h}`,
          '',
          'Nothing has been acted on. Each of these is a judgement call.',
        ].join('\n'),
      })
    } catch {
      // An alert that cannot be sent must not turn the check itself into a
      // failure: the JSON below still reports everything the caller needs.
    }
  }

  return Response.json({
    ok: !unreadable,
    at: new Date().toISOString(),
    ...c,
    needsAttention: notes.length,
    notes,
  })
}
