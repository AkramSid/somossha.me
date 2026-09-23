import { z } from 'zod'
import { US_CATEGORY_IDS } from '../registry/us-categories'
import { US_OFFICE_IDS } from '../registry/us-offices'
import { STATE_IDS } from '../registry/us-geography'
import { COUNTY_IDS, countyById } from '../registry/us-counties'
import { RESULT_IDS, COST_IDS, ABUSE_IDS } from './service'
import { BASIS_IDS, EVIDENCE_IDS } from './report-fields'

/**
 * The US submission schema. Same shape as BD's `reportSchema`
 * (lib/model/report.ts) with the geography tier swapped: `state`/`county`
 * where BD has `division`/`district`, `city` where BD has `upazila`. Every
 * other field — the three ledgers, the service grid, hours, abuse, evidence,
 * contact email — is the identical concept, so `RESULT_IDS`/`COST_IDS`/
 * `ABUSE_IDS`/`BASIS_IDS`/`EVIDENCE_IDS` and the pure arithmetic in
 * `report-fields.ts` (`takaLost`, `daysLost`, `totalHours`, `countedUnits`,
 * `evidenceScore`, `basisConfidence`, `deriveOutcome`) are imported and reused
 * as-is rather than duplicated: none of them read a BD registry or a BD
 * string, they are just numbers and ids. Only the geography and category
 * enums are US-specific.
 *
 * `city` is free text, not a registry enum — see ARCHITECTURE.md "US
 * counties, the level below the state (0032)" for why: the source data has
 * one representative city per county, not an exhaustive municipality list.
 */
const dollars = z.number().int().nonnegative().max(100_000_000).optional()
const bigDollars = z.number().int().nonnegative().max(10_000_000_000_000).optional()

export const usReportSchema = z.object({
  // ---- where ----
  state:  z.enum(STATE_IDS),
  county: z.enum(COUNTY_IDS),
  city:   z.string().trim().max(60).optional(),

  // ---- who ----
  officeId: z.enum(US_OFFICE_IDS),
  officeDetail: z.string().trim().max(140).optional(),
  role: z.string().trim().max(60).optional(),

  // ---- what ----
  categories: z.array(z.enum(US_CATEGORY_IDS)).min(1).max(6),
  subject:   z.string().trim().min(4).max(140),
  narrative: z.string().trim().min(40).max(6000),
  occurredOn: z.string().date(),
  ongoing: z.boolean().default(false),

  // ---- ledger 1: the citizen ----
  officialFee: dollars,
  amountAsked: dollars,
  amountPaid:  dollars,
  trips:    z.number().int().nonnegative().max(500).optional(),
  daysLost: z.number().int().nonnegative().max(3650).optional(),

  // ---- ledger 2: public funds ----
  publicAmount: bigDollars,
  publicBasis:  z.enum(BASIS_IDS).optional(),
  projectRef: z.string().trim().max(160).optional(),

  // ---- ledger 3: people ----
  peopleAffected: z.number().int().nonnegative().max(200_000_000).optional(),

  // ---- service grid ----
  serviceResult: z.enum(RESULT_IDS).optional(),
  serviceCost:   z.enum(COST_IDS).optional(),
  charterDays: z.number().int().nonnegative().max(3650).optional(),
  hoursLost: z.number().int().nonnegative().max(9999).optional(),
  travelHours: z.number().int().nonnegative().max(9999).optional(),
  waitHours:   z.number().int().nonnegative().max(9999).optional(),
  leaveDays: z.number().int().nonnegative().max(365).optional(),
  abuse: z.enum(ABUSE_IDS).optional(),

  outcome: z.enum(['paid', 'refused', 'pending', 'na']).optional(),
  evidenceKinds: z.array(z.enum(EVIDENCE_IDS)).min(1).max(8),

  contactEmail: z.string().trim().email().max(160).optional().or(z.literal('').transform(() => undefined)),
})
  .refine(r => {
    const paid = r.amountPaid ?? 0
    const over = Math.max(0, paid - (r.officialFee ?? 0))
    const days = (r.daysLost ?? 0) > 0 ? r.daysLost! : (r.trips ?? 0)
    return over > 0 || days > 0 || (r.hoursLost ?? 0) > 0 || (r.leaveDays ?? 0) > 0
      || (r.publicAmount ?? 0) > 0 || (r.peopleAffected ?? 0) > 0
  }, { message: 'needUnit', path: ['amountPaid'] })
  .refine(r => !r.publicAmount || r.publicAmount <= 0 || !!r.publicBasis, {
    message: 'needBasis', path: ['publicBasis'],
  })
  // The county has to belong to the state, or the location is a claim about
  // two different places. Checked here rather than trusted from the form,
  // same reasoning as BD's upazila/district refine.
  .refine(r => countyById(r.county)?.state === r.state, {
    message: 'badCounty', path: ['county'],
  })

export type UsReportInput = z.infer<typeof usReportSchema>
