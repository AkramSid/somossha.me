/**
 * The office search benchmark. No model, no network, no API key.
 *
 * "Audit the office registry" is not a goal, it is a mood, and asking a model to
 * do it gets you five opinions you cannot check. The goal underneath it is
 * measurable and always was:
 *
 *   A citizen types what they call the office. Does /report find it?
 *
 * searchOffices() is deterministic, so that question has a number. This file is
 * the ground truth: queries real people would type, and the office each one
 * means. Everything else in the AI tooling is judged against it.
 *
 * Adding a case is the highest-value contribution here. A failing case is a
 * complaint that would have been filed against the wrong desk.
 *
 * Run:  npm run eval:search
 */
import { OFFICES, searchOffices } from '../lib/registry/offices.ts'

/** Pass means the intended office is in the top THIS many results. */
const TOP_N = 3
/** Below this, the search is worse than it was when the bar was set. */
const TARGET = 0.85

/** [query, intended office id, why this query is realistic] */
export const GOLDEN = [
  // Acronyms, the way people actually say them.
  ['দুদক', 'acc', 'nobody says দুর্নীতি দমন কমিশন out loud'],
  ['ACC', 'acc', 'English acronym'],
  ['anti corruption', 'acc', 'typed in English'],
  ['দুর্নীতি দমন কমিশন', 'acc', 'the full formal name'],
  ['ইসি', 'ec', 'Bangla acronym'],
  ['নির্বাচন কমিশন', 'ec', 'full name'],
  ['র‍্যাব', 'rab', 'Bangla, with the ra-phala'],
  ['RAB', 'rab', 'English acronym'],
  ['এনবিআর', 'nbr', 'Bangla acronym'],
  ['ভ্যাট', 'nbr', 'people name the tax, not the board'],
  ['কর অফিস', 'nbr', 'the tax office'],
  ['বিএসইসি', 'bsec', 'Bangla acronym'],
  ['শেয়ারবাজার', 'bsec', 'people name the market, not the regulator'],
  ['পিএসসি', 'psc', 'Bangla acronym'],
  ['BCS', 'psc', 'the exam, not the commission'],
  ['সিএজি', 'cag', 'Bangla acronym'],

  // Counters: what the citizen physically stands at.
  ['থানা', 'police', 'the thana IS the police to most people'],
  ['ওসি', 'police', 'they name the officer in charge'],
  ['police station', 'police', 'English'],
  ['এসপি', 'sp_office', 'Bangla acronym'],
  ['পুলিশ সুপার', 'sp_office', 'full title'],
  ['পাসপোর্ট', 'passport', 'the document, not the office'],
  ['passport office', 'passport', 'English'],
  ['বিআরটিএ', 'brta_office', 'Bangla acronym'],
  ['BRTA', 'brta_office', 'English acronym'],
  ['ড্রাইভিং লাইসেন্স', 'brta_office', 'the thing they came for'],
  ['নামজারি', 'land_office', 'the service, not the office'],
  ['তহশিল অফিস', 'land_office', 'the old name everyone still uses'],
  ['খতিয়ান', 'land_office', 'the document'],
  ['এসিল্যান্ড', 'ac_land', 'said as one word'],
  ['ইউএনও', 'uno', 'Bangla acronym'],
  ['ডিসি অফিস', 'dc', 'Bangla acronym plus office'],
  ['জেলা প্রশাসক', 'dc', 'full title'],
  ['এনআইডি', 'election_office', 'the card, not the office'],
  ['ভোটার আইডি', 'election_office', 'what people call the NID'],
  ['বয়স্ক ভাতা', 'social_office', 'the allowance, not the department'],
  ['বিদ্যুৎ অফিস', 'electricity', 'the utility counter'],
  ['পল্লী বিদ্যুৎ', 'electricity', 'the rural board by name'],
  ['কৃষি অফিস', 'agri_office', 'the counter'],
  ['সার', 'agri_office', 'the fertiliser they were refused'],

  // Elected and judicial.
  ['ইউপি চেয়ারম্যান', 'up_chairman', 'union parishad chairman'],
  ['মেম্বার', 'up_member', 'what a UP member is called'],
  ['হাইকোর্ট', 'highcourt', 'Bangla'],
  ['তথ্য অধিকার', 'ic', 'the right, not the commission'],
  ['RTI', 'ic', 'the English acronym'],
  ['মানবাধিকার', 'nhrc', 'human rights'],
  ['বাংলাদেশ ব্যাংক', 'bb', 'the central bank by name'],
  ['কেন্দ্রীয় ব্যাংক', 'bb', 'generic central bank'],

  // Romanised Bangla. Phones default to a Latin keyboard and plenty of people
  // never switch, so this is not an edge case.
  ['dudok', 'acc', 'romanised দুদক'],
  ['thana', 'police', 'romanised থানা'],
  ['namjari', 'land_office', 'romanised নামজারি'],
]

/** Rank of `want` in the results for `q`, or -1. */
export function rankOf(q, want, search = searchOffices) {
  const hits = search(q, 10)
  return hits.findIndex(o => o.id === want)
}

export function evaluate(search = searchOffices, golden = GOLDEN) {
  const rows = golden.map(([q, want, why]) => {
    const at = rankOf(q, want, search)
    return { q, want, why, at, pass: at !== -1 && at < TOP_N }
  })
  return {
    rows,
    passed: rows.filter(r => r.pass).length,
    total: rows.length,
    rate: rows.filter(r => r.pass).length / rows.length,
  }
}

// Run directly, not when imported by the alias tooling.
if (import.meta.url === `file://${process.argv[1]}`) {
  const known = new Set(OFFICES.map(o => o.id))
  const bogus = GOLDEN.filter(([, want]) => !known.has(want))
  if (bogus.length) {
    console.error('Golden set references office ids that do not exist:')
    for (const [q, want] of bogus) console.error(`  ${q} -> ${want}`)
    process.exit(1)
  }

  const { rows, passed, total, rate } = evaluate()

  const fails = rows.filter(r => !r.pass)
  if (fails.length) {
    console.log(`\nFAILING (${fails.length})`)
    for (const f of fails) {
      const where = f.at === -1 ? 'not in top 10' : `rank ${f.at + 1}`
      console.log(`  ${f.q.padEnd(22)} want ${f.want.padEnd(18)} ${where}`)
      console.log(`    ${f.why}`)
    }
  }

  const near = rows.filter(r => r.pass && r.at > 0)
  if (near.length) {
    console.log(`\nPASSING BUT NOT FIRST (${near.length})`)
    for (const n of near) console.log(`  ${n.q.padEnd(22)} ${n.want.padEnd(18)} rank ${n.at + 1}`)
  }

  console.log(`\ntop-${TOP_N}: ${passed}/${total} = ${(rate * 100).toFixed(1)}%   target ${(TARGET * 100).toFixed(0)}%`)
  process.exit(rate >= TARGET ? 0 : 1)
}
