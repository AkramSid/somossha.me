/**
 * Send one upazila invitation.
 *
 *   node --experimental-strip-types --import ./scripts/ts-resolve.mjs \
 *     scripts/invite.mjs --slug nabinagar --upazila নবীনগর --district ব্রাহ্মণবাড়িয়া \
 *     --place brahmanbaria --to ops@somossha.me
 *
 * The letter is read from the file the generator produced, never rebuilt here,
 * so the body of the mail and the attached PDF are the same document.
 *
 * There is no bulk mode and there should not be one until a verified list
 * exists and someone has decided, explicitly, to send to it. A loop over
 * several hundred government addresses is not a flag you add to a demo script.
 */
import { readFileSync } from 'node:fs'
import { unoInvite } from '../lib/email/outreach.ts'
import { send } from '../lib/mail.ts'

const arg = (k, d) => {
  const i = process.argv.indexOf(`--${k}`)
  return i > -1 ? process.argv[i + 1] : d
}

const slug     = arg('slug', 'nabinagar')
const upazila  = arg('upazila', 'নবীনগর')
const place    = arg('place', 'brahmanbaria')      // district id, for the deep link
const to       = arg('to', 'ops@somossha.me')
const dir      = `${process.env.HOME}/Downloads/Somossha Outreach/out`

const built = unoInvite({
  letterText: readFileSync(`${dir}/somossha-letter-${slug}.txt`, 'utf8'),
  upazilaBn: upazila,
  upazilaEn: arg('upazilaEn', 'Nabinagar'),
  placeUrl: `https://somossha.me/transparency?level=upazila&in=${place}`,
  // The same specimen for every upazila: it illustrates the format, and a
  // different local report per office would make it an accusation instead.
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

const b64 = p => readFileSync(p).toString('base64')

if (process.argv.includes('--dry')) {
  console.log('SUBJECT: ' + built.subject); console.log(); console.log(built.text)
  process.exit(0)
}

const res = await send({
  identity: 'office',
  to, subject: built.subject, text: built.text, html: built.html,
  // ONE ATTACHMENT, the specimen. The letter used to ride along as a PDF and a
  // docx as well, and both are now redundant: the letter is the body of this
  // message, so attaching it again asked the recipient to open a file to read
  // something already in front of them. It also cost about 80 KB and two extra
  // attachments on a cold message to a government address, which is exactly the
  // shape a spam filter scores against. The enclosure list in the letter names
  // this one file and nothing else.
  attachments: [
    { filename: 'somossha-c861c4.pdf', content: b64('/tmp/somossha-c861c4.pdf') },
  ],
})
console.log('to      :', to)
console.log('subject :', built.subject)
console.log('id      :', res?.data?.id ?? JSON.stringify(res))
