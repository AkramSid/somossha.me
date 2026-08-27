import type { LossClass } from '../registry/categories'

/**
 * THREE LEDGERS, NEVER SUMMED.
 *
 * The tempting move is one big number: "৳X stolen from Bangladesh". Resist it.
 *
 * 1. A ৳২৯৪ overcharge at a land office is a RECEIPT. The citizen was there, paid
 *    it, and often still has the paper. Confidence is high and volume is huge.
 * 2. A ৳১২ কোটি road contract is an ESTIMATE. It comes from a tender document or
 *    a news report, and the share actually stolen is unknown.
 *
 * Add them and two things break at once. Arithmetically, a single tender report
 * outweighs forty thousand counter reports, so the citizen-level data, the part
 * nobody else has and the part that took real courage to submit, becomes noise
 * in its own ledger. Epistemically, an estimate laundered into a total makes the
 * whole total an estimate, and the first journalist who notices retires the
 * project. Keeping them apart costs one extra line on the homepage and buys the
 * right to be quoted.
 *
 * The homepage therefore reads three numbers, each labelled with what it is.
 */
export const LEDGERS = [
  {
    id: 'citizen',
    bn: 'নাগরিকের ক্ষতি',
    en: 'Citizen loss',
    note: 'সরাসরি নাগরিকের পকেট ও সময় থেকে। রসিদ বা প্রত্যক্ষ অভিজ্ঞতাভিত্তিক।',
    classes: ['citizen_money', 'citizen_time'] as LossClass[],
  },
  {
    id: 'public',
    bn: 'জনগণের অর্থ',
    en: 'Public funds',
    note: 'প্রকল্প, দরপত্র বা বরাদ্দের অঙ্ক। নথি বা প্রকাশিত সূত্রভিত্তিক অনুমান।',
    classes: ['public_money'] as LossClass[],
  },
  {
    id: 'people',
    bn: 'ক্ষতিগ্রস্ত মানুষ',
    en: 'People affected',
    note: 'যে ক্ষতির দাম নেই (ভোট, নিরাপত্তা, পরিবেশ), সেখানে মানুষই একক।',
    classes: ['people'] as LossClass[],
  },
] as const

export type LedgerId = (typeof LEDGERS)[number]['id']

export type Totals = {
  /**
   * People this ledger can actually account for: one per report, plus one per
   * corroboration. Distinct from peopleAffected, which estimates reach. This one
   * counts individuals who spoke.
   */
  victims: number
  /** ledger 1 */
  citizenTaka: number
  citizenDays: number
  /** ledger 2, carries its own confidence, never folded into citizenTaka */
  publicTaka: number
  publicReports: number
  /** ledger 3 */
  peopleAffected: number
  /** counts */
  reports: number
  refused: number
  withEvidence: number
  /** Total citizen time in HOURS, eight to a working day. citizenDays is left
   *  untouched beside it so no figure already published moves. */
  citizenHours: number
  /** Reports whose filer says they were mistreated while it happened. */
  abused: number
  /** Parts of citizenHours, never added to it. See migration 0018. */
  travelHours: number
  waitHours: number
  /**
   * Working days of leave citizens had to surrender. Kept OUT of citizenHours
   * on purpose: a day of leave is the same hours as the travelling and the
   * waiting, bought from an account that cannot be refilled. Adding it would
   * double every reporter who answered both questions honestly.
   */
  leaveDays: number
}

export const ZERO_TOTALS: Totals = {
  victims: 0,
  citizenTaka: 0, citizenDays: 0,
  publicTaka: 0, publicReports: 0,
  peopleAffected: 0,
  reports: 0, refused: 0, withEvidence: 0,
  citizenHours: 0, abused: 0,
  travelHours: 0, waitHours: 0, leaveDays: 0,
}

/** Row shape the ledger aggregates over, deliberately loose so both the DB view
 *  and in-memory test data satisfy it without a shared class. */
export type Countable = {
  taka_lost?: number | null
  days_counted?: number | null
  public_amount?: number | null
  people_affected?: number | null
  outcome?: string | null
  has_evidence?: boolean | null
  confirms?: number | null
  hours_counted?: number | null
  abuse?: string | null
  travel_hours?: number | null
  wait_hours?: number | null
  leave_days?: number | null
}

const n = (v: number | null | undefined): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0)

export function aggregate(rows: readonly Countable[]): Totals {
  const t = { ...ZERO_TOTALS }
  for (const r of rows) {
    t.reports += 1
    t.victims += 1 + n(r.confirms)
    t.citizenTaka += n(r.taka_lost)
    t.citizenDays += n(r.days_counted)
    const pub = n(r.public_amount)
    if (pub > 0) { t.publicTaka += pub; t.publicReports += 1 }
    t.peopleAffected += n(r.people_affected)
    if (r.outcome === 'refused') t.refused += 1
    if (r.has_evidence) t.withEvidence += 1
    t.citizenHours += n(r.hours_counted)
    // Null and 'none' are both "no". Only a value recording harm counts.
    if (r.abuse && r.abuse !== 'none') t.abused += 1
    t.travelHours += n(r.travel_hours)
    t.waitHours += n(r.wait_hours)
    t.leaveDays += n(r.leave_days)
  }
  return t
}
