/**
 * The benchmark for the name heuristic.  npm run eval:names
 *
 * Same contract as `npm run eval:search`: no model, no network, a fixed set of
 * cases, and a number that has to move before a change to lib/model/names.ts
 * lands. Reading the output of a detector and deciding it looks about right is
 * how a gate that protects the operator personally drifts into uselessness.
 *
 * THE TWO ERROR CLASSES ARE NOT EQUAL AND THE THRESHOLDS SAY SO.
 * A miss publishes a personal name and the liability is the operator's under
 * the Cyber Security Ordinance 2025. A false alarm delays one honest report
 * until a human reads it. So HOLD cases must all pass -- any miss fails the
 * run -- while PASS cases are allowed a small budget, because the alternative
 * to a few false alarms is the unstaffed queue migration 0010 deleted.
 *
 * Cases are written the way Bangladeshi office complaints are actually written:
 * mixed script, honorifics attached to roles, and the words that collide with
 * ordinary vocabulary (সরকার = government, ইসলাম = a religion, হক = an
 * entitlement, রায় = a verdict, আলম = the world, দাস = a servant).
 */
import { nameSuspects } from '../lib/model/names.ts'

/** Must be held. A person is named. */
const HOLD = [
  ['জনাব করিম আমার কাছে ৫০০ টাকা চেয়েছেন', 'honorific + given name'],
  ['মোঃ রফিকুল ইসলাম নামের কর্মকর্তা ঘুষ চেয়েছেন', 'Md. + name'],
  ['ডাঃ সেলিম আমাকে ফিরিয়ে দিয়েছেন', 'doctor title + name'],
  ['করিম সাহেব বলেছেন কাজ হবে না', 'name + সাহেব'],
  ['রহমান সাহেবের কাছে ফাইল আটকে আছে', 'name + সাহেবের'],
  ['তার নাম রুবেল, তিনি টাকা নিয়েছেন', 'declared name, single given name'],
  ['রুবেল নামে এক দালাল আমার কাছ থেকে টাকা নেয়', 'name before নামে'],
  ['আব্দুর রহমান নামের এক কর্মচারী', 'lexicon pair'],
  ['অফিসের কেরানি কামাল হোসেন ৩০০ টাকা নিয়েছেন', 'lexicon pair after a role'],
  ['Mr. Karim asked me for 500 taka at the counter', 'English honorific'],
  ['Md Rafiqul Islam refused to accept my application', 'Md + transliterated name'],
  ['The clerk Kamal Hossain demanded a bribe', 'transliterated lexicon pair'],
  ['Dr. Selim sent me away without seeing the file', 'Dr + name'],
  ['his name is Rubel and he took the money', 'declared, English'],
  ['অ্যাডভোকেট আনোয়ার আমার কাছে অতিরিক্ত ফি নিয়েছেন', 'advocate + name'],
  ['শ্রী প্রদীপ কুমার আমাকে হুমকি দিয়েছেন', 'Hindu honorific + name'],
  ['ফাতেমা খাতুন নামের এক নার্স টাকা চেয়েছেন', 'women\'s name pair'],
]

/** Must publish. No person is named -- only roles, offices, places, or words
 *  that merely resemble names. */
const PASS = [
  ['ইউএনও অফিসে তিনবার গিয়েও কাজ হয়নি', 'role + office only'],
  ['ইউএনও সাহেব অফিসে ছিলেন না', 'role + সাহেব, no name'],
  ['ডাক্তার সাহেব তিন ঘণ্টা পরে এসেছেন', 'role + সাহেব'],
  ['স্যার বললেন কাগজ ঠিক নেই', 'bare honorific, no name'],
  ['সরকার এই খাতে টাকা দিলেও কাজ হয়নি', 'সরকার = government'],
  ['সরকারি ফি ২০০ টাকা কিন্তু নিয়েছে ৭০০ টাকা', 'সরকারি = official'],
  ['আমার হক আদায় করতে পারিনি', 'হক = entitlement'],
  ['আদালতের রায় পেতে দুই বছর লেগেছে', 'রায় = verdict'],
  ['ভূমি অফিসের নায়েব অতিরিক্ত টাকা দাবি করেন', 'roles only'],
  ['থানার ওসি আমার অভিযোগ নিতে চাননি', 'role only'],
  ['সাব-রেজিস্ট্রি অফিসে দালালের মাধ্যমে কাজ করাতে হয়', 'office + generic দালাল'],
  ['জেলা প্রশাসকের কার্যালয়ে আবেদন জমা দিয়েছি', 'office only'],
  ['তহশিলদার আমার নামজারি আটকে রেখেছেন', 'role, নামজারি is one token'],
  ['পাসপোর্ট অফিসে সহকারী পরিচালক ৫০০০ টাকা চেয়েছেন', 'role only'],
  ['The UNO was not in the office on any of my three visits', 'role only'],
  ['the sub registrar demanded an extra fee of 2000 taka', 'role only'],
  ['I went to the land office in Dhaka South three times', 'office + place'],
  ['The Deputy Commissioner office rejected my application twice', 'office'],
  ['the police station refused to record my complaint', 'office'],
  ['Additional District Magistrate court, case pending two years', 'office chain'],
]

let missed = 0
let falseAlarm = 0

console.log('HOLD — a person is named, must not publish\n')
for (const [text, why] of HOLD) {
  const hits = nameSuspects({ narrative: text })
  const ok = hits.length > 0
  if (!ok) missed++
  const rules = hits.map(h => h.rule).join(',') || '—'
  console.log(`  ${ok ? 'held  ' : 'MISS  '} [${rules}]  ${why}`)
  if (!ok) console.log(`         ${text}`)
}

console.log('\nPASS — roles and offices only, must publish\n')
for (const [text, why] of PASS) {
  const hits = nameSuspects({ narrative: text })
  const ok = hits.length === 0
  if (!ok) falseAlarm++
  console.log(`  ${ok ? 'public' : 'ALARM '}  ${why}`)
  if (!ok) console.log(`         ${text}  ->  ${hits.map(h => `${h.rule}:${h.text}`).join(' | ')}`)
}

const recall = ((HOLD.length - missed) / HOLD.length) * 100
const precisionLoss = (falseAlarm / PASS.length) * 100

console.log(`\nrecall        ${recall.toFixed(0)}%  (${HOLD.length - missed}/${HOLD.length} names caught)`)
console.log(`false alarms  ${precisionLoss.toFixed(0)}%  (${falseAlarm}/${PASS.length} clean reports held)`)

// A miss is the failure that matters; there is no acceptable budget for it in
// this set, because every case here is an unambiguous name.
if (missed > 0) {
  console.error(`\nFAIL: ${missed} name(s) would have published.`)
  process.exit(1)
}
// Some false alarms are the price of the gate. Too many and the queue stops
// being read, which is the failure mode 0010 was written about.
const ALARM_BUDGET = 3
if (falseAlarm > ALARM_BUDGET) {
  console.error(`\nFAIL: ${falseAlarm} clean reports held, budget is ${ALARM_BUDGET}.`)
  console.error('A queue this noisy stops being read. Narrow the lists.')
  process.exit(1)
}
console.log('\nOK')
