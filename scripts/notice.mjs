/**
 * Send an office its right of reply.
 *
 *   npm run notice -- --report a1b2c3 --to ric.brahmanbaria@example.gov.bd
 *   npm run notice -- --report a1b2c3 --to x@y.gov.bd --days 30
 *   npm run notice -- --report a1b2c3 --to x@y.gov.bd --dry
 *
 * WHY A SCRIPT. Same reasoning as `npm run export`: there is no admin login on
 * this site and there should not be one. Sending a notice is an editorial act
 * that puts the site's name on a letter to a government office, and it needs a
 * human who has read the report deciding to send it, not a cron job and not a
 * button behind a password that can be phished or subpoenaed.
 *
 * WHAT IT WRITES, and why it is in this order:
 *
 *   1. A 256-bit token, kept in memory. Only its SHA-256 goes to the database.
 *   2. `reply_tokens` row. If the send fails the token is simply never used;
 *      an orphan hash is inert.
 *   3. The mail.
 *   4. `reports.reply_requested_at` and `reply_deadline`, LAST and only on a
 *      successful send. That column is the denominator of the office's public
 *      Reply rate, so writing it before the letter actually left would mean
 *      scoring an office for ignoring something that never arrived. That exact
 *      arithmetic is what migration 0019 exists to undo.
 */
import { createClient } from '@supabase/supabase-js'
import { createHash, randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'

const argv = process.argv.slice(2)
const flag = name => {
  const i = argv.indexOf(`--${name}`)
  return i === -1 ? null : (argv[i + 1] ?? null)
}
const has = name => argv.includes(`--${name}`)

const reportId = (flag('report') ?? '').trim().toLowerCase()
const to = (flag('to') ?? '').trim()
const days = Number(flag('days') ?? 21)
const dry = has('dry')

if (!/^[0-9a-f]{6}$/.test(reportId) || !to.includes('@') || !Number.isFinite(days) || days < 1) {
  console.error('Usage: npm run notice -- --report <6 hex> --to <email> [--days 21] [--dry]')
  process.exit(1)
}

// .env.local is not loaded for a bare node script the way it is for Next.
const env = Object.fromEntries(
  readFileSync(new URL('../.env.local', import.meta.url), 'utf8')
    .split('\n')
    .filter(l => l.trim() && !l.trim().startsWith('#'))
    .map(l => {
      const i = l.indexOf('=')
      return [l.slice(0, i).trim(), l.slice(i + 1).trim()]
    }),
)
for (const [k, v] of Object.entries(env)) process.env[k] ??= v

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key) {
  console.error('Need NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (env or .env.local).')
  process.exit(1)
}
if (!dry && !process.env.RESEND_API_KEY) {
  console.error('Need RESEND_API_KEY to actually send. Use --dry to mint a link without sending.')
  process.exit(1)
}

const { officeNotice } = await import('../lib/email/templates.ts')
const { districtById } = await import('../lib/registry/geography.ts')
const { officeById } = await import('../lib/registry/offices.ts')

const db = createClient(url, key, { auth: { persistSession: false } })
const SITE = process.env.NEXT_PUBLIC_SITE_URL || 'https://somossha.me'

const { data: r, error } = await db
  .from('reports')
  .select('id,subject,narrative,office_id,district_id,occurred_on,state,reply_requested_at,reply_deadline,replied_at')
  .eq('id', reportId)
  .maybeSingle()

if (error) {
  // Before migration 0019 the reply columns do not exist and PostgREST answers
  // 400 for the whole select, which would otherwise read as "no such report"
  // and send the operator hunting for the wrong thing.
  const missing = /column .* does not exist|reply_requested_at|reply_deadline/i.test(error.message ?? '')
  console.error(
    missing
      ? 'The reply columns are missing. Run supabase/migrations/0019_right_of_reply.sql first.'
      : `Could not read report ${reportId}: ${error.message}`,
  )
  process.exit(1)
}
if (!r) {
  console.error(`No report ${reportId}.`)
  process.exit(1)
}
// A hidden report is not published, so there is nothing for the office to answer
// in public and a notice would point at a 404.
if (!['documented', 'corroborated', 'replied'].includes(r.state)) {
  console.error(`Report ${reportId} is '${r.state}', not published. Nothing to notify about.`)
  process.exit(1)
}
if (r.replied_at) {
  console.error(`Report ${reportId} has already been answered. Not sending a second notice.`)
  process.exit(1)
}
if (r.reply_requested_at && !has('again')) {
  console.error(
    `A notice already went out for ${reportId} on ${String(r.reply_requested_at).slice(0, 10)}.\n` +
    'Pass --again to send another. The original deadline is kept, so the reply rate is not reset by a chase.',
  )
  process.exit(1)
}

const office = officeById(r.office_id)
const district = districtById(r.district_id)
const deadline = new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10)

// base64url, 32 bytes. Lives in this process and in the mail, nowhere else.
const token = randomBytes(32).toString('base64url')
const tokenHash = createHash('sha256').update(token).digest('hex')
const replyUrl = `${SITE}/reply/${token}`

const mail = officeNotice({
  id: r.id,
  subject: r.subject,
  officeBn: office?.bn ?? r.office_id,
  officeEn: office?.en ?? r.office_id,
  districtBn: district?.bn ?? r.district_id,
  districtEn: district?.en ?? r.district_id,
  occurredOn: r.occurred_on,
  occurredOnEn: r.occurred_on,
  summaryBn: String(r.narrative).slice(0, 400),
  replyByBn: deadline,
  replyByEn: deadline,
  replyUrl,
})

if (dry) {
  console.log(`DRY RUN, nothing written and nothing sent.\n`)
  console.log(`  report    ${r.id}  ${r.subject}`)
  console.log(`  office    ${office?.en ?? r.office_id}`)
  console.log(`  to        ${to}`)
  console.log(`  deadline  ${deadline}`)
  console.log(`  subject   ${mail.subject}`)
  console.log(`\n  link      ${replyUrl}`)
  console.log('\nThis link is NOT live: no row was written, so it resolves to nothing.')
  process.exit(0)
}

// The address is stored only as a hash, so the operator can answer "was this
// office notified" without the table becoming a list of officials' addresses.
const sentToHash = createHash('sha256').update(to.toLowerCase()).digest('hex')

const { error: tokErr } = await db
  .from('reply_tokens')
  .insert({ token_hash: tokenHash, report_id: r.id, sent_to_hash: sentToHash })
if (tokErr) {
  console.error(`Could not store the token: ${tokErr.message}`)
  process.exit(1)
}

const { send } = await import('../lib/mail.ts')
try {
  await send({ identity: 'office', to, subject: mail.subject, text: mail.text, html: mail.html })
} catch (e) {
  // The token row is left behind deliberately. It is a hash of a string that
  // was never sent to anyone, so it is unusable, and deleting it here would
  // need a second failure path of its own.
  console.error(`Send failed, and reply_requested_at was NOT set: ${e?.message ?? e}`)
  console.error('The office has not been notified, so its reply rate is untouched. Fix the mail and run again.')
  process.exit(1)
}

// Only now. See the header comment: this column is a public score.
const patch = { reply_requested_at: new Date().toISOString() }
if (!r.reply_requested_at) patch.reply_deadline = deadline
const { error: upErr } = await db.from('reports').update(patch).eq('id', r.id)
if (upErr) {
  console.error(`Mail sent but the report could not be marked: ${upErr.message}`)
  console.error(`Set it by hand: update reports set reply_requested_at = now(), reply_deadline = '${deadline}' where id = '${r.id}';`)
  process.exit(1)
}

console.log(`Notice sent for ${r.id} to ${to}. Deadline ${r.reply_deadline ?? deadline}.`)
console.log('The reply link was in that mail and is not stored anywhere. To resend, run again with --again.')
