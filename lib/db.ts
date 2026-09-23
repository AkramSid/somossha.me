import { restGet, restOne, restReady } from './rest'

/**
 * How long an AGGREGATE read may be reused, in seconds.
 *
 * Every page that shows these already declares `revalidate = 60`, so a 60-second
 * read cache does not make any page staler than it says it is. What it buys is
 * that the front page stops making seven separate Supabase round trips per
 * visitor: uncached, eight sequential requests to production measured between
 * 0.47s and 7.6s, which is a page that fails under the traffic a launch brings.
 *
 * ONLY THE AGGREGATES TAKE IT, and the exclusions are the point:
 *
 *   fetchRecentReports   LiveFeed polls this from the browser
 *   fetchReport          ReportPeek opens one from the browser, and a reply
 *                        landing must show immediately
 *   fetchPlaceRows       TransparencyGrid re-reads on filter, and /transparency
 *                        declares revalidate = 0 because its citation names the
 *                        exact table the reader narrowed
 *   fetchSitemapReports  built once per deploy, nothing to gain
 *
 * A number here is a promise about how wrong a figure may be. Sixty seconds on
 * a district total is invisible. Sixty seconds on "did my complaint publish" is
 * a bug report.
 */
const CACHE_SECONDS = 60
const CACHED = { revalidate: CACHE_SECONDS } as const
import { ZERO_TOTALS, type Totals } from './model/ledger'
import { ZERO_SERVICE, type CharterGap, type ServiceTotals } from './model/service'

// The anonymous WRITE client is deliberately not here. It lives in
// lib/db-write.ts, imported only by 'use server' actions, because a static
// import of @supabase/supabase-js anywhere in this module's graph puts 63 KB
// gzipped into the bundle of every client component that imports a reader from
// this file, and several do. Reads go through lib/rest.ts, which is fetch.
//
// If you add a read here, add it to lib/rest.ts. Re-introducing a
// `db.from(...).select` in this file silently puts that 63 KB back.

const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : Number(v) || 0)

/** Fails closed: any error yields zeros and ok:false, never a partial figure. */
export async function fetchTotals(): Promise<{ totals: Totals; ok: boolean }> {
  if (!restReady) return { totals: ZERO_TOTALS, ok: false }
  const data = await restOne('public_totals', { select: '*' }, CACHED)
  if (!data) return { totals: ZERO_TOTALS, ok: false }
  return {
    ok: true,
    totals: {
      reports:        num(data.reports),
      victims:        num(data.victims),
      citizenTaka:    num(data.citizen_taka),
      citizenDays:    num(data.citizen_days),
      publicTaka:     num(data.public_taka),
      publicReports:  num(data.public_reports),
      peopleAffected: num(data.people_affected),
      refused:        num(data.refused),
      withEvidence:   num(data.with_evidence),
      citizenHours:   num(data.citizen_hours),
      abused:         num(data.abused),
      travelHours:    num(data.travel_hours),
      waitHours:      num(data.wait_hours),
      leaveDays:      num(data.leave_days),
    },
  }
}

/** The US analog of `Totals` (lib/model/ledger.ts): same shape, dollar-named
 *  fields, read from `public_totals_us` (migration 0031). Kept as its own type
 *  rather than reusing `Totals` because a field literally named `citizenTaka`
 *  holding a dollar figure would be wrong on sight. */
export type UsTotals = {
  reports: number
  victims: number
  citizenDollars: number
  citizenDays: number
  publicDollars: number
  publicReports: number
  peopleAffected: number
}

export const ZERO_US_TOTALS: UsTotals = {
  reports: 0, victims: 0, citizenDollars: 0, citizenDays: 0,
  publicDollars: 0, publicReports: 0, peopleAffected: 0,
}

/** Fails closed, same contract as `fetchTotals`. Zero US reports exist today
 *  (see ARCHITECTURE.md "The country-scoped read layer (0031)"), so this
 *  returns all-zero honestly rather than an error until the report form and
 *  real rows exist. */
export async function fetchTotalsUs(): Promise<{ totals: UsTotals; ok: boolean }> {
  if (!restReady) return { totals: ZERO_US_TOTALS, ok: false }
  const data = await restOne('public_totals_us', { select: '*' }, CACHED)
  if (!data) return { totals: ZERO_US_TOTALS, ok: false }
  return {
    ok: true,
    totals: {
      reports:        num(data.reports),
      victims:        num(data.victims),
      citizenDollars: num(data.citizen_dollars),
      citizenDays:    num(data.citizen_days),
      publicDollars:  num(data.public_dollars),
      publicReports:  num(data.public_reports),
      peopleAffected: num(data.people_affected),
    },
  }
}

/** The US analog of `CategoryRow`, read from `category_totals_us` (0031). */
export type UsCategoryRow = { category: string; reports: number; citizenDollars: number; publicDollars: number }

export async function fetchCategoryTotalsUs(): Promise<UsCategoryRow[]> {
  if (!restReady) return []
  const data = await restGet('category_totals_us', { select: '*', order: { column: 'reports', ascending: false } }, CACHED)
  return data.map(r => ({
    category: String(r.category), reports: num(r.reports),
    citizenDollars: num(r.citizen_dollars), publicDollars: num(r.public_dollars),
  }))
}

/** The US analog of `DistrictRow`: `state_id` takes `district_id`'s place, no
 *  division tier. Read from `state_totals_us` (0031). */
export type UsStateRow = {
  stateId: string
  reports: number; citizenDollars: number; citizenDays: number
  publicDollars: number; peopleAffected: number
}

export async function fetchStateTotalsUs(): Promise<UsStateRow[]> {
  if (!restReady) return []
  const data = await restGet('state_totals_us', { select: '*' }, CACHED)
  return data.map(r => ({
    stateId: String(r.state_id),
    reports: num(r.reports), citizenDollars: num(r.citizen_dollars),
    citizenDays: num(r.citizen_days),
    publicDollars: num(r.public_dollars),
    peopleAffected: num(r.people_affected),
  }))
}

/** The US analog of `OfficeRow`'s core fields, read from `office_totals_us`
 *  (0031). Narrower than `OfficeRow`: no `noticesSent`/`replied`/`replyDays`
 *  yet, because the right-of-reply pipeline (0019) is BD-only and has not
 *  been extended to the US surface. */
export type UsOfficeRow = {
  officeId: string; reports: number; citizenDollars: number; publicDollars: number
  resolved: number; withEvidence: number
}

export async function fetchOfficeTotalsUs(): Promise<UsOfficeRow[]> {
  if (!restReady) return []
  const data = await restGet('office_totals_us', { select: '*' }, CACHED)
  return data.map(r => ({
    officeId: String(r.office_id), reports: num(r.reports),
    citizenDollars: num(r.citizen_dollars), publicDollars: num(r.public_dollars),
    resolved: num(r.resolved), withEvidence: num(r.with_evidence),
  }))
}

export type DistrictRow = {
  districtId: string; divisionId: string
  reports: number; citizenTaka: number; citizenDays: number
  citizenHours: number; leaveDays: number
  publicTaka: number; peopleAffected: number
}

export async function fetchDistrictTotals(): Promise<DistrictRow[]> {
  if (!restReady) return []
  const data = await restGet('district_totals', { select: '*' }, CACHED)
  return data.map(r => ({
    districtId: String(r.district_id), divisionId: String(r.division_id),
    reports: num(r.reports), citizenTaka: num(r.citizen_taka),
    citizenDays: num(r.citizen_days),
    citizenHours: num(r.citizen_hours), leaveDays: num(r.leave_days),
    publicTaka: num(r.public_taka),
    peopleAffected: num(r.people_affected),
  }))
}

export type CategoryRow = { category: string; reports: number; citizenTaka: number; publicTaka: number }

export async function fetchCategoryTotals(): Promise<CategoryRow[]> {
  if (!restReady) return []
  const data = await restGet('category_totals', { select: '*', order: { column: 'reports', ascending: false } }, CACHED)
  return data.map(r => ({
    category: String(r.category), reports: num(r.reports),
    citizenTaka: num(r.citizen_taka), publicTaka: num(r.public_taka),
  }))
}

export type OfficeRow = {
  officeId: string; reports: number; citizenTaka: number; publicTaka: number
  resolved: number; replied: number; withEvidence: number
  /** Notices actually sent. `replied / noticesSent` is the reply rate;
   *  `replied / reports` was the old one and scored every office zero for not
   *  answering a letter that was never posted. */
  noticesSent: number
  /** Median days from notice to answer, null until somebody has answered. */
  replyDays: number | null
}

export async function fetchOfficeTotals(): Promise<OfficeRow[]> {
  if (!restReady) return []
  const data = await restGet('office_totals', { select: '*', order: { column: 'reports', ascending: false } }, CACHED)
  return data.map(r => ({
    officeId: String(r.office_id), reports: num(r.reports),
    citizenTaka: num(r.citizen_taka), publicTaka: num(r.public_taka),
    resolved: num(r.resolved), replied: num(r.replied), withEvidence: num(r.with_evidence),
    noticesSent: num(r.notices_sent),
    replyDays: r.reply_days === null || r.reply_days === undefined ? null : num(r.reply_days),
  }))
}

export type RankedRow = {
  id: string; subject: string; districtId: string; divisionId: string
  officeId: string; categories: string[]; occurredOn: string
  takaLost: number; daysCounted: number; publicAmount: number
  peopleAffected: number; hasEvidence: boolean
  confirms: number; disputes: number; rankScore: number; state: string
  /** Null on reports filed before the service grid existed, and on every report
   *  whose categories cannot answer "did you get the service". Never invented. */
  serviceResult: string | null
  serviceCost: string | null
  /** Total time in HOURS, eight to a working day. See migration 0017. */
  hoursCounted: number
  /** What was done to the reporter. Null on anything filed before 0017. */
  abuse: string | null
  /** Parts of hoursCounted, not additions to it. See migration 0018. */
  travelHours: number
  waitHours: number
  /** Working days of leave. Deliberately outside the hours total. */
  leaveDays: number
}

const RANKED_COLS =
  'id,subject,district_id,division_id,office_id,categories,occurred_on,' +
  'taka_lost,days_counted,public_amount,people_affected,has_evidence,' +
  'confirms,disputes,rank_score,state,service_result,service_cost,hours_counted,abuse,' +
  'travel_hours,wait_hours,leave_days'

// The row shape at the boundary. `lib/rest.ts` hands back parsed JSON, so the
// mappers below stay honestly typed instead of scattering `any` through them.
type Row = Record<string, unknown>

const toRanked = (r: Row): RankedRow => ({
  id: String(r.id), subject: String(r.subject),
  districtId: String(r.district_id), divisionId: String(r.division_id),
  officeId: String(r.office_id),
  categories: Array.isArray(r.categories) ? r.categories.map(String) : [],
  occurredOn: String(r.occurred_on),
  takaLost: num(r.taka_lost), daysCounted: num(r.days_counted),
  publicAmount: num(r.public_amount), peopleAffected: num(r.people_affected),
  hasEvidence: !!r.has_evidence, confirms: num(r.confirms), disputes: num(r.disputes),
  rankScore: num(r.rank_score), state: String(r.state),
  serviceResult: (r.service_result as string | null) ?? null,
  serviceCost: (r.service_cost as string | null) ?? null,
  hoursCounted: num(r.hours_counted),
  abuse: (r.abuse as string | null) ?? null,
  travelHours: num(r.travel_hours), waitHours: num(r.wait_hours),
  leaveDays: num(r.leave_days),
})

/** Top reports by the published ranking. Ordering happens in SQL so a large
 *  ledger does not have to be pulled into the request to sort it. */
export async function fetchTopReports(limit = 12): Promise<RankedRow[]> {
  if (!restReady) return []
  const data = await restGet('ranked_reports', {
    select: RANKED_COLS, order: { column: 'rank_score', ascending: false }, limit,
  })
  return data.map(toRanked)
}

/**
 * Every published report carrying one category, by the published ranking.
 *
 * `contains` is the array operator, and it is the whole point: `categories` is
 * a text[] and a report usually carries two or three, so an equality filter
 * would silently find only the single-kind rows. Reads `ranked_reports` for the
 * same reason every other read in this file does.
 */
export async function fetchReportsInCategory(category: string, limit = 60): Promise<FeedRow[]> {
  if (!restReady) return []
  const data = await restGet('ranked_reports', {
    select: `${RANKED_COLS},created_at`,
    contains: { column: 'categories', value: category },
    order: { column: 'rank_score', ascending: false }, limit,
  })
  return data.map(r => ({ ...toRanked(r), createdAt: String(r.created_at) }))
}

export type FullReport = RankedRow & {
  charterDays: number | null
  hoursLost: number | null
  narrative: string; upazila: string | null; officeDetail: string | null
  role: string | null; officialFee: number | null; amountAsked: number | null
  amountPaid: number | null; trips: number | null; daysLost: number | null
  publicBasis: string | null; projectRef: string | null; outcome: string
  evidenceKinds: string[]; ongoing: boolean; resolved: boolean
  reviewNote: string | null; createdAt: string
  /** The right of reply, as four public facts. `replyRequestedAt` alone means a
   *  notice went out and the office has not answered, which the page says in as
   *  many words rather than leaving as a silence the reader has to interpret. */
  replyRequestedAt: string | null
  replyDeadline: string | null
  repliedAt: string | null
  replyBody: string | null
  /** The post that signed, never a person. See migration 0019. */
  replyDesignation: string | null
}

const REPORT_COLS =
  'id,subject,narrative,district_id,division_id,upazila,office_id,office_detail,role,' +
  'categories,occurred_on,ongoing,official_fee,amount_asked,amount_paid,trips,days_lost,' +
  'public_amount,public_basis,project_ref,people_affected,outcome,evidence_kinds,' +
  'service_result,service_cost,charter_days,hours_lost,hours_counted,abuse,' +
  'travel_hours,wait_hours,leave_days,' +
  'taka_lost,days_counted,has_evidence,confirms,disputes,resolved,review_note,created_at,state,severity_base'

/** The five columns migration 0019 adds. Applied 2026-08-29; the fallback that
 *  let this deploy before the migration is gone with it. */
const REPLY_COLS = 'reply_requested_at,reply_deadline,replied_at,reply_body,reply_designation'

/** One reviewed report. Returns null for an unreviewed id, RLS makes those
 *  invisible, so an unpublished report cannot be probed for by guessing ids. */
export async function fetchReport(id: string): Promise<FullReport | null> {
  if (!restReady) return null
  const data = await restOne('reports', { select: `${REPORT_COLS},${REPLY_COLS}`, eq: { id } })
  if (!data) return null
  const d = data
  return {
    ...toRanked(d),
    rankScore: num(d.severity_base),
    narrative: String(d.narrative),
    upazila: (d.upazila as string | null) ?? null, officeDetail: (d.office_detail as string | null) ?? null,
    role: (d.role as string | null) ?? null,
    officialFee: (d.official_fee as number | null) ?? null, amountAsked: (d.amount_asked as number | null) ?? null,
    amountPaid: (d.amount_paid as number | null) ?? null, trips: (d.trips as number | null) ?? null, daysLost: (d.days_lost as number | null) ?? null,
    publicBasis: (d.public_basis as string | null) ?? null, projectRef: (d.project_ref as string | null) ?? null,
    outcome: String(d.outcome), ongoing: !!d.ongoing, resolved: !!d.resolved,
    evidenceKinds: Array.isArray(d.evidence_kinds) ? d.evidence_kinds.map(String) : [],
    reviewNote: (d.review_note as string | null) ?? null, createdAt: String(d.created_at),
    charterDays: (d.charter_days as number | null) ?? null,
    hoursLost: (d.hours_lost as number | null) ?? null,
    replyRequestedAt: (d.reply_requested_at as string | null) ?? null,
    replyDeadline: (d.reply_deadline as string | null) ?? null,
    repliedAt: (d.replied_at as string | null) ?? null,
    replyBody: (d.reply_body as string | null) ?? null,
    replyDesignation: (d.reply_designation as string | null) ?? null,
  }
}

export type SitemapRow = { id: string; updated: string }

/**
 * Ids and dates only, for the sitemap. Deliberately its own read rather than a
 * reuse of `fetchReportsForPicker`: a sitemap does not need a subject, a place
 * or a figure, and pulling 200 full rows to print 200 URLs is a page weight this
 * site charges its readers for on every crawl.
 */
export async function fetchSitemapReports(limit = 2000): Promise<SitemapRow[]> {
  if (!restReady) return []
  const data = await restGet('reports', {
    select: 'id,created_at', order: { column: 'created_at', ascending: false }, limit,
  })
  return data.map(r => ({ id: String(r.id), updated: String(r.created_at) }))
}

export type PatternRowDb = { officeId: string; districtId: string; divisionId: string; categories: string[] }

/** Minimal projection for pattern detection: no narrative, no figures. */
export async function fetchPatternRows(limit = 5000): Promise<PatternRowDb[]> {
  if (!restReady) return []
  const data = await restGet('ranked_reports', {
    select: 'office_id,district_id,division_id,categories', limit,
  }, CACHED)
  return data.map(r => ({
    officeId: String(r.office_id),
    districtId: String(r.district_id),
    divisionId: String(r.division_id),
    categories: Array.isArray(r.categories) ? r.categories.map(String) : [],
  }))
}

export type PickerReport = {
  id: string; subject: string
  officeId: string; divisionId: string; districtId: string; upazila: string | null
  categories: string[]; confirms: number
  takaLost: number; daysCounted: number; occurredOn: string
}

/**
 * Published reports, light enough to ship to the petition form.
 *
 * No narrative and no contact columns: this list is embedded in a page anyone
 * can view, so it carries only what the form needs to prefill.
 */
export async function fetchReportsForPicker(limit = 200): Promise<PickerReport[]> {
  if (!restReady) return []
  const data = await restGet('reports', {
    select: 'id,subject,office_id,division_id,district_id,upazila,categories,confirms,taka_lost,days_counted,occurred_on',
    order: { column: 'created_at', ascending: false }, limit,
  })
  return data.map(r => ({
    id: String(r.id), subject: String(r.subject),
    officeId: String(r.office_id), divisionId: String(r.division_id),
    districtId: String(r.district_id), upazila: (r.upazila as string | null) ?? null,
    categories: Array.isArray(r.categories) ? r.categories.map(String) : [],
    confirms: num(r.confirms), takaLost: num(r.taka_lost), daysCounted: num(r.days_counted),
    occurredOn: String(r.occurred_on),
  }))
}

export type FeedRow = RankedRow & { createdAt: string }

/**
 * The newest published reports, for the live feed on the front page.
 *
 * Read from `ranked_reports`, never from `reports` directly, and polled from
 * the browser rather than pushed over Realtime. Realtime's postgres_changes
 * would put whole `reports` rows on a socket anonymous clients hold open, and
 * that table carries `contact_sealed` and `contact_hash`. The view is the
 * access control here, exactly as it is everywhere else in this file, and it
 * cannot leak a column it does not select.
 */
export async function fetchRecentReports(limit = 8): Promise<FeedRow[]> {
  if (!restReady) return []
  const data = await restGet('ranked_reports', {
    select: `${RANKED_COLS},created_at`,
    order: { column: 'created_at', ascending: false }, limit,
  })
  return data.map(r => ({ ...toRanked(r), createdAt: String(r.created_at) }))
}

// ---------------------------------------------------------------------------
// Service outcomes: the grid, the rates, and the Citizen's Charter gap.
//
// These read `service_ledger` and its aggregates, which union `reports` with
// `service_logs`. The union is the denominator, and it is why a rate on this
// site can be published at all: reports alone are complainants, and a share
// computed over complainants is not a share of anything a reader would assume.
// See supabase/migrations/0014 and lib/model/service.ts.
// ---------------------------------------------------------------------------

/** Fails closed, same contract as fetchTotals: zeros and ok:false, never partial. */
export async function fetchServiceTotals(): Promise<{ totals: ServiceTotals; ok: boolean }> {
  if (!restReady) return { totals: ZERO_SERVICE, ok: false }
  const data = await restOne('service_outcome_totals', { select: '*' }, CACHED)
  if (!data) return { totals: ZERO_SERVICE, ok: false }
  return {
    ok: true,
    totals: {
      attempts:    num(data.attempts),
      fromReports: num(data.from_reports),
      fromLogs:    num(data.from_logs),
      received:    num(data.received),
      pending:     num(data.pending),
      denied:      num(data.denied),
      abandoned:   num(data.abandoned),
      notReceived: num(data.not_received),
      costNothing:   num(data.cost_nothing),
      costRunaround: num(data.cost_runaround),
      costRefused:   num(data.cost_refused),
      costMoney:     num(data.cost_money),
      costOther:     num(data.cost_other),
      clean:               num(data.clean),
      servedWithoutPaying: num(data.served_without_paying),
      refusedDemand:       num(data.refused_demand),
      refusedAndServed:    num(data.refused_and_served),
    },
  }
}

export type CauseRow = {
  category: string
  notReceived: number
  pending: number
  denied: number
  abandoned: number
  /**
   * Reports that did not end in service, across all causes. Carried on every
   * row on purpose: categories are multi-select, so these counts overlap and do
   * NOT sum to this total. A consumer holding the correct denominator cannot
   * accidentally render them as slices of a pie.
   */
  totalNotReceived: number
}

export async function fetchDenialByCause(): Promise<CauseRow[]> {
  if (!restReady) return []
  const data = await restGet('denial_by_cause', {
    select: '*', order: { column: 'not_received', ascending: false },
  }, CACHED)
  return data.map(r => ({
    category: String(r.category),
    notReceived: num(r.not_received),
    pending: num(r.pending),
    denied: num(r.denied),
    abandoned: num(r.abandoned),
    totalNotReceived: num(r.total_not_received),
  }))
}

const orNull = (v: unknown): number | null =>
  v === null || v === undefined ? null : (Number(v) || 0)

/** Promise against reality, per office. An absent office is UNMEASURED, not compliant. */
export async function fetchCharterGaps(): Promise<CharterGap[]> {
  if (!restReady) return []
  const data = await restGet('charter_gap', { select: '*' }, CACHED)
  return data.map(r => ({
    officeId: String(r.office_id),
    daysN: num(r.days_n),
    promisedDays: orNull(r.promised_days),
    actualDays: orNull(r.actual_days),
    worstDayGap: orNull(r.worst_day_gap),
    feeN: num(r.fee_n),
    printedFee: orNull(r.printed_fee),
    actualPaid: orNull(r.actual_paid),
    worstFeeGap: orNull(r.worst_fee_gap),
  }))
}

export type GridRow = {
  result: string
  cost: string
  n: number
  fromReports: number
  fromLogs: number
}

/**
 * The occupied cells of the service grid.
 *
 * Absent combinations are absent, not zero: a ledger with four kinds of visit in
 * it returns four rows, not twenty. The consumer fills the gaps, which keeps
 * this payload flat as the ledger grows.
 */
export async function fetchServiceGrid(): Promise<GridRow[]> {
  if (!restReady) return []
  const data = await restGet('service_grid', { select: '*' }, CACHED)
  return data.map(r => ({
    result: String(r.service_result),
    cost: String(r.service_cost),
    n: num(r.n),
    fromReports: num(r.from_reports),
    fromLogs: num(r.from_logs),
  }))
}

// ---------------------------------------------------------------------------
// Place-level transparency: one row per published report, aggregated in JS.
//
// WHY NOT A VIEW. Every other aggregate on this page is a Postgres view, and
// this one deliberately is not. The grid rolls the same rows up three ways
// (division, district, upazila) and the reader switches between them, so a view
// per level would be three views computing one thing, and the roll-up from
// upazila to district would still have to happen somewhere. It happens once,
// here, over a projection thin enough to ship: no narrative, no subject, no
// contact column, nine small fields.
//
// The row cap is the honest limit. Past it the grid would be computed over a
// sample and would say so; `fetchPlaceRows` returns what it read and the caller
// compares the length against the cap rather than assuming completeness.
// ---------------------------------------------------------------------------

export const PLACE_ROW_CAP = 5000

export type PlaceReportRow = {
  divisionId: string
  districtId: string
  upazila: string | null
  /** 'replied' is the state an office answering the report puts it in. */
  state: string
  resolved: boolean
  hasEvidence: boolean
  /** Overcharge above the printed fee, already computed by the database. */
  takaLost: number
  officialFee: number | null
  amountPaid: number | null
  /** Null until a right-of-reply notice was actually sent for this report. It is
   *  the only honest denominator for the reply rate: see lib/model/places.ts. */
  replyRequestedAt: string | null
  /** Null until the office answered. Not derived from `state`, which the flag
   *  circuit breaker owns and overwrites. */
  repliedAt: string | null
}

/**
 * Published reports, projected to what the place index needs.
 *
 * Read from `reports` and not from `ranked_reports`, because the ranked view
 * has no `upazila` column and the whole point of this grid is the level below
 * the district. The anon role's column grants are what keep that safe: it may
 * select these eleven and cannot select the sealed contact, whichever table it
 * asks. See supabase/migrations/0003, `grant select (...)`, extended by 0019.
 */
export async function fetchPlaceRows(limit = PLACE_ROW_CAP): Promise<PlaceReportRow[]> {
  if (!restReady) return []
  const data = await restGet('reports', {
    select: 'division_id,district_id,upazila,state,resolved,has_evidence,taka_lost,official_fee,amount_paid,reply_requested_at,replied_at',
    order: { column: 'created_at', ascending: false }, limit,
  })
  return data.map(r => ({
    divisionId: String(r.division_id),
    districtId: String(r.district_id),
    upazila: (r.upazila as string | null) ?? null,
    state: String(r.state),
    resolved: r.resolved === true,
    hasEvidence: r.has_evidence === true,
    takaLost: num(r.taka_lost),
    officialFee: r.official_fee === null || r.official_fee === undefined ? null : num(r.official_fee),
    amountPaid: r.amount_paid === null || r.amount_paid === undefined ? null : num(r.amount_paid),
    replyRequestedAt: (r.reply_requested_at as string | null) ?? null,
    repliedAt: (r.replied_at as string | null) ?? null,
  }))
}

/**
 * Reports rich enough to be ranked and filtered by place, in one read.
 *
 * WHY NOT `ranked_reports`. That view has no `upazila` column, so a place
 * filter below the district is impossible over it, and its `rank_score` is
 * `severity_base * decay` with corroboration missing (see `rankFromBase`).
 * Reading `reports` gives both the upazila and the raw `severity_base`, and
 * the same RLS policy governs the rows either way: only published states are
 * visible, whichever of the two is asked.
 *
 * THE WINDOW IS THE HONEST LIMIT. Ordering is finished in JavaScript because
 * the formula lives there, so this reads the newest `limit` reports and ranks
 * within them. A report older than the window cannot reach the front page
 * however well corroborated, which is a real ceiling and the reason the cap is
 * generous rather than twelve.
 */
export type RankableRow = RankedRow & { upazila: string | null; severityBase: number }

export async function fetchRankable(limit = 400): Promise<RankableRow[]> {
  if (!restReady) return []
  // RANKED_COLS carries `rank_score`, which the VIEW computes and the table
  // does not have. Asking `reports` for it is a 400, and restGet fails closed,
  // so the front page would have quietly shown nothing. Verified against the
  // live database rather than assumed: every other column here answers 200.
  const data = await restGet('reports', {
    select: `${RANKED_COLS.replace(',rank_score', '')},upazila,severity_base`,
    order: { column: 'created_at', ascending: false }, limit,
  }, CACHED)
  return data.map(r => ({
    ...toRanked(r),
    upazila: (r.upazila as string | null) ?? null,
    severityBase: num(r.severity_base),
  }))
}
