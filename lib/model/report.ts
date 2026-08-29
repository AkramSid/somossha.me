import { z } from 'zod'
import { CATEGORY_IDS, lossesFor } from '../registry/categories'
import { ABUSE_IDS, COST_IDS, RESULT_IDS } from './service'
import { DISTRICT_IDS, DIVISION_IDS } from '../registry/geography'
import { OFFICE_IDS } from '../registry/offices'
import { upazilaById } from '../registry/upazilas'
import { BASIS_IDS, EVIDENCE_IDS, countedUnits, daysLost, needsServiceGrid, takaLost } from './report-fields'

/**
 * The submission schema. Everything a FORM needs to draw itself now lives in
 * ./report-fields, which has no zod import, because both form pages are client
 * components and this module's dependency was costing them 70 KB gzipped each.
 * Server callers are unaffected: the field definitions are re-exported below,
 * so an import of EVIDENCE_KINDS from here still resolves.
 */
export * from './report-fields'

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
