/**
 * Send the two press pitches. One-off, hand-verified content, not a batch tool.
 *
 * Reads TO/SUBJECT out of the first two lines of each pitch file so the sent
 * subject and recipient can never drift from what was reviewed as text.
 */
import { readFileSync } from 'node:fs'
import { send } from '../lib/mail.ts'

const DIR = `${process.env.HOME}/Downloads/Somossha Outreach`
const files = ['pitch-tbs-tanzia.txt', 'pitch-dailystar-farhan.txt', 'pitch-a2i-nahid.txt']
const brief = readFileSync(`${DIR}/press-brief-somossha.docx`).toString('base64')

for (const f of files) {
  const raw = readFileSync(`${DIR}/${f}`, 'utf8')
  const lines = raw.split('\n')
  const to = lines[0].match(/^TO:\s*([^\s(]+)/)?.[1]
  // CC is optional and lives on its own line right after TO, so a file with
  // none just falls through with cc left undefined.
  const ccLine = lines[1].match(/^CC:\s*([^\s(]+)/)?.[1]
  const headerLines = ccLine ? 3 : 2
  const subject = lines[headerLines - 1].replace(/^SUBJECT:\s*/, '')
  const body = lines.slice(headerLines + 1).join('\n').trimStart()
  if (!to) { console.log(`SKIP ${f}: no TO found`); continue }

  const res = await send({
    identity: 'office', to, ...(ccLine ? { cc: ccLine } : {}), subject, text: body,
    attachments: [{ filename: 'somossha-press-brief.docx', content: brief }],
  })
  console.log(`${f} -> ${to}`)
  console.log(`   id: ${res?.data?.id ?? 'FAILED: ' + JSON.stringify(res?.error)}`)
}
