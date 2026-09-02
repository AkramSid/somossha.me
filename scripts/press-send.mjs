/**
 * The press and institutional pitches. One-off, hand-written content.
 *
 *   npm run press                        PREVIEW every unsent pitch to ops@
 *   npm run press -- pitch-newage.txt    preview just that one
 *   npm run press -- --send              actually send them
 *   npm run press -- --send pitch-x.txt  send one
 *   npm run press -- --list              what has gone and what has not
 *
 * Go through npm, not `node scripts/press-send.mjs`. The npm script carries two
 * things this file cannot do without. The ts-resolve loader, because this
 * reaches lib/email/, whose modules import each other without file extensions,
 * so run bare it dies on module resolution before it previews anything. And
 * `--env-file-if-exists=.env.local`, because a bare node script does not get
 * the environment Next loads for itself, so without it lib/mail.ts finds
 * neither provider token and throws after the letters are already rendered.
 *
 * ---------------------------------------------------------------------------
 * IT PREVIEWS BY DEFAULT AND SENDS ONLY WHEN TOLD
 * ---------------------------------------------------------------------------
 * A standing rule from the operator, and the right one: every custom email is
 * sent to ops@somossha.me first, read there, and shipped only after that.
 *
 * So the safe thing is the default and the irreversible thing needs a flag. The
 * previous shape of this file sent the moment it ran, which means the command
 * you type to see what a pitch looks like was also the command that mailed a
 * national newspaper. These are one-shot: an editor who has already ignored one
 * pitch will not read the corrected one.
 *
 * A PREVIEW IS THE REAL MESSAGE, not a description of it. Same renderer, same
 * subject line, same attachment, same code path -- only the envelope changes,
 * and the true recipient is printed at the top of the body. Anything else is
 * reviewing one thing and shipping another.
 *
 * ---------------------------------------------------------------------------
 * IT REMEMBERS WHAT IT SENT
 * ---------------------------------------------------------------------------
 * There was no send log at all, so running this twice pitched the same
 * journalist twice. The tracker lives beside the drafts in the vault rather
 * than in the repository, for the same reason the BAIRA tracker does: these are
 * named individuals at named outlets.
 *
 * TO and SUBJECT are read out of the first lines of the pitch file, so what is
 * reviewed as text is exactly what is addressed and sent. A pitch whose TO line
 * is a placeholder is skipped rather than guessed at.
 */
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs'
import { send } from '../lib/mail.ts'
import { renderPitch } from '../lib/email/pitch.ts'

const DIR = `${process.env.HOME}/second-brain/raw/Somossha Outreach`
const LOG = `${DIR}/press-tracker.json`
const REVIEW_TO = 'ops@somossha.me'

/** Sits above the real letter in a preview, in the plainest possible styling so
 *  it can never be mistaken for part of the letter itself. */
const previewBanner = (to, cc, file) =>
  `<div style="background:#fffbe6;border-bottom:2px solid #e0c200;padding:14px 18px;font:13px/1.6 -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#4a3f00">
     <strong>PREVIEW.</strong> Not sent to the recipient.<br>
     would go to: <strong>${to}</strong>${cc ? ` &nbsp; cc: <strong>${cc}</strong>` : ''}<br>
     draft: <code>${file}</code><br>
     to ship: <code>npm run press -- --send ${file}</code>
   </div>`

const SEND = process.argv.includes('--send')
const LIST = process.argv.includes('--list')
const named = process.argv.slice(2).filter(a => !a.startsWith('--'))

const log = existsSync(LOG) ? JSON.parse(readFileSync(LOG, 'utf8')) : []
const alreadySent = new Set(log.filter(e => e.sent).map(e => e.file))

/** Every pitch in the vault, minus the two that are not pitches: a template
 *  with no recipient, and a draft its own first line marks SUPERSEDED. */
const discovered = readdirSync(DIR)
  .filter(f => f.startsWith('pitch-') && f.endsWith('.txt'))
  .filter(f => {
    const first = readFileSync(`${DIR}/${f}`, 'utf8').split('\n')[0]
    return /^TO:\s*[^\s(\[]+@/.test(first)
  })
  .sort()

if (LIST) {
  console.log('pitch                          state')
  console.log('-----                          -----')
  for (const f of discovered) {
    const row = log.find(e => e.file === f)
    console.log(`${f.padEnd(30)} ${row?.sent ? 'SENT ' + row.sentAt.slice(0, 10) : 'not sent'}`)
  }
  const skipped = readdirSync(DIR).filter(f => f.startsWith('pitch-') && f.endsWith('.txt') && !discovered.includes(f))
  if (skipped.length) console.log(`\nnot pitches (no usable TO line): ${skipped.join(', ')}`)
  process.exit(0)
}

const files = named.length ? named : discovered.filter(f => !alreadySent.has(f))

if (!files.length) {
  console.log('Nothing to do. Every pitch has been sent; --list to see when.')
  process.exit(0)
}

// NO ATTACHMENT. lib/mail.ts says it plainly: an attachment from an unknown
// sender is the single strongest spam signal a cold message can carry, and a
// pitch that lands in a spam folder is worth less than one nobody opens. The
// letter carries the whole argument and a link.

console.log(SEND ? 'SENDING FOR REAL' : `PREVIEW ONLY -> ${REVIEW_TO}`)
console.log(`${files.length} pitch(es)\n`)

for (const f of files) {
  if (SEND && alreadySent.has(f) && !named.length) { console.log(`skip ${f}: already sent`); continue }

  // The draft owns the words, lib/email/pitch.ts owns the paper. Reflowing
  // happens there, so what is reviewed as text and what is sent as a letter
  // can never be two different things.
  const { to, cc: ccLine, subject, text: body, html } = renderPitch(readFileSync(`${DIR}/${f}`, 'utf8'))

  if (!to || !/@/.test(to)) { console.log(`SKIP ${f}: no usable TO line`); continue }

  if (SEND && alreadySent.has(f)) {
    console.log(`REFUSING ${f}: already sent ${log.find(e => e.file === f).sentAt}. Delete the row in press-tracker.json to override.`)
    continue
  }

  // The preview carries the real envelope as text at the top, so the reviewer
  // sees exactly who this would go to without it being addressed to them.
  const banner = [
    '─────────────────────────────────────────────',
    `PREVIEW. Not sent to the recipient.`,
    `would go to: ${to}${ccLine ? `   cc: ${ccLine}` : ''}`,
    `draft file:  ${f}`,
    `to ship:     npm run press -- --send ${f}`,
    '─────────────────────────────────────────────',
    '',
    '',
  ].join('\n')

  const res = await send({
    identity: 'office',
    kind: 'campaign',
    to: SEND ? to : REVIEW_TO,
    ...(SEND && ccLine ? { cc: ccLine } : {}),
    subject: SEND ? subject : `[PREVIEW to ${to}] ${subject}`,
    text: SEND ? body : banner + body,
    // The preview carries the same rendered letter, with the envelope note
    // above it. Reviewing plain text and shipping a designed letter would be
    // reviewing one thing and sending another.
    html: SEND ? html : previewBanner(to, ccLine, f) + html,
  })

  const ok = !!res?.data?.id
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${f.padEnd(30)} ${SEND ? to : REVIEW_TO}`)
  if (!ok) { console.log(`     ${JSON.stringify(res?.error)}`); continue }

  // Only a real send is recorded. A preview must never make a pitch look spent.
  if (SEND) {
    log.push({ file: f, to, cc: ccLine ?? null, subject, sent: true,
               messageId: res.data.id, provider: res.data.provider, sentAt: new Date().toISOString() })
    writeFileSync(LOG, JSON.stringify(log, null, 1))
  }
}

console.log(SEND
  ? `\nSent. ${LOG} updated.`
  : `\nPreviews are in ${REVIEW_TO}. Read them, then: npm run press -- --send`)
