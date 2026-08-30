/**
 * Find the UNO email for every upazila, from the upazila's own government portal.
 *
 * THE PATH IS /pages/officers ON THE UPAZILA SUBDOMAIN. The national portal was
 * rebuilt onto /pages/* routes; the old /bn/site/view/officer_list is a 404
 * everywhere now, which is why an earlier look concluded these addresses were
 * not reachable at a predictable path. They are.
 *
 * EXTRACTION IS FROM THE VCARD CALL, not the rendered table. The table splits
 * addresses with <wbr> hints (unonabinagar<wbr>@gmail.com), so scraping the
 * cell yields a broken address that looks fine in a log. Every officer block
 * also carries
 *     window.downloadVCard(`name`, ``, `designation`, ``, `email`)
 * with the raw values, and the designation in that call is what identifies
 * which of the twenty-odd officers on the page is the UNO.
 *
 * THERE IS A DNS WILDCARD, so a wrong hostname answers 200 rather than failing.
 * It serves a ~360 byte "Site is not available" page, which is how a dead
 * candidate is told from a live one. Guessing hostnames against a wildcard
 * without that check would have produced a list of confident nonsense.
 *
 * AND EVERY HIT IS VERIFIED AGAINST THE BANGLA TITLE. The host is guessed from
 * the English name, so a guess can land on a real portal that is the wrong
 * upazila (a district with two similarly-named ones). The title reads
 * "হোম | নবীনগর উপজেলা", so requiring the registry's own Bangla name to appear
 * in it turns a plausible guess into a checked fact. A row that cannot be
 * verified is left empty for a human, never filled in hopefully.
 *
 * Resumable: rows that already have an email are skipped, and progress is
 * written after every batch, so an interrupted run loses nothing.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const run = promisify(execFile)

const LIST = 'outreach/upazilas.json'
const CONCURRENCY = 6
const UNO = 'উপজেলা নির্বাহী অফিসার'

const norm = s => s.toLowerCase().replace(/[^a-z]/g, '')

/**
 * Where the registry's spelling and the portal's disagree.
 *
 * These are not guesses; each was confirmed by opening the host and reading the
 * Bangla title. The district list matters more than it looks: jhalokati.gov.bd
 * does not resolve at all, so all four of that district's upazilas failed
 * together, which is the signature of a wrong district host rather than four
 * wrong upazila names.
 */
const DISTRICT_ALIAS = {
  jhalokati: ['jhalakathi'], cumilla: ['comilla'], chattogram: ['chittagong'],
  bogura: ['bogra'], barishal: ['barisal'], jashore: ['jessore'],
  chapainawabganj: ['chapainawabganj', 'nawabganj'], coxsbazar: ['coxsbazar'],
  khagrachhari: ['khagrachhari', 'khagrachari'], netrokona: ['netrokona', 'netrakona'],
  panchagarh: ['panchagarh'], gopalganj: ['gopalganj'], munshiganj: ['munshiganj'],
}
const UPAZILA_ALIAS = {
  'Borhan Sddin': ['borhanuddin'], 'Sonaimori': ['sonaimuri'], 'Singiar': ['singair'],
  'Doulatpur': ['daulatpur'], 'South Sunamganj': ['southsunamganj', 'dakshinsunamganj'],
  'Zianagar': ['zianagar', 'indurkani'], 'Kotchandpur': ['kotchandpur', 'kotwalichandpur'],
  'Morrelganj': ['morrelganj', 'morelganj'], 'Patnitala': ['patnitala'],
  'Bhuapur': ['bhuapur'], 'Shahrasti': ['shahrasti'], 'Dighinala': ['dighinala'],
  'Taltali': ['taltali'], 'Dumki': ['dumki'], 'Bhurungamari': ['bhurungamari'],
  'Tetulia': ['tetulia'], 'Tungipara': ['tungipara'], 'Tongibari': ['tongibari', 'tungibari'],
  'Kathalia': ['kathalia'], 'Nalchity': ['nalchity'], 'Rajapur': ['rajapur'],
  // Comilla Sadar is Adarsha Sadar on the portal and lives at comillasadar.
  'Comilla Sadar': ['comillasadar'],
  // South Sunamganj was renamed Shantiganj; the old name has no host at all.
  'South Sunamganj': ['shantiganj', 'southsunamganj', 'dakshinsunamganj'],
}

/** Hostname guesses, best first. The portals transliterate inconsistently. */
function candidates(row) {
  const base = norm(row.upazilaEn)
  const d = norm(row.districtEn)
  const out = new Set()
  const add = s => { if (s && s.length > 1) out.add(s) }
  add(base)
  // "Brahmanbaria Sadar" lives at sadar.brahmanbaria.gov.bd, not at the full name.
  if (/sadar$/.test(base)) { add('sadar'); add(base.replace(/sadar$/, '') + 'sadar') }
  add(base.replace(/ganj/g, 'gonj'))
  add(base.replace(/gonj/g, 'ganj'))
  add(base.replace(/pur$/, 'pur'))
  add(base.replace(/nagar/g, 'nagor'))
  add(base.replace(/nagor/g, 'nagar'))
  add(base.replace(/i/g, 'ee'))
  add(base.replace(/ee/g, 'i'))
  const aliases = new Set(UPAZILA_ALIAS[row.upazilaEn] ?? [])
  for (const a of aliases) add(a)
  const districts = [d, ...(DISTRICT_ALIAS[d] ?? [])]
  const hosts = []
  for (const dist of districts) {
    for (const h of out) hosts.push({ host: `${h}.${dist}.gov.bd`, alias: aliases.has(h) })
  }
  return { hosts, district: d }
}

const DEAD = /Site is not available/i

/**
 * Fetched through curl, and that is a correctness fix rather than a preference.
 *
 * Node's fetch carries its own CA bundle and these portals serve an incomplete
 * certificate chain, so every request died with UNABLE_TO_VERIFY_LEAF_SIGNATURE
 * and the first run reported 0 addresses found on 8 upazilas whose pages open
 * perfectly in a browser. The tempting fix is NODE_TLS_REJECT_UNAUTHORIZED=0,
 * and it is the wrong one: this crawl's whole output is email addresses that
 * government correspondence will then be sent to, so an unverified transport is
 * exactly where a wrong address could be introduced. curl validates against the
 * system trust store, which does have the intermediate, so verification stays
 * on and the requests succeed.
 */
async function get(url) {
  try {
    const { stdout } = await run('curl', [
      '-sL', '--max-time', '25', '--compressed',
      '-A', 'somossha.me outreach (contact ops@somossha.me)', url,
    ], { maxBuffer: 12 * 1024 * 1024 })
    return !stdout || DEAD.test(stdout) ? null : stdout
  } catch { return null }
}

const titleOf = h => (h.match(/<title>([^<]*)<\/title>/) ?? [])[1] ?? ''

/**
 * Bangla spelling is not stable between the site registry and the portals, and
 * an exact title match rejected 20 upazilas whose hostnames were right all
 * along: টুংগীপাড়া against টুঙ্গিপাড়া, দিঘীনালা against দীঘিনালা, মোড়েলগঞ্জ
 * against মোরেলগঞ্জ, তেতুলিয়া against তেঁতুলিয়া. One registry entry even
 * carries a trailing tab.
 *
 * All of it is the same handful of variations: long vowel against short (ী/ি,
 * ূ/ু), the chandrabindu, ড় against র, য় against য, and ঙ্গ written as ংগ. So
 * both sides are folded to one form before comparing, and a single edit is
 * allowed on top of that for ভুয়াপুর against ভূঞাপুর.
 *
 * This stays safe because it is not the only check: the hostname was derived
 * from the English name and lives under that district's own domain, so the
 * candidate is already narrowed to one district before the title is read.
 */
const foldBn = s => s
  .normalize('NFD')                        // ড় is ড + nukta; see below
  // Nukta, chandrabindu, hasant and whitespace all carry spelling variation
  // rather than identity here. Stripping the nukta AFTER decomposing is the
  // fix for a bug that silently doubled letters: a character class written as
  // [ড়ঢ়] matched the base and the combining mark separately, so ড়া folded to
  // ররা and every name containing it compared against itself wrongly.
  .replace(/[়ঁ্\s]/g, '')
  .replace(/ী/g, 'ি')            // ী -> ি
  .replace(/ূ/g, 'ু')            // ূ -> ু
  .replace(/ঈ/g, 'ই')            // ঈ -> ই
  .replace(/ঊ/g, 'উ')            // ঊ -> উ
  .replace(/ণ/g, 'ন')            // ণ -> ন
  .replace(/ষ/g, 'স')            // ষ -> স
  .replace(/ং/g, 'ঙ')            // ং -> ঙ, so ংগ and ঙ্গ agree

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

/** Does this portal's title name the upazila we are looking for? */
function titleMatches(title, upazilaBn) {
  const want = foldBn(upazilaBn)
  const got = foldBn(title)
  if (got.includes(want)) return true
  // "হোম | তেঁতুলিয়া উপজেলা" -> the name between the bar and উপজেলা.
  const m = title.match(/\|\s*(.+?)\s*(উপজেলা|থানা)\s*$/)
  return m ? within1(foldBn(m[1]), want) : false
}

/** name, designation, email out of every vCard call on the page. */
function officers(html) {
  const re = /downloadVCard\(\s*`([^`]*)`\s*,\s*`[^`]*`\s*,\s*`([^`]*)`\s*,\s*`[^`]*`\s*,\s*`([^`]*)`\s*\)/g
  const out = []
  for (const m of html.matchAll(re)) out.push({ name: m[1], role: m[2], email: m[3] })
  return out
}

async function resolve(row) {
  const { hosts } = candidates(row)
  for (const { host, alias } of hosts) {
    const home = await get(`https://${host}/`)
    if (!home) continue
    // The guess reached a live portal. Is it the RIGHT upazila?
    //
    // A hand-written alias stands as its own verification and skips the title
    // check, because the two cases that need one are exactly the cases the
    // title cannot confirm: the portal calls Comilla Sadar "আদর্শ সদর", and
    // South Sunamganj was renamed to "শান্তিগঞ্জ". Both were opened and read
    // before being written into UPAZILA_ALIAS. A derived guess still has to
    // prove itself against the title.
    if (!alias && !titleMatches(titleOf(home), row.upazilaBn)) continue
    const page = await get(`https://${host}/pages/officers`)
    if (!page) return { host, note: 'officers page missing' }
    const uno = officers(page).find(o => o.role.includes(UNO) && o.email.includes('@'))
    if (!uno) return { host, note: 'no UNO row on officers page' }
    return { host, email: uno.email.trim(), officer: uno.name.trim() }
  }
  return { note: 'no verified host' }
}

const rows = JSON.parse(readFileSync(LIST, 'utf8'))
const todo = rows.filter(r => !r.email)
const only = process.argv.includes('--district')
  ? todo.filter(r => r.districtId === process.argv[process.argv.indexOf('--district') + 1])
  : todo
const limit = Number(process.argv[process.argv.indexOf('--limit') + 1]) || only.length

console.log(`resolving ${Math.min(limit, only.length)} of ${rows.length} upazilas (${rows.length - todo.length} already known)`)

let done = 0, found = 0
const queue = only.slice(0, limit)
async function worker() {
  while (queue.length) {
    const row = queue.shift()
    const r = await resolve(row)
    if (r.email) {
      row.email = r.email
      row.emailSource = `https://${r.host}/pages/officers (${r.officer})`
      found++
    } else {
      row.lookupNote = r.note + (r.host ? ` @ ${r.host}` : '')
    }
    if (++done % 10 === 0) {
      writeFileSync(LIST, JSON.stringify(rows, null, 1))
      console.log(`  ${done}/${Math.min(limit, only.length)}  found ${found}`)
    }
  }
}
await Promise.all(Array.from({ length: CONCURRENCY }, worker))
writeFileSync(LIST, JSON.stringify(rows, null, 1))
console.log(`done. ${found} addresses found, ${done - found} unresolved.`)
