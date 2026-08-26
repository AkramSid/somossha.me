import { z } from 'zod'
import { CATEGORIES, DIVISIONS, OFFICE_TYPES } from './taxonomy'

// Four post states. Only DOCUMENTED and above feed the public counters —
// an unreviewed submission is visible but must never move the headline number.
export const STATES = {
  UNVERIFIED:   { id: 'unverified',   bn: 'অযাচাইকৃত',   counts: false },
  DOCUMENTED:   { id: 'documented',   bn: 'নথিভুক্ত',    counts: true  },
  CORROBORATED: { id: 'corroborated', bn: 'সমর্থিত',     counts: true  },
  REPLIED:      { id: 'replied',      bn: 'জবাব এসেছে',  counts: true  },
} as const

export type PostState = (typeof STATES)[keyof typeof STATES]['id']
export const COUNTING_STATES: PostState[] = ['documented', 'corroborated', 'replied']

const taka = z.number().int().nonnegative().max(100_000_000).optional()

export const reportSchema = z.object({
  division:    z.enum(DIVISIONS),
  district:    z.string().trim().min(2).max(40),
  officeType:  z.enum(OFFICE_TYPES),
  // Role plus office only. Never a person's name — Cyber Security Ordinance 2025 s.25.
  officeName:  z.string().trim().min(2).max(120),
  role:        z.string().trim().max(60).optional(),
  service:     z.string().trim().min(2).max(120),
  categories:  z.array(z.enum(CATEGORIES.map(c => c.id) as [string, ...string[]])).min(1),

  // ---- currency 1: টাকা ----
  officialFee:  taka,  // the printed government fee, if there is one
  amountAsked:  taka,
  amountPaid:   taka,

  // ---- currency 2: দিন ----
  trips:        z.number().int().nonnegative().max(500).optional(),
  daysLost:     z.number().int().nonnegative().max(3650).optional(),

  outcome:     z.enum(['paid', 'refused', 'pending']),
  narrative:   z.string().trim().min(20).max(4000),
  occurredOn:  z.string().date(),
})
  // The load-bearing rule: every report carries at least one countable unit.
  // Without this the homepage counter degrades the moment scope broadens.
  .refine(r => takaLost(r) > 0 || daysLost(r) > 0, {
    message: 'অন্তত টাকার অঙ্ক বা দিনের সংখ্যা — একটি দিতে হবে।',
    path: ['amountPaid'],
  })

export type ReportInput = z.infer<typeof reportSchema>

/**
 * Taka taken from the citizen beyond what the state was entitled to.
 * Paying the printed fee is not a loss; paying above it is. Where no official
 * fee exists (a pure bribe), the whole amount counts.
 */
export function takaLost(r: { officialFee?: number; amountPaid?: number }): number {
  const paid = r.amountPaid ?? 0
  if (paid === 0) return 0
  return Math.max(0, paid - (r.officialFee ?? 0))
}

/**
 * Days taken out of the citizen's life. Explicit daysLost wins; otherwise each
 * trip to an office is counted as one day, which is the conservative reading —
 * a trip to a upazila office is rarely less.
 */
export function daysLost(r: { trips?: number; daysLost?: number }): number {
  if (r.daysLost != null && r.daysLost > 0) return r.daysLost
  return r.trips ?? 0
}
