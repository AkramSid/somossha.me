import { z } from 'zod'
import { CATEGORY_IDS, lossesFor } from '../registry/categories'
import { ABUSE_IDS, COST_IDS, RESULT_IDS } from './service'
import { DISTRICT_IDS, DIVISION_IDS } from '../registry/geography'
import { OFFICE_IDS } from '../registry/offices'
import { upazilaById } from '../registry/upazilas'

// Post states.
//
// The model is publish-then-verify: a submission goes live immediately and the
// crowd settles it. There is no reviewer, and a queue nobody staffs does not
// protect anyone, it just guarantees the counter reads zero forever.
//
// HIDDEN is the circuit breaker. Flags pull a report out of public view
// automatically at a low threshold for the legally dangerous reasons (a person
// named, a face shown), because nobody is on duty to catch those by hand.
// UNVERIFIED is now only used by a human deliberately holding something back.
export const STATES = {
  UNVERIFIED:   { id: 'unverified',   bn: 'স্থগিত',      en: 'Held',         counts: false },
  DOCUMENTED:   { id: 'documented',   bn: 'প্রকাশিত',    en: 'Published',    counts: true  },
  CORROBORATED: { id: 'corroborated', bn: 'সমর্থিত',     en: 'Corroborated', counts: true  },
  REPLIED:      { id: 'replied',      bn: 'জবাব এসেছে',  en: 'Office replied', counts: true  },
  HIDDEN:       { id: 'hidden',       bn: 'আপত্তির কারণে সরানো', en: 'Pulled by flags', counts: false },
} as const

export type PostState = (typeof STATES)[keyof typeof STATES]['id']
export const COUNTING_STATES: PostState[] = ['documented', 'corroborated', 'replied']

/** What the reporter holds. Drives the evidence score and the review queue's order. */
export const EVIDENCE_KINDS = [
  { id: 'receipt',   bn: 'রসিদ / মানি রিসিট', en: 'Receipt or money slip',      weight: 3 },
  { id: 'document',  bn: 'সরকারি কাগজ বা চিঠি', en: 'Official paper or letter',    weight: 3 },
  { id: 'tender',    bn: 'দরপত্র বা প্রকল্প নথি', en: 'Tender or project document',   weight: 3 },
  { id: 'photo',     bn: 'ছবি', en: 'Photograph',                    weight: 2 },
  { id: 'video',     bn: 'ভিডিও বা অডিও', en: 'Video or audio',          weight: 2 },
  { id: 'news',      bn: 'সংবাদ প্রতিবেদন', en: 'News report',        weight: 1 },
  { id: 'witness',   bn: 'প্রত্যক্ষদর্শী আছে', en: 'A witness is available',      weight: 1 },
  { id: 'none',      bn: 'কোনো প্রমাণ নেই', en: 'No evidence',         weight: 0 },
] as const
export const EVIDENCE_IDS = EVIDENCE_KINDS.map(e => e.id) as [string, ...string[]]

/**
 * Where a public-funds figure came from. Required whenever publicAmount is given.
 *
 * A number without a basis is a rumour. This field is what lets the public ledger
 * be published next to the citizen ledger without contaminating it, every large
 * figure on the site can be traced to how the reporter knew it.
 */
export const AMOUNT_BASIS = [
  { id: 'document', bn: 'সরকারি নথি হাতে আছে', en: 'I hold the official document',       confidence: 3 },
  { id: 'tender',   bn: 'প্রকাশিত দরপত্র মূল্য', en: 'Published tender value',      confidence: 3 },
  { id: 'news',     bn: 'সংবাদমাধ্যমে প্রকাশিত', en: 'Reported in the media',      confidence: 2 },
  { id: 'estimate', bn: 'নিজস্ব অনুমান', en: 'My own estimate',              confidence: 1 },
] as const
export const BASIS_IDS = AMOUNT_BASIS.map(b => b.id) as [string, ...string[]]

const taka   = z.number().int().nonnegative().max(100_000_000).optional()
const bigTaka= z.number().int().nonnegative().max(10_000_000_000_000).optional() // ১০ লক্ষ কোটি ceiling

export const reportSchema = z.object({
  // ---- where ----
  division: z.enum(DIVISION_IDS),
  district: z.enum(DISTRICT_IDS),
  // Upazila is a registry id now, checked against the district below. It was
  // free text for as long as there was no vetted list, which is what made
  // "Sarail", "sarail" and "সরাইল" three places in every aggregate. Rows filed
  // before the registry keep their text and still render; nothing NEW may add
  // to that pile. See lib/registry/upazilas.ts.
  upazila:  z.string().trim().max(60).optional(),

  // ---- who ----
  officeId: z.enum(OFFICE_IDS),
  /** The specific office, e.g. "সাভার সাব-রেজিস্ট্রি অফিস". Never a person. */
  officeDetail: z.string().trim().max(140).optional(),
  /** Role only, "সার্ভেয়ার", "ওসি". A name here is the operator's legal problem. */
  role: z.string().trim().max(60).optional(),

  // ---- what ----
  categories: z.array(z.enum(CATEGORY_IDS)).min(1).max(6),
  subject:   z.string().trim().min(4).max(140),
  narrative: z.string().trim().min(40).max(6000),
  occurredOn: z.string().date(),
  ongoing: z.boolean().default(false),

  // ---- ledger 1: the citizen ----
  officialFee: taka,
  amountAsked: taka,
  amountPaid:  taka,
  trips:    z.number().int().nonnegative().max(500).optional(),
  daysLost: z.number().int().nonnegative().max(3650).optional(),

  // ---- ledger 2: public funds ----
  publicAmount: bigTaka,
  publicBasis:  z.enum(BASIS_IDS).optional(),
  /** Tender ID, project name, scheme code, anything that makes it checkable. */
  projectRef: z.string().trim().max(160).optional(),

  // ---- ledger 3: people ----
  peopleAffected: z.number().int().nonnegative().max(200_000_000).optional(),

  // ---- the service grid: two orthogonal axes, see lib/model/service.ts ----
  //
  // Optional in the schema, required by refinement only for reports that are
  // actually about a citizen at a counter. "Did you get the service?" is
  // meaningless for a rigged tender or a captured polling station, and a
  // required field that half the taxonomy cannot answer would either block
  // those reports or fill the column with noise that then feeds a public rate.
  serviceResult: z.enum(RESULT_IDS).optional(),
  serviceCost:   z.enum(COST_IDS).optional(),
  /** Days the office's Citizen's Charter promises, as read by the reporter. */
  charterDays: z.number().int().nonnegative().max(3650).optional(),
  /** Hours on top of any whole days. See migration 0017 for why hours exist. */
  hoursLost: z.number().int().nonnegative().max(9999).optional(),
  /**
   * Where those hours went. PARTS of hoursLost, never additions to it: a
   * reporter who reads "hours lost" and then "hours travelling" enters the same
   * hours twice, and the ledger doubles without anyone noticing. The form adds
   * them up into hoursLost, and the database refuses a row where the parts
   * exceed the whole. See migration 0018.
   */
  travelHours: z.number().int().nonnegative().max(9999).optional(),
  waitHours:   z.number().int().nonnegative().max(9999).optional(),
  /**
   * Working days of leave this cost. NOT folded into the hours: a day of leave
   * is not eight more hours on top of the travelling and the waiting, it is the
   * same hours paid for out of a different account. Counted on its own, because
   * leave is a benefit an employed person cannot get back.
   */
  leaveDays: z.number().int().nonnegative().max(365).optional(),
  /** What was done to the reporter. Never a claim about a named person. */
  abuse: z.enum(ABUSE_IDS).optional(),

  // Derived from serviceCost when absent, see deriveOutcome(). Kept as a column
  // because public_totals.refused is built on it and because reports filed
  // before the grid existed still carry it.
  outcome: z.enum(['paid', 'refused', 'pending', 'na']).optional(),
  evidenceKinds: z.array(z.enum(EVIDENCE_IDS)).min(1).max(8),

  /** Optional. Used to mail a copy and to claim the report later, see contact.ts
   *  for why the plaintext never reaches the database. */
  contactEmail: z.string().trim().email().max(160).optional().or(z.literal('').transform(() => undefined)),
})
  // Refine messages are i18n KEYS, not sentences: the schema runs on the server
  // with no idea which language the reporter is reading, and a Bangla sentence
  // hard-coded here is what put an English page's errors in Bangla. Every key
  // resolves through lib/model/report-errors.ts.
  //
  // The load-bearing rule, generalised. Previously "টাকা or দিন"; a rigged
  // election has neither, so the rule is now "at least one unit in any ledger".
  .refine(r => countedUnits(r) > 0, {
    message: 'needUnit',
    path: ['amountPaid'],
  })
  // A large public figure with no stated source is exactly what the ledger must
  // not publish. Cheap to enforce here, impossible to retrofit later.
  .refine(r => !r.publicAmount || r.publicAmount <= 0 || !!r.publicBasis, {
    message: 'needBasis',
    path: ['publicBasis'],
  })
  // Only offer categories whose loss classes the reporter actually filled in, so
  // a report cannot claim "টেন্ডার কারচুপি" while carrying only a bus fare.
  .refine(r => {
    const allowed = lossesFor(r.categories)
    if (takaLost(r) > 0 || daysLost(r) > 0)
      return allowed.has('citizen_money') || allowed.has('citizen_time')
    return true
  }, {
    message: 'kindMismatch',
    path: ['categories'],
  })
  // A counter report without the two service answers cannot enter the rate, and
  // a rate that silently skips reports is worse than one that is smaller and
  // complete. Asked only where the question means something.
  .refine(r => !needsServiceGrid(r.categories) || !!r.serviceResult, {
    message: 'needResult',
    path: ['serviceResult'],
  })
  .refine(r => !needsServiceGrid(r.categories) || !!r.serviceCost, {
    message: 'needCost',
    path: ['serviceCost'],
  })
  // The upazila has to belong to the district, or the location is a claim about
  // two different places. Checked here rather than trusted from the form,
  // because the form is not the only way into this schema.
  .refine(r => !r.upazila || upazilaById(r.upazila)?.district === r.district, {
    message: 'badUpazila',
    path: ['upazila'],
  })

export type ReportInput = z.infer<typeof reportSchema>

/**
 * Whether this report is about a citizen at a counter, and so can answer
 * "did you get the service".
 *
 * Keyed off the loss classes the chosen categories already declare rather than
 * a second list of category ids, so adding a category stays the one-line change
 * that lib/registry/categories.ts promises.
 */
export function needsServiceGrid(categories: readonly string[]): boolean {
  const l = lossesFor(categories)
  return l.has('citizen_money') || l.has('citizen_time')
}

/**
 * The legacy `outcome` value implied by the service grid.
 *
 * One question was removed from the form when the grid replaced it: asking both
 * "did you pay the demand" and "what did it cost you" is asking the same thing
 * twice, and two hand-entered answers to one question drift apart. `refused`
 * has to survive the mapping intact because public_totals.refused counts it.
 *
 * `other` maps to 'na', not 'paid': something was handed over, but no money
 * was, and folding it into 'paid' would inflate a figure about cash.
 */
export function deriveOutcome(
  // Loose strings, not the ServiceResult/ServiceCost unions. RESULT_IDS and
  // COST_IDS are typed [string, ...string[]] so that z.enum accepts them, which
  // is the same shape CATEGORY_IDS has and the same reason: a const-tuple here
  // makes the schema's own inferred type circular. Zod has already checked the
  // value against the id list by the time this is called.
  result: string | undefined,
  cost: string | undefined,
): 'paid' | 'refused' | 'pending' | 'na' {
  if (result === 'pending') return 'pending'
  if (cost === 'money')   return 'paid'
  if (cost === 'refused') return 'refused'
  return 'na'
}

// Helpers take explicit structural types, never Pick<ReportInput, …>. Deriving a
// helper's parameter from the schema that calls the helper makes the schema's own
// type circular, which surfaces as TS7022/TS2456 several files away.

/** Taka taken from the citizen beyond what the state was entitled to. */
export function takaLost(r: { officialFee?: number; amountPaid?: number }): number {
  const paid = r.amountPaid ?? 0
  if (paid === 0) return 0
  return Math.max(0, paid - (r.officialFee ?? 0))
}

/** Days out of the citizen's life. A trip with no stated duration counts as one. */
export function daysLost(r: { trips?: number; daysLost?: number }): number {
  if (r.daysLost != null && r.daysLost > 0) return r.daysLost
  return r.trips ?? 0
}

/**
 * The single hours total, assembled from the parts the form asks for.
 *
 * The form never asks "how many hours did you lose" on its own. Nobody knows
 * that number; they know they left at six, sat until eleven, and got home at
 * two. Asked for the parts they answer accurately, and this is the only place
 * the parts become the whole, so the total in the ledger and the total the
 * database checks against can never disagree.
 */
export function totalHours(r: {
  travelHours?: number; waitHours?: number; otherHours?: number
}): number {
  return (r.travelHours ?? 0) + (r.waitHours ?? 0) + (r.otherHours ?? 0)
}

/** How many ledgers this report actually carries a figure for. */
export function countedUnits(r: {
  officialFee?: number; amountPaid?: number; trips?: number; daysLost?: number
  hoursLost?: number; leaveDays?: number; publicAmount?: number; peopleAffected?: number
}): number {
  let n = 0
  if (takaLost(r) > 0) n++
  if (daysLost(r) > 0) n++
  if ((r.hoursLost ?? 0) > 0) n++
  // A day of leave surrendered is a measured loss on its own. Someone turned
  // away at 3pm by an office open until 4 may have nothing else to report.
  if ((r.leaveDays ?? 0) > 0) n++
  if ((r.publicAmount ?? 0) > 0) n++
  if ((r.peopleAffected ?? 0) > 0) n++
  return n
}

/** 0–3. Strongest single artefact the reporter holds. */
export function evidenceScore(kinds: readonly string[]): number {
  return Math.max(0, ...kinds.map(k => EVIDENCE_KINDS.find(e => e.id === k)?.weight ?? 0))
}

export function basisConfidence(basis?: string): number {
  return AMOUNT_BASIS.find(b => b.id === basis)?.confidence ?? 0
}
