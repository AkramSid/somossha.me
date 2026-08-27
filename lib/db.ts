import { createClient } from '@supabase/supabase-js'
import { ZERO_TOTALS, type Totals } from './model/ledger'

const url  = process.env.NEXT_PUBLIC_SUPABASE_URL
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

/**
 * Anonymous client. RLS plus column-level grants let it insert an unreviewed
 * report and read reviewed ones, nothing else.
 *
 * NOTE: `select('*')` is denied for this role by design, because contact_hash
 * and contact_sealed live on the same table. Every query below names its columns
 * explicitly. A `*` here does not degrade, it 401s.
 */
export const db = url && anon ? createClient(url, anon, { auth: { persistSession: false } }) : null

const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : Number(v) || 0)

/** Fails closed: any error yields zeros and ok:false, never a partial figure. */
export async function fetchTotals(): Promise<{ totals: Totals; ok: boolean }> {
  if (!db) return { totals: ZERO_TOTALS, ok: false }
  const { data, error } = await db.from('public_totals').select('*').single()
  if (error || !data) return { totals: ZERO_TOTALS, ok: false }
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
    },
  }
}

export type DistrictRow = {
  districtId: string; divisionId: string
  reports: number; citizenTaka: number; citizenDays: number
  publicTaka: number; peopleAffected: number
}

export async function fetchDistrictTotals(): Promise<DistrictRow[]> {
  if (!db) return []
  const { data, error } = await db.from('district_totals').select('*')
  if (error || !data) return []
  return data.map(r => ({
    districtId: String(r.district_id), divisionId: String(r.division_id),
    reports: num(r.reports), citizenTaka: num(r.citizen_taka),
    citizenDays: num(r.citizen_days), publicTaka: num(r.public_taka),
    peopleAffected: num(r.people_affected),
  }))
}

export type CategoryRow = { category: string; reports: number; citizenTaka: number; publicTaka: number }

export async function fetchCategoryTotals(): Promise<CategoryRow[]> {
  if (!db) return []
  const { data, error } = await db.from('category_totals').select('*').order('reports', { ascending: false })
  if (error || !data) return []
  return data.map(r => ({
    category: String(r.category), reports: num(r.reports),
    citizenTaka: num(r.citizen_taka), publicTaka: num(r.public_taka),
  }))
}

export type OfficeRow = {
  officeId: string; reports: number; citizenTaka: number; publicTaka: number
  resolved: number; replied: number; withEvidence: number
}

export async function fetchOfficeTotals(): Promise<OfficeRow[]> {
  if (!db) return []
  const { data, error } = await db.from('office_totals').select('*').order('reports', { ascending: false })
  if (error || !data) return []
  return data.map(r => ({
    officeId: String(r.office_id), reports: num(r.reports),
    citizenTaka: num(r.citizen_taka), publicTaka: num(r.public_taka),
    resolved: num(r.resolved), replied: num(r.replied), withEvidence: num(r.with_evidence),
  }))
}

export type RankedRow = {
  id: string; subject: string; districtId: string; divisionId: string
  officeId: string; categories: string[]; occurredOn: string
  takaLost: number; daysCounted: number; publicAmount: number
  peopleAffected: number; hasEvidence: boolean
  confirms: number; disputes: number; rankScore: number; state: string
}

const RANKED_COLS =
  'id,subject,district_id,division_id,office_id,categories,occurred_on,' +
  'taka_lost,days_counted,public_amount,people_affected,has_evidence,' +
  'confirms,disputes,rank_score,state'

// supabase-js infers GenericStringError for a string select when no generated
// database types are present. Widening through `unknown` at the boundary keeps
// the row mappers honestly typed instead of scattering `any` through them.
type Row = Record<string, unknown>
const rows = (d: unknown): Row[] => (Array.isArray(d) ? (d as Row[]) : [])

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
})

/** Top reports by the published ranking. Ordering happens in SQL so a large
 *  ledger does not have to be pulled into the request to sort it. */
export async function fetchTopReports(limit = 12): Promise<RankedRow[]> {
  if (!db) return []
  const { data, error } = await db.from('ranked_reports').select(RANKED_COLS)
    .order('rank_score', { ascending: false }).limit(limit)
  if (error || !data) return []
  return rows(data).map(toRanked)
}

export type FullReport = RankedRow & {
  narrative: string; upazila: string | null; officeDetail: string | null
  role: string | null; officialFee: number | null; amountAsked: number | null
  amountPaid: number | null; trips: number | null; daysLost: number | null
  publicBasis: string | null; projectRef: string | null; outcome: string
  evidenceKinds: string[]; ongoing: boolean; resolved: boolean
  reviewNote: string | null; createdAt: string
}

/** One reviewed report. Returns null for an unreviewed id, RLS makes those
 *  invisible, so an unpublished report cannot be probed for by guessing ids. */
export async function fetchReport(id: string): Promise<FullReport | null> {
  if (!db) return null
  const { data, error } = await db.from('reports')
    .select(
      'id,subject,narrative,district_id,division_id,upazila,office_id,office_detail,role,' +
      'categories,occurred_on,ongoing,official_fee,amount_asked,amount_paid,trips,days_lost,' +
      'public_amount,public_basis,project_ref,people_affected,outcome,evidence_kinds,' +
      'taka_lost,days_counted,has_evidence,confirms,disputes,resolved,review_note,created_at,state,severity_base'
    )
    .eq('id', id).maybeSingle()
  if (error || !data) return null
  const d = data as unknown as Row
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
  }
}

export type PatternRowDb = { officeId: string; districtId: string; divisionId: string; categories: string[] }

/** Minimal projection for pattern detection: no narrative, no figures. */
export async function fetchPatternRows(limit = 5000): Promise<PatternRowDb[]> {
  if (!db) return []
  const { data, error } = await db.from('ranked_reports')
    .select('office_id,district_id,division_id,categories').limit(limit)
  if (error || !data) return []
  return rows(data).map(r => ({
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
  if (!db) return []
  const { data, error } = await db.from('reports')
    .select('id,subject,office_id,division_id,district_id,upazila,categories,confirms,taka_lost,days_counted,occurred_on')
    .order('created_at', { ascending: false }).limit(limit)
  if (error || !data) return []
  return rows(data).map(r => ({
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
  if (!db) return []
  const { data, error } = await db.from('ranked_reports').select(`${RANKED_COLS},created_at`)
    .order('created_at', { ascending: false }).limit(limit)
  if (error || !data) return []
  return rows(data).map(r => ({ ...toRanked(r), createdAt: String(r.created_at) }))
}
