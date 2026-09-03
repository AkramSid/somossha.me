/**
 * Send the invitation to upazilas that have not had it, one message each.
 *
 * ONE RECIPIENT PER MESSAGE, NEVER A BCC LIST. Each letter is addressed to a
 * named office in its own address block, so a shared envelope would put 488
 * government addresses in front of each other and make a personally addressed
 * letter obviously a circular. The cost is 488 API calls; that is the correct
 * cost.
 *
 *   ... send-batch.mjs --dry            verify everything, send nothing
 *   ... send-batch.mjs --limit 25       send at most 25
 *   ... send-batch.mjs --only <slug>    one office
 *
 * IDEMPOTENT. A slug already in the tracker is skipped, so re-running after an
 * interruption resumes rather than sending twice. Re-sending an unsolicited
 * letter to a government office is the single worst failure this script can
 * have, worse than sending none.
 *
 * The one exception is a HARD BOUNCE, which means the office never received the
 * letter, so a retry is a first delivery rather than a second contact. It is
 * allowed only when the registry now holds a different address than the one
 * that bounced. See `retryable` below.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { letterFor, LetterError } from '../lib/email/letter.ts'
import { unoInvite } from '../lib/email/outreach.ts'
import { send } from '../lib/mail.ts'

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > -1 ? process.argv[i + 1] : d }
const DRY = process.argv.includes('--dry')
const LIST = 'outreach/upazilas.json'
const LOG = 'outreach/tracker.json'

const rows = JSON.parse(readFileSync(LIST, 'utf8'))
const log = existsSync(LOG) ? JSON.parse(readFileSync(LOG, 'utf8')) : []

/**
 * Slug to the last thing we know about it. Keyed on the slug rather than held
 * as a Set because a hard bounce means the office never received the letter,
 * so it is the one state worth reconsidering.
 */
const seen = new Map(log.map(e => [e.slug, e]))

/**
 * A bounce is only worth retrying at a DIFFERENT address. Retrying the same one
 * is a guaranteed second bounce, and repeated hard bounces to a domain spend
 * sender reputation that the delivered 296 depend on. Checked 2026-09-02: all
 * 14 bounced slugs still carry the address that bounced, so this returns false
 * for every one of them today and nothing is resent until a new address is
 * found. That is the intended behaviour, not a bug to work around.
 */
function retryable(row) {
  const prev = seen.get(row.slug)
  if (!prev) return true
  if (prev.deliveryState !== 'bounced') return false
  return Boolean(row.email) && row.email !== prev.to
}

const SAMPLE = {
  id: 'c861c4',
  subject: 'যথাসময়ে সরকারি সেবা না পাওয়া ও ট্রেড লাইসেন্সের নির্ধারিত ফি-এর বাইরে অতিরিক্ত অর্থ আদায়',
  officeBn: 'শ্রীরামপুর ইউনিয়ন পরিষদ',
  officialFee: '৳ ৫০৬', amountPaid: '৳ ৮০০',
  reportUrl: 'https://somossha.me/r/c861c4',
}


/**
 * Does this address plausibly belong to this upazila?
 *
 * Almost every one is uno<upazila>@mopa.gov.bd, so a local part sharing no root
 * with the upazila's name is the shape a mis-scrape would take: the right office
 * name against a different office's address. It BLOCKS rather than warns,
 * because a warning inside a 488-row run is a line nobody reads.
 *
 * IT COMPARES CONSONANT SKELETONS, not the letters. A prefix comparison blocked
 * 47 addresses that were all correct, because the officers who registered them
 * transliterated their own upazila differently from the site registry:
 * unobondor for Bandar, unodacope for Dakop, unoserajdikhan for Sirajdikhan,
 * unovandaria for Bhandaria, unorawzan for Raozan. Every one of those pairs is
 * the same word. Bengali romanisation varies almost entirely in the vowels and
 * in a handful of consonant pairs (sh/s, z/j, c/k, v/b, w dropped, the aspirated
 * digraphs), so folding those away and dropping the vowels leaves a skeleton
 * that is stable across spellings while still telling two different upazilas
 * apart.
 */
const skeleton = s => s
  .toLowerCase().replace(/[^a-z]/g, '')
  .replace(/chh|ch/g, 'c').replace(/sh/g, 's').replace(/ph/g, 'f')
  .replace(/kh/g, 'k').replace(/gh/g, 'g').replace(/bh/g, 'b')
  .replace(/dh/g, 'd').replace(/th/g, 't').replace(/jh|zh/g, 'j')
  .replace(/z/g, 'j').replace(/c/g, 'k').replace(/v/g, 'b').replace(/q/g, 'k')
  .replace(/[wy]/g, '')
  .replace(/[aeiou]/g, '')
  .replace(/(.)\1+/g, '$1')

function within1(a, b) {
  if (a === b) return true
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0, j = 0, edits = 0
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue }
    if (++edits > 1) return false
    if (a.length > b.length) i++
    else if (a.length < b.length) j++
    else { i++; j++ }
  }
  return edits + (a.length - i) + (b.length - j) <= 1
}

/**
 * A district written as its consonant initials, which no skeleton can derive.
 *
 * Netrokona Sadar registered unontksadar@. Dropping the vowels from Netrokona
 * gives ntrkn, and ntk is an abbreviation of it, not a spelling of it: the two
 * skeletons are two edits and two characters apart, so within1 rejects them
 * and is right to. Widening that tolerance to reach this one address would
 * also start admitting genuinely different upazilas, which is the mis-scrape
 * this guard exists to block. An abbreviation is therefore listed, not
 * inferred.
 *
 * Keyed on districtId. Add a row when an office turns out to have shortened
 * its own district name and the guard blocks an address you have verified.
 */
const DISTRICT_ABBR = { netrokona: 'ntk' }

/**
 * The names an address for this office might reasonably be built from.
 *
 * Two patterns the skeleton alone cannot see. A Sadar upazila's address is
 * usually the DISTRICT plus "sadar", often reversed or abbreviated:
 * unosadarlakshmipur@, unosadarchapai@, unontksadar@ for Netrokona Sadar, the
 * last of which is reached through DISTRICT_ABBR above. And compass points get
 * written in either language, so Dakshin Surma's office registered
 * unosouthshurma@.
 */
function nameForms(row) {
  const dir = s => s
    .replace(/dakshin|dakkhin/g, 'south').replace(/uttar/g, 'north')
    .replace(/purba|purbo/g, 'east').replace(/paschim|pashchim/g, 'west')
  const out = [row.upazilaEn, dir(row.upazilaEn.toLowerCase())]
  if (/sadar$/i.test(row.upazilaEn)) {
    for (const d of [row.districtEn, DISTRICT_ABBR[row.districtId]].filter(Boolean)) {
      out.push(d, `${d}sadar`, `sadar${d}`)
    }
  }
  return out.map(skeleton).filter(Boolean)
}

function addressLooksRight(row) {
  const [localRaw, domain] = row.email.split('@')
  // A local part carrying a domain fragment is a portal typo, not an address:
  // Kashiani publishes unokasiani.mopa.gov.bd@gmail.com, which is two addresses
  // collapsed into one and delivers to neither office.
  if (/gov\.bd|\.com|\.net/.test(localRaw)) return false
  if (!domain) return false
  const local = skeleton(localRaw.replace(/^(uno|office)+/, '').replace(/\d+$/, ''))
  if (!local) return false
  return nameForms(row).some(name =>
    local.includes(name) || name.includes(local) || within1(local, name))
}

const problems = []
const ready = []

for (const row of rows) {
  if (!retryable(row)) continue
  if (!row.email) continue
  if (arg('only') && row.slug !== arg('only')) continue

  let body
  try {
    body = letterFor({ upazilaBn: row.upazilaBn, districtBn: row.districtBn })
  } catch (e) {
    problems.push([row.slug, e instanceof LetterError ? e.message : String(e)])
    continue
  }
  if (!addressLooksRight(row)) {
    problems.push([row.slug, `address does not match upazila: ${row.email}`])
    continue
  }
  const built = unoInvite({
    letterText: body, upazilaBn: row.upazilaBn, upazilaEn: row.upazilaEn,
    placeUrl: `https://somossha.me/transparency?level=upazila&in=${row.districtId}`,
    sample: SAMPLE,
  })
  // Last gate, on the finished artefact rather than its inputs: the subject a
  // recipient sees must name their own upazila.
  if (!built.subject.includes(row.upazilaBn)) {
    problems.push([row.slug, 'subject does not name the upazila'])
    continue
  }
  ready.push({ row, built })
}

console.log(`ready ${ready.length} | already in tracker ${seen.size} | blocked ${problems.length}`)
if (problems.length) {
  console.log('\nBLOCKED, not sent:')
  for (const [s, m] of problems.slice(0, 40)) console.log(`   ${s}: ${m}`)
  if (problems.length > 40) console.log(`   ... and ${problems.length - 40} more`)
}

if (DRY) {
  console.log('\n--dry, nothing sent. Sample of what would go out:')
  for (const { row, built } of ready.slice(0, 3)) {
    console.log(`   ${row.email.padEnd(34)} ${built.subject.slice(0, 60)}`)
  }
  process.exit(0)
}

const limit = Number(arg('limit', ready.length))
// In the repo, not /tmp. The letter has to be byte-identical to the one the
// offices already contacted received, and a path under /tmp empties on reboot:
// the run then dies here before sending, which reads as a quota problem.
const attachment = readFileSync('outreach/letter-c861c4.pdf').toString('base64')
let ok = 0, failed = 0

for (const { row, built } of ready.slice(0, limit)) {
  try {
    const res = await send({
      identity: 'office', kind: 'campaign', to: row.email,
      subject: built.subject, text: built.text, html: built.html,
      attachments: [{ filename: 'somossha-c861c4.pdf', content: attachment }],
    })
    // THE SDK DOES NOT THROW ON A REJECTED SEND. It resolves with
    // { data: null, error: {...} }, so the catch below never ran and 105
    // offices were written into the tracker as contacted after the daily quota
    // was exhausted. Because the tracker is what makes this script idempotent,
    // those offices would have been skipped forever on every later run: a
    // silent failure that looks exactly like success and is only visible as a
    // null messageId. An id is now the proof of sending, and its absence is a
    // failure like any other.
    const id = res?.data?.id
    if (!id) {
      const why = res?.error?.message ?? res?.error?.name ?? 'no message id returned'
      throw new Error(why)
    }
    log.push({ slug: row.slug, to: row.email, messageId: id,
               provider: res.data.provider ?? 'resend',
               sentAt: new Date().toISOString(), deliveryState: 'sent', repliedAt: null })
    ok++
  } catch (e) {
    failed++
    const why = String(e?.message ?? e).slice(0, 140)
    console.log(`   FAILED ${row.slug}: ${why}`)
    // A quota rejection will reject every remaining message too. Continuing
    // would print 300 identical failures and waste the rest of the run.
    if (/quota|rate.?limit|too many|sending limit/i.test(why)) {
      console.log('   quota reached, stopping. Re-run when it resets; sent offices are skipped.')
      break
    }
  }
  // Written every time, not at the end. A crash mid-run must not lose the
  // record of what already went out, or the next run sends those again.
  writeFileSync(LOG, JSON.stringify(log, null, 1))
  // Resend allows 2/sec; this also keeps a cold domain from looking like a burst.
  await new Promise(r => setTimeout(r, 700))
  if ((ok + failed) % 25 === 0) console.log(`   ${ok + failed}/${Math.min(limit, ready.length)} sent`)
}
console.log(`\ndone. sent ${ok}, failed ${failed}, logged in ${LOG}`)
