import { normalise } from '@/lib/search/text'

/**
 * Does this text look like it names a person?
 *
 * WHY THIS EXISTS. The content rule is "role plus office, never a person", and
 * until now it was enforced by a comment. Migration 0010 removed pre-publish
 * review on the correct grounds that a queue nobody staffs guarantees the
 * counter reads zero forever, but review was also the editorial-diligence
 * defence: under the Cyber Security Ordinance 2025 the liability for a
 * published name sits on the OPERATOR, not the reporter. So the first name that
 * arrived would have published itself. This is the gate that was missing.
 *
 * IT IS NOT A CLASSIFIER AND MUST NOT BECOME ONE. No model, no network, no
 * request-path AI: `scripts/key-guard.mjs` fails the build if an AI client
 * reaches lib/, and /privacy promises the free tier is for public documents
 * only. This is lists and adjacency, which is also why it can run inside the
 * submit action with no latency worth measuring.
 *
 * IT IS TUNED FOR PRECISION, NOT RECALL, AND THAT IS THE WHOLE DESIGN.
 * A false positive delays one honest report until a human looks. A false
 * negative publishes a name. That asymmetry argues for catching everything,
 * which is exactly the unstaffed queue 0010 deleted -- so the resolution is
 * that this is only the FIRST line. The `names_person` flag still trips the
 * circuit breaker at two, which is the second. A bare given name with no
 * honorific and no surname beside it will get through here on purpose; hold
 * everything that merely *might* be a name and the ledger stops publishing.
 *
 * Every rule therefore needs two pieces of evidence, never one word. A lone
 * lexicon hit is worthless in this corpus: সরকার is "government", ইসলাম is a
 * religion, রায় is a verdict, দাস is a servant, হক is an entitlement, আলম is
 * the world. Those words appear in honest complaints constantly.
 */

export type NameRule = 'honorific' | 'honorific-suffix' | 'declared' | 'lexicon-pair'

export type NameHit = {
  field: string
  rule: NameRule
  /** The matched span, so the alert can show the operator what tripped it. */
  text: string
}

const TOKEN = /[\p{L}\p{M}\p{N}]+/gu

type Tok = { raw: string; norm: string }

function toks(s: string): Tok[] {
  const out: Tok[] = []
  for (const m of s.normalize('NFC').matchAll(TOKEN)) {
    out.push({ raw: m[0], norm: normalise(m[0]) })
  }
  return out
}

/**
 * Titles that precede a name. Several (শেখ, সৈয়দ, Sheikh, Syed) are also
 * surnames; that does not matter, because either reading is a person.
 *
 * The single-letter forms are here because Bangla writers abbreviate with a
 * full stop that the tokeniser drops: "মো." and "ডা." arrive as মো and ডা.
 */
const HONORIFIC = new Set([
  'জনাব', 'জনাবা', 'মিঃ', 'মি', 'মিস্টার', 'মিসেস', 'মিস',
  'শ্রী', 'শ্রীমতি', 'শ্রীমতী', 'বেগম',
  'মোঃ', 'মো', 'মোহাম্মদ', 'মুহাম্মদ', 'মুহম্মদ', 'মোহাম্মাদ',
  'সৈয়দ', 'শেখ', 'আলহাজ্ব', 'আলহাজ', 'হাজী', 'হাজি',
  'ডাঃ', 'ডা', 'ডঃ', 'ডক্টর', 'অধ্যাপক', 'প্রফেসর',
  'এডভোকেট', 'অ্যাডভোকেট', 'ইঞ্জিনিয়ার',
  'mr', 'mrs', 'ms', 'md', 'mohammad', 'mohammed', 'muhammad',
  'dr', 'prof', 'professor', 'advocate', 'adv',
  'syed', 'sheikh', 'shaikh', 'alhaj', 'engr', 'janab',
])

/**
 * Titles that FOLLOW a name: "করিম সাহেব". These are the reason a name can
 * appear with no leading honorific at all, and in Bangladeshi office complaints
 * this is the commonest shape of all.
 */
const HONORIFIC_SUFFIX = new Set(['সাহেব', 'সাহেবের', 'সাহেবকে', 'সাব', 'ভাই', 'আপা', 'বাবু', 'শাহেব'])

/**
 * Words that mean the neighbouring token is a ROLE, not a person. This list is
 * what keeps "ইউএনও সাহেব" and "Dr. Sir" from reading as names, and it is the
 * single most load-bearing list in the file: every rule below consults it
 * before firing. Anything describing an office, a post, a place or a rank
 * belongs here, because all four are things this site is *supposed* to publish.
 */
const ROLE = new Set([
  'ইউএনও', 'উপজেলা', 'নির্বাহী', 'অফিসার', 'অফিসার', 'কর্মকর্তা', 'কর্মচারী',
  'সচিব', 'চেয়ারম্যান', 'মেম্বার', 'সদস্য', 'ওসি', 'এসআই', 'দারোগা', 'কনস্টেবল',
  'পুলিশ', 'থানা', 'ভূমি', 'তহশিলদার', 'নায়েব', 'রেজিস্ট্রার', 'রেজিস্ট্রি',
  'ডিসি', 'এডিসি', 'এসপি', 'ম্যাজিস্ট্রেট', 'ডাক্তার', 'নার্স', 'শিক্ষক',
  'প্রধান', 'অধ্যক্ষ', 'কেরানি', 'পিয়ন', 'দালাল', 'অফিস', 'দপ্তর', 'কার্যালয়',
  'মন্ত্রণালয়', 'সরকার', 'সরকারি', 'কমিশনার', 'পরিচালক', 'ব্যবস্থাপক', 'ম্যানেজার',
  'স্যার', 'ম্যাডাম', 'সহকারী', 'উপ', 'অতিরিক্ত', 'জেলা', 'বিভাগীয়', 'বিভাগ',
  'ইউনিয়ন', 'পরিষদ', 'পৌরসভা', 'সিটি', 'কর্পোরেশন', 'হাসপাতাল', 'স্কুল',
  'কলেজ', 'ব্যাংক', 'আদালত', 'কোর্ট', 'সেবা', 'শাখা', 'কক্ষ', 'কাউন্টার',
  'sir', 'madam', 'officer', 'office', 'uno', 'oc', 'dc', 'sp', 'chairman',
  'member', 'secretary', 'clerk', 'doctor', 'nurse', 'teacher', 'principal',
  'manager', 'director', 'commissioner', 'magistrate', 'registrar', 'police',
  'station', 'union', 'council', 'ministry', 'department', 'hospital', 'school',
  'college', 'bank', 'court', 'deputy', 'assistant', 'additional', 'district',
  'upazila', 'sub', 'branch', 'counter', 'service',
])

/**
 * Pronouns, determiners and copulas. Needed only by the `declared` rule, to
 * stop "তার নাম" reading তার as the name.
 */
const FUNCTION_WORD = new Set([
  'তার', 'তাহার', 'তাঁর', 'যার', 'যাহার', 'আমার', 'আমি', 'তিনি', 'উনি', 'সে',
  'এই', 'ওই', 'সেই', 'এক', 'একজন', 'লোকটির', 'লোকের', 'ব্যক্তির', 'ব্যক্তি',
  'হলো', 'হল', 'হইল', 'ছিল', 'না', 'কোনো', 'কোন', 'যে', 'ও', 'এবং', 'আর',
  'his', 'her', 'their', 'my', 'the', 'a', 'an', 'is', 'was', 'of', 'one',
  'person', 'someone', 'name', 'named', 'called',
])

/**
 * Common Bangladeshi given names, patronymics and surnames, both scripts.
 *
 * DELIBERATELY NOT EXHAUSTIVE, and it never can be. It exists for the
 * `lexicon-pair` rule only -- two of these adjacent, as in "আব্দুর রহমান" or
 * "Kamal Hossain" -- so a word that doubles as ordinary vocabulary is safe to
 * include: it needs a second name beside it to fire.
 *
 * কর (tax, and the imperative "do"), লাল (red) and রায় as a standalone are
 * left OUT even so, because they are common enough next to each other in
 * ordinary sentences to be worth the lost recall.
 */
const NAME_WORD = new Set([
  // patronymic prefixes and given names
  'আব্দুল', 'আব্দুর', 'আবদুল', 'আবদুর', 'আবুল', 'আবু', 'ফজলুল', 'নূরুল', 'শামসুল',
  'কামাল', 'জামাল', 'করিম', 'রহিম', 'রফিক', 'শফিক', 'সেলিম', 'সালাম',
  'হাসান', 'হুসাইন', 'হোসেন', 'হোসাইন', 'আলী', 'আলি', 'আহমেদ', 'আহমদ', 'আহম্মেদ',
  'রহমান', 'রেজা', 'মাসুদ', 'মামুন', 'মিলন', 'নাসির', 'নজরুল', 'জসিম',
  'জাহাঙ্গীর', 'আনোয়ার', 'আলমগীর', 'ফারুক', 'মুজিব', 'রশিদ', 'হারুন', 'বাবুল',
  'দেলোয়ার', 'মনির', 'মিজান', 'শাহাদাত', 'সোহেল', 'সাইফুল', 'শামীম', 'তানভীর',
  'ইমরান', 'আরিফ', 'আসিফ', 'নাঈম', 'সাব্বির', 'রাকিব', 'রাসেল', 'সজীব',
  'তুহিন', 'সুমন', 'স্বপন', 'রতন', 'রুবেল', 'মোস্তাফিজ', 'মোস্তফা', 'শহীদুল',
  'মতিউর', 'আশরাফ', 'ইকবাল', 'কবির', 'জামান',
  // women's names
  'ফাতেমা', 'আয়েশা', 'খাদিজা', 'রোকেয়া', 'সালমা', 'নাসরিন', 'পারভীন',
  'শাহনাজ', 'সুলতানা', 'খাতুন', 'আক্তার', 'আখতার', 'রুবিনা', 'শিরিন',
  'নাজমা', 'মমতাজ', 'রেহানা', 'তাসলিমা', 'জেসমিন', 'শেফালী', 'রীনা', 'মিনা',
  // surnames and family names
  'চৌধুরী', 'ভূঁইয়া', 'ভুইয়া', 'তালুকদার', 'মজুমদার', 'প্রামাণিক', 'প্রামানিক',
  'সরদার', 'হাওলাদার', 'মোল্লা', 'মণ্ডল', 'মন্ডল', 'বিশ্বাস', 'সিকদার',
  'শিকদার', 'খন্দকার', 'মৃধা', 'পাটোয়ারী', 'গাজী', 'ফকির', 'দেওয়ান',
  'মিয়া', 'মিঞা', 'উদ্দিন', 'উল্লাহ', 'ইসলাম', 'আলম', 'হক', 'দাস', 'ঘোষ',
  'সাহা', 'পাল', 'নাথ', 'দত্ত', 'ভট্টাচার্য', 'চক্রবর্তী', 'বণিক', 'বসু',
  'সেন', 'মিত্র', 'কুমার', 'চন্দ্র', 'প্রসাদ', 'খান', 'বড়ুয়া',
  // transliterations
  'abdul', 'abdur', 'abul', 'abu', 'fazlul', 'nurul', 'shamsul',
  'kamal', 'jamal', 'karim', 'rahim', 'rafiq', 'shafiq', 'selim', 'salam',
  'hasan', 'hossain', 'hussain', 'ali', 'ahmed', 'ahmad', 'rahman', 'reza',
  'masud', 'mamun', 'milon', 'nasir', 'nazrul', 'jasim', 'jahangir', 'anwar',
  'alamgir', 'faruk', 'farooq', 'mujib', 'rashid', 'harun', 'babul', 'delwar',
  'monir', 'mizan', 'shahadat', 'sohel', 'saiful', 'shamim', 'tanvir',
  'imran', 'arif', 'asif', 'naim', 'sabbir', 'rakib', 'rasel', 'sajib',
  'tuhin', 'sumon', 'rubel', 'mostafiz', 'mostofa', 'shahidul', 'motiur',
  'ashraf', 'iqbal', 'kabir', 'zaman',
  'fatema', 'ayesha', 'khadija', 'rokeya', 'salma', 'nasrin', 'parvin',
  'shahnaz', 'sultana', 'khatun', 'akter', 'akhter', 'rubina', 'shirin',
  'nazma', 'momtaz', 'rehana', 'taslima', 'jesmin',
  'chowdhury', 'bhuiyan', 'talukder', 'majumder', 'pramanik', 'sardar',
  'howlader', 'molla', 'mondal', 'biswas', 'sikder', 'khondker', 'mridha',
  'gazi', 'fakir', 'dewan', 'mia', 'miah', 'uddin', 'ullah', 'islam',
  'alam', 'haque', 'hoque', 'das', 'ghosh', 'saha', 'pal', 'nath', 'dutta',
  'bhattacharya', 'chakraborty', 'bonik', 'basu', 'sen', 'mitra', 'kumar',
  'chandra', 'prasad', 'khan', 'barua', 'sarkar', 'roy',
])

/** Triggers for "his name is X" / "X নামে". */
const DECLARES_NAME = new Set(['নাম', 'নামে', 'নামের', 'নামক', 'name', 'named', 'called'])

/**
 * Linking words that sit between the trigger and the name. Bangla puts them
 * next to each other ("নাম করিম") but English does not ("name IS Rubel"), and
 * without stepping over one the English construction is missed entirely --
 * which is exactly what the benchmark caught.
 */
const COPULA = new Set(['is', 'was', 'are', 'were', 'হলো', 'হল', 'হইল', 'ছিল'])

/** Could this token be the name itself? */
function candidate(t: Tok | undefined): boolean {
  if (!t) return false
  // One-letter tokens are initials or noise, and Bangla numerals fold to ASCII
  // in normalise(), so a digit run would survive the token regex.
  if (t.norm.length < 2) return false
  if (/^\d+$/.test(t.norm)) return false
  return !ROLE.has(t.norm) && !FUNCTION_WORD.has(t.norm) && !HONORIFIC.has(t.norm)
}

function scan(field: string, text: string | null | undefined, hits: NameHit[]): void {
  if (!text) return
  const t = toks(text)

  for (let i = 0; i < t.length; i++) {
    const cur = t[i]
    const prev = t[i - 1]
    const next = t[i + 1]

    // "জনাব করিম", "Md. Rahman". A title with anything name-shaped after it.
    if (HONORIFIC.has(cur.norm) && candidate(next)) {
      hits.push({ rule: 'honorific', field, text: `${cur.raw} ${next.raw}` })
      continue
    }

    // "করিম সাহেব". The commonest shape, and the one with no leading title.
    if (HONORIFIC_SUFFIX.has(cur.norm) && candidate(prev)) {
      hits.push({ rule: 'honorific-suffix', field, text: `${prev.raw} ${cur.raw}` })
      continue
    }

    // "তার নাম করিম" and "করিম নামে এক কর্মকর্তা" -- the name sits on either
    // side of the trigger depending on which construction was used, so both
    // neighbours are checked.
    if (DECLARES_NAME.has(cur.norm)) {
      const ahead = next && COPULA.has(next.norm) ? t[i + 2] : next
      const who = candidate(ahead) ? ahead : candidate(prev) ? prev : undefined
      if (who && !DECLARES_NAME.has(who.norm)) {
        hits.push({ rule: 'declared', field, text: `${cur.raw} ${who.raw}` })
        continue
      }
    }

    // "আব্দুর রহমান". Two known name-words adjacent. One is never enough.
    if (next && NAME_WORD.has(cur.norm) && NAME_WORD.has(next.norm)) {
      hits.push({ rule: 'lexicon-pair', field, text: `${cur.raw} ${next.raw}` })
    }
  }
}

/**
 * The public entry point. Returns every distinct span that tripped a rule,
 * capped, because the alert only needs enough for a human to judge the report.
 */
export function nameSuspects(fields: Record<string, string | null | undefined>): NameHit[] {
  const hits: NameHit[] = []
  for (const [field, text] of Object.entries(fields)) scan(field, text, hits)

  const seen = new Set<string>()
  return hits
    .filter(h => {
      const k = `${h.field}:${h.text}`
      if (seen.has(k)) return false
      seen.add(k)
      return true
    })
    .slice(0, 12)
}
