/**
 * The service outcome grid, and the rates derived from it.
 *
 * TWO ORTHOGONAL AXES, never one field.
 *
 * The old `outcome` column (paid / refused / pending / na) answers what
 * happened to the DEMAND. It cannot answer whether the citizen ended up with
 * the service, and conflating the two makes the most useful cell in the whole
 * dataset, "refused to pay and still got served", unrecordable. So:
 *
 *   RESULT  did you end up with the service?
 *   COST    what did it take to get it?
 *
 *                 | nothing | runaround | refused | money | other
 *   received      |  CLEAN  |           |    *    |       |
 *   pending       |         |           |         |       |
 *   denied        |         |           |         |       |
 *   abandoned     |         |           |         |       |
 *
 * CLEAN is the number this file exists to produce. The starred cell is the one
 * that tells a reader whether holding out is worth it.
 *
 * ---------------------------------------------------------------------------
 * DENOMINATORS. Read this before adding a percentage anywhere.
 * ---------------------------------------------------------------------------
 *
 * Every rate here divides by `attempts`, which is reports plus service logs,
 * and it is SELF-SELECTED. It is not a population rate and must never be
 * rendered as one. The two benchmarks this project will be held against both
 * pick their denominator deliberately:
 *
 *   SDG 16.5.1  among persons who had at least one CONTACT with a public
 *               official, not among the population.
 *   TIB (BD)    among households that SOUGHT A SERVICE in that sector.
 *               81.6% met corruption in at least one sector, 63.6% were forced
 *               to pay a bribe, per-sector rates published separately.
 *
 * Ours is narrower still: among people who both sought a service AND chose to
 * file. `rate()` therefore returns the numerator and the denominator together
 * and there is no function here that returns a bare percentage, because a bare
 * percentage is what ends up in a headline detached from its N.
 */

export const SERVICE_RESULTS = [
  { id: 'received',  bn: 'সেবা পেয়েছি',            en: 'I got the service',        got: true  },
  { id: 'pending',   bn: 'এখনো পাইনি, ঝুলে আছে',   en: 'Still waiting',            got: false },
  { id: 'denied',    bn: 'পাইনি, ফিরিয়ে দিয়েছে',   en: 'Refused outright',         got: false },
  { id: 'abandoned', bn: 'চেষ্টা ছেড়ে দিয়েছি',      en: 'I gave up trying',         got: false },
] as const

export const SERVICE_COSTS = [
  { id: 'nothing',   bn: 'নির্ধারিত ফি ছাড়া কিছুই দিতে হয়নি', en: 'Nothing beyond the printed fee', clean: true  },
  { id: 'runaround', bn: 'টাকা দিইনি, কিন্তু বারবার ঘুরতে হয়েছে', en: 'No money, but repeated trips', clean: false },
  { id: 'refused',   bn: 'দাবি করা হয়েছিল, আমি দিইনি',      en: 'It was demanded, I refused',     clean: false },
  { id: 'money',     bn: 'টাকা দিতে হয়েছে',                 en: 'I had to pay money',             clean: false },
  { id: 'other',     bn: 'টাকা নয়, অন্য কিছু দিতে হয়েছে',   en: 'Something other than money',     clean: false },
] as const

export type ServiceResult = (typeof SERVICE_RESULTS)[number]['id']
export type ServiceCost   = (typeof SERVICE_COSTS)[number]['id']

export const RESULT_IDS = SERVICE_RESULTS.map(r => r.id) as [string, ...string[]]
export const COST_IDS   = SERVICE_COSTS.map(c => c.id)   as [string, ...string[]]

export const resultById = (id: string) => SERVICE_RESULTS.find(r => r.id === id)
export const costById   = (id: string) => SERVICE_COSTS.find(c => c.id === id)

/**
 * What was done TO THE REPORTER while this happened.
 *
 * A category answers "what kind of wrongdoing was this". It cannot answer "was
 * this person mistreated while it happened", which is true of reports filed
 * under any category: a woman shouted out of a land office and a man threatened
 * at a thana are both recording an overcharge, and the abuse is invisible in the
 * taxonomy.
 *
 * Every value describes the reporter's own experience. None of them is a
 * statement about a named individual, which is what keeps this clear of the
 * Cyber Security Ordinance s.25 exposure that naming would create.
 */
export const ABUSE_KINDS = [
  { id: 'none',        bn: 'না, খারাপ ব্যবহার হয়নি', en: 'No, I was treated normally', harmed: false },
  { id: 'humiliation', bn: 'অপমান বা বাজে ব্যবহার',   en: 'Humiliated or spoken to badly', harmed: true },
  { id: 'threat',      bn: 'হুমকি দেওয়া হয়েছে',        en: 'I was threatened',            harmed: true },
  { id: 'physical',    bn: 'গায়ে হাত তোলা হয়েছে',      en: 'I was physically assaulted',  harmed: true },
  { id: 'detention',   bn: 'আটকে রাখা হয়েছে',          en: 'I was held against my will',  harmed: true },
] as const

export type AbuseKind = (typeof ABUSE_KINDS)[number]['id']
export const ABUSE_IDS = ABUSE_KINDS.map(a => a.id) as [string, ...string[]]
export const abuseById = (id: string) => ABUSE_KINDS.find(a => a.id === id)
/** True only for a value that records harm. Null and 'none' are both "no". */
export const wasAbused = (id: string | null | undefined): boolean =>
  !!id && (abuseById(id)?.harmed ?? false)

/** Hint text for the cost question. Kept beside the options so the two cannot drift. */
export const COST_HINTS: Record<ServiceCost, { bn: string; en: string }> = {
  nothing:   { bn: 'একবারে, নির্ধারিত ফি-তে', en: 'One visit, the printed fee' },
  runaround: { bn: 'ধরনা দিতে হয়েছে', en: 'You were sent back and forth' },
  refused:   { bn: 'ঘুষ চাওয়া হয়েছিল, দেননি', en: 'A bribe was asked, you did not pay' },
  money:     { bn: 'ঘুষ, অতিরিক্ত ফি বা রসিদহীন টাকা', en: 'Bribe, excess fee, or unreceipted cash' },
  other:     { bn: 'তদবির, উপহার, পরিচয় বা সম্পর্ক', en: 'A favour, a gift, or a connection' },
}

/**
 * What the counters read straight off `service_outcome_totals`.
 * Field for field the same as the SQL view, so a mismatch is a type error
 * rather than a silently zeroed tile.
 */
export type ServiceTotals = {
  attempts: number
  fromReports: number
  fromLogs: number

  received: number
  pending: number
  denied: number
  abandoned: number
  notReceived: number

  costNothing: number
  costRunaround: number
  costRefused: number
  costMoney: number
  costOther: number

  clean: number
  servedWithoutPaying: number
  refusedDemand: number
  refusedAndServed: number
}

export const ZERO_SERVICE: ServiceTotals = {
  attempts: 0, fromReports: 0, fromLogs: 0,
  received: 0, pending: 0, denied: 0, abandoned: 0, notReceived: 0,
  costNothing: 0, costRunaround: 0, costRefused: 0, costMoney: 0, costOther: 0,
  clean: 0, servedWithoutPaying: 0, refusedDemand: 0, refusedAndServed: 0,
}

/**
 * A rate that cannot be quoted without its denominator.
 *
 * There is deliberately no `percent(n, d): number` in this file. Returning a
 * bare number is how a share computed over filed reports ends up in a sentence
 * about the country. Every caller receives `of` and is expected to render it.
 */
export type Rate = { n: number; of: number; pct: number | null }

export function rate(n: number, of: number): Rate {
  // A rate over nothing is not zero, it is unknown. Returning 0 here would draw
  // an empty bar that reads as "measured, and it is none".
  if (of <= 0) return { n, of, pct: null }
  return { n, of, pct: (n / of) * 100 }
}

/**
 * Enough observations for a share to be worth printing. Below this the counts
 * are still shown, only the percentage is withheld.
 *
 * Twenty, not five. The number this gates is going to be screenshotted and
 * quoted without its denominator no matter how carefully the page labels it,
 * and "17%" off six observations is indefensible in a way that "1 of 6" is not.
 * A panel that shows plain counts for the first few weeks is the correct
 * behaviour, not a gap to be filled.
 */
export const MIN_FOR_RATE = 20

export const rateIsShowable = (r: Rate): boolean => r.pct !== null && r.of >= MIN_FOR_RATE

/** The headline rates, each carrying the N it was computed over. */
export function serviceRates(t: ServiceTotals) {
  return {
    /** Got the service, and it cost nothing beyond the printed fee. */
    clean: rate(t.clean, t.attempts),
    /** Did not end up with the service at all, for any reason. */
    notReceived: rate(t.notReceived, t.attempts),
    /** Still waiting or gave up, as opposed to a flat refusal. */
    stuck: rate(t.pending + t.abandoned, t.attempts),
    /** Had to hand over money or something else of value. */
    hadToGive: rate(t.costMoney + t.costOther, t.attempts),
    /** Got served without handing anything over. */
    servedWithoutPaying: rate(t.servedWithoutPaying, t.attempts),
    /**
     * Of the people who refused the demand, how many still got the service.
     * Denominator is refusers, NOT all attempts: the question is whether
     * refusing works, which is only answerable among people who refused.
     */
    refusingWorks: rate(t.refusedAndServed, t.refusedDemand),
  }
}

/**
 * One row of the 4x5 grid, for the matrix view.
 * Counts come from the ledger; this only shapes them.
 */
export type GridCell = { result: ServiceResult; cost: ServiceCost; n: number }

/** The Citizen's Charter gap for one office: promised against actual. */
export type CharterGap = {
  officeId: string
  daysN: number
  promisedDays: number | null
  actualDays: number | null
  worstDayGap: number | null
  feeN: number
  printedFee: number | null
  actualPaid: number | null
  worstFeeGap: number | null
}

/**
 * Days beyond what the charter promised. Null when either half is unmeasured,
 * never 0: an office nobody has measured is not an office that met its promise,
 * and collapsing the two would make the worst offices look compliant.
 */
export function dayGap(g: CharterGap): number | null {
  if (g.daysN <= 0 || g.promisedDays == null || g.actualDays == null) return null
  return g.actualDays - g.promisedDays
}

export function feeGap(g: CharterGap): number | null {
  if (g.feeN <= 0 || g.printedFee == null || g.actualPaid == null) return null
  return g.actualPaid - g.printedFee
}

/**
 * How many times over the promise the office actually took. Used for the
 * headline phrasing ("promised ৭ দিন, took ৪৫"), which reads better as a
 * multiple than as a difference once the gap is large.
 */
export function overrunFactor(g: CharterGap): number | null {
  if (g.daysN <= 0 || !g.promisedDays || g.actualDays == null) return null
  if (g.promisedDays <= 0) return null
  return g.actualDays / g.promisedDays
}
