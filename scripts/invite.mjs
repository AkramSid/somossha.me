/**
 * Send one upazila invitation, and record that it went.
 *
 *   node --experimental-strip-types --import ./scripts/ts-resolve.mjs \
 *     scripts/invite.mjs --slug brahmanbaria-nabinagar [--dry] [--to override]
 *
 * Everything except the slug comes out of outreach/upazilas.json, so the
 * address, the Bangla name and the district link cannot drift from the list the
 * tracker reports on. A slug with no recorded email refuses to send rather than
 * falling back to anything: see scripts/outreach.mjs on why no address here is
 * ever guessed.
 *
 * The letter body is read from the file the generator produced, never rebuilt,
 * so the mail and the enclosure are the same document.
 *
 * ONE AT A TIME, ON PURPOSE. There is no bulk mode. A loop over several hundred
 * government addresses is not a flag you add to a send script: it needs a
 * verified list, a decision to send to it, and a pace that does not burn the
 * domain that also carries the reply tokens.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { unoInvite } from '../lib/email/outreach.ts'
import { send } from '../lib/mail.ts'

const arg = (k, d) => {
  const i = process.argv.indexOf(`--${k}`)
  return i > -1 ? process.argv[i + 1] : d
}
const slug = arg('slug')
if (!slug) { console.error('need --slug'); process.exit(1) }

const list = JSON.parse(readFileSync('outreach/upazilas.json', 'utf8'))
const row = list.find(r => r.slug === slug)
if (!row) { console.error(`no such upazila: ${slug}`); process.exit(1) }

const to = arg('to', row.email)
const dry = process.argv.includes('--dry')
if (!to && !dry) {
  console.error(`no address recorded for ${slug}. Add it to outreach/upazilas.json with its source.`)
  process.exit(1)
}

const dir = `${process.env.HOME}/second-brain/raw/Somossha Outreach/out`
const letterPath = `${dir}/somossha-letter-${arg('letter', slug)}.txt`
if (!existsSync(letterPath)) {
  console.error(`no letter generated for ${slug}. Run make_letter.py first:\n` +
    `  python3 "${process.env.HOME}/second-brain/raw/Somossha Outreach/make_letter.py" ` +
    `"${row.upazilaBn}" "${row.districtBn}" ${slug}`)
  process.exit(1)
}

const built = unoInvite({
  letterText: readFileSync(letterPath, 'utf8'),
  upazilaBn: row.upazilaBn,
  upazilaEn: row.upazilaEn,
  placeUrl: `https://somossha.me/transparency?level=upazila&in=${row.districtId}`,
  // The same specimen everywhere. A different local report per office would
  // turn an illustration of the format into an accusation aimed at the reader.
  sample: {
    id: 'c861c4',
    subject: 'যথাসময়ে সরকারি সেবা না পাওয়া ও ট্রেড লাইসেন্সের নির্ধারিত ফি-এর বাইরে অতিরিক্ত অর্থ আদায়',
    officeBn: 'শ্রীরামপুর ইউনিয়ন পরিষদ',
    officialFee: '৳ ৫০৬',
    amountPaid: '৳ ৮০০',
    reportUrl: 'https://somossha.me/r/c861c4',
  },
  disclosure: arg('disclosure', undefined),
})

if (dry) {
  console.log('to      :', to ?? '(none recorded)')
  console.log('SUBJECT :', built.subject); console.log(); console.log(built.text)
  process.exit(0)
}

const res = await send({
  identity: 'office',
  kind: 'campaign',
  to, subject: built.subject, text: built.text, html: built.html,
  attachments: [{ filename: 'somossha-c861c4.pdf',
                  content: readFileSync('outreach/letter-c861c4.pdf').toString('base64') }],
})

// Recorded immediately after the API accepts it. A send that happened and was
// not logged is worse than one that never happened: it cannot be counted, and
// the office lands on the district-letter list for ignoring a message nobody
// knows was sent.
const LOG = 'outreach/tracker.json'
const log = existsSync(LOG) ? JSON.parse(readFileSync(LOG, 'utf8')) : []
log.push({
  slug, to, messageId: res?.data?.id ?? null,
  sentAt: new Date().toISOString(),
  deliveryState: 'sent', repliedAt: null,
})
writeFileSync(LOG, JSON.stringify(log, null, 1))

console.log('to      :', to)
console.log('id      :', res?.data?.id)
console.log('logged  :', LOG)
