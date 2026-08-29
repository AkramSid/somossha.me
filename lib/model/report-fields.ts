/**
 * The report's field definitions and its pure arithmetic. NO ZOD.
 *
 * This exists as a separate module for one measured reason. `report.ts` builds
 * the submission schema and therefore imports zod, and both /report and /served
 * are `'use client'` pages: the form is a stepped, stateful thing and always
 * has been. So importing EVIDENCE_KINDS from that module pulled zod's entire
 * runtime into the browser, 70 KB gzipped on the two heaviest pages on the
 * site, to validate nothing. Validation happens in the server action, where the
 * schema belongs and where its weight costs a reader nothing.
 *
 * That was not a guess. It was found by opening the second largest chunk on
 * /bn/report and counting: 485 occurrences of "zod", none of the upazila
 * registry it had been blamed on.
 *
 * THE RULE: anything a form needs in order to draw itself goes here. Anything
 * that checks a submission stays in report.ts. If a client component ever has
 * to import from report.ts, that is the signal that something belongs in this
 * file instead, not that the import is fine.
 */
import { lossesFor } from '../registry/categories'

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
