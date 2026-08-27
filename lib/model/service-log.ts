import { z } from 'zod'
import { ABUSE_IDS, COST_IDS, RESULT_IDS } from './service'
import { DISTRICT_IDS, DIVISION_IDS } from '../registry/geography'
import { upazilaById } from '../registry/upazilas'
import { OFFICE_IDS } from '../registry/offices'

/**
 * A visit to a public office that carries no accusation.
 *
 * This is the denominator half of the ledger. `reports` records what went
 * wrong; this records that someone went, and how it turned out, including the
 * times it turned out fine. Without it every share on the site divides by a
 * complaint box, and a share over complainants is not a share of anything a
 * reader would assume it to be. See lib/model/service.ts.
 *
 * DELIBERATELY SMALL. No categories, no narrative, no evidence, no contact.
 * The entire point is that this form makes no claim about any person, so it can
 * be published without the review and flag machinery that `reports` needs. Every
 * field added here is a field that has to be defended later; `note` is already
 * the outer edge of what is safe, which is why it is capped at 280 characters
 * and why the copy tells the reporter not to name anyone.
 */
export const serviceLogSchema = z.object({
  division: z.enum(DIVISION_IDS),
  district: z.enum(DISTRICT_IDS),
  /** A registry id, checked against the district below. See report.ts. */
  upazila:  z.string().trim().max(60).optional(),
  officeId: z.enum(OFFICE_IDS),

  /** What they went for. Never a person. */
  service: z.string().trim().min(2).max(120).optional(),
  occurredOn: z.string().date(),

  serviceResult: z.enum(RESULT_IDS),
  serviceCost:   z.enum(COST_IDS),

  visits:      z.number().int().nonnegative().max(500).optional(),
  daysTaken:   z.number().int().nonnegative().max(3650).optional(),
  hoursTaken:  z.number().int().nonnegative().max(9999).optional(),
  /** Parts of hoursTaken, never additions to it. See migration 0018. */
  travelHours: z.number().int().nonnegative().max(9999).optional(),
  waitHours:   z.number().int().nonnegative().max(9999).optional(),
  leaveDays:   z.number().int().nonnegative().max(365).optional(),
  abuse:       z.enum(ABUSE_IDS).optional(),
  charterDays: z.number().int().nonnegative().max(3650).optional(),
  officialFee: z.number().int().nonnegative().max(100_000_000).optional(),
  amountPaid:  z.number().int().nonnegative().max(100_000_000).optional(),

  note: z.string().trim().min(2).max(280).optional(),
})
  // Same rule as a report: the upazila has to be in the district. A rate is only
  // comparable if both sides of it are counted over the same place.
  .refine(r => !r.upazila || upazilaById(r.upazila)?.district === r.district, {
    message: 'badUpazila',
    path: ['upazila'],
  })

export type ServiceLogInput = z.infer<typeof serviceLogSchema>
