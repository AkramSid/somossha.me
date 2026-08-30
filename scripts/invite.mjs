/**
 * Send one upazila invitation. Demo mode by default.
 *
 *   node --experimental-strip-types --import ./scripts/ts-resolve.mjs scripts/invite.mjs --to ops@somossha.me
 *
 * There is no bulk mode in this file and there should not be one until a real
 * list exists and someone has decided, explicitly, to send to it. A loop over
 * 495 government addresses is not a flag you add to a demo script.
 */
import { readFileSync } from 'node:fs'
import { unoInvite } from '../lib/email/outreach.ts'
import { send } from '../lib/mail.ts'

const arg = (k, d) => {
  const i = process.argv.indexOf(`--${k}`)
  return i > -1 ? process.argv[i + 1] : d
}

const built = unoInvite({
  officerName: 'মোঃ মাহমুদুল হাসান',
  upazilaBn: 'নবীনগর',   districtBn: 'ব্রাহ্মণবাড়িয়া',
  upazilaEn: 'Nabinagar', districtEn: 'Brahmanbaria',
  placeUrl: 'https://somossha.me/transparency?level=upazila&in=brahmanbaria',
  sample: {
    id: 'c861c4',
    subject: 'যথাসময়ে সরকারি সেবা না পাওয়া ও ট্রেড লাইসেন্সের নির্ধারিত ফি-এর বাইরে অতিরিক্ত অর্থ আদায়',
    officeBn: 'শ্রীরামপুর ইউনিয়ন পরিষদ',
    officialFee: '৳ ৫০৬',
    amountPaid: '৳ ৮০০',
    reportUrl: 'https://somossha.me/r/c861c4',
  },
  // Stated because it is true and because the recipient is in a position to
  // find out. See InviteArgs.disclosure.
  disclosure: 'স্বচ্ছতার স্বার্থে জানানো প্রয়োজন মনে করছি: সংযুক্ত নমুনা প্রতিবেদনটি (আইডি c861c4) আমাদের একজনের পরিবারের সদস্যের নিজস্ব অভিজ্ঞতা থেকে জমা দেওয়া। এটি ওই প্রতিবেদনের বিষয়ে কোনো ব্যবস্থা গ্রহণের অনুরোধ নয়, কেবল প্রতিবেদনের গঠন দেখানোর জন্য সংযুক্ত করা হয়েছে।',
  senders: 'আকরাম সিদ্দিকী ও রাকিব সিদ্দিকী',
})

const b64 = p => readFileSync(p).toString('base64')

const to = arg('to', 'ops@somossha.me')
const res = await send({
  identity: 'office',
  to,
  subject: built.subject,
  text: built.text,
  html: built.html,
  attachments: [
    { filename: 'somossha-c861c4.pdf', content: b64('/tmp/somossha-c861c4.pdf') },
    { filename: 'somossha-uno-letter.docx',
      content: b64(process.env.HOME + '/Downloads/Somossha Outreach/UNO_Letter_Bangla.docx') },
  ],
})

console.log('to      :', to)
console.log('subject :', built.subject)
console.log('result  :', JSON.stringify(res, null, 2))
