import { db } from './db'

export type Petition = {
  id: string; reportId: string | null
  officeId: string; addressedTo: string; rung: number
  divisionId: string; districtId: string; upazila: string | null
  title: string; body: string; state: string; threshold: number
  createdAt: string; submittedAt: string | null; outcome: string | null
}

export type PetitionTotals = {
  signatures: number
  /** People who signed the petition itself. */
  directSignatures: number
  /** The reporter plus everyone who corroborated the linked report. */
  inheritedSupport: number
  takaLost: number; daysLost: number; threshold: number; ready: boolean
}

export type Signature = {
  id: string; createdAt: string; note: string | null
  takaLost: number | null; daysLost: number | null
}

const COLS =
  'id,report_id,office_id,addressed_to,rung,division_id,district_id,upazila,' +
  'title,body,state,threshold,created_at,submitted_at,outcome'

type Row = Record<string, unknown>
const n = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : Number(v) || 0)

const toPetition = (r: Row): Petition => ({
  id: String(r.id), reportId: (r.report_id as string | null) ?? null,
  officeId: String(r.office_id), addressedTo: String(r.addressed_to), rung: n(r.rung),
  divisionId: String(r.division_id), districtId: String(r.district_id),
  upazila: (r.upazila as string | null) ?? null,
  title: String(r.title), body: String(r.body), state: String(r.state),
  threshold: n(r.threshold), createdAt: String(r.created_at),
  submittedAt: (r.submitted_at as string | null) ?? null,
  outcome: (r.outcome as string | null) ?? null,
})

export async function fetchPetitions(limit = 50): Promise<Petition[]> {
  if (!db) return []
  const { data, error } = await db.from('petitions').select(COLS)
    .order('created_at', { ascending: false }).limit(limit)
  if (error || !data) return []
  return (data as unknown as Row[]).map(toPetition)
}

export async function fetchPetition(id: string): Promise<Petition | null> {
  if (!db) return null
  const { data, error } = await db.from('petitions').select(COLS).eq('id', id).maybeSingle()
  if (error || !data) return null
  return toPetition(data as unknown as Row)
}

export async function fetchPetitionTotals(id: string): Promise<PetitionTotals> {
  const zero = { signatures: 0, directSignatures: 0, inheritedSupport: 0, takaLost: 0, daysLost: 0, threshold: 25, ready: false }
  if (!db) return zero
  const { data, error } = await db.from('petition_totals').select('*').eq('petition_id', id).maybeSingle()
  if (error || !data) return zero
  const r = data as unknown as Row
  return {
    signatures: n(r.signatures),
    directSignatures: n(r.direct_signatures),
    inheritedSupport: n(r.inherited_support),
    takaLost: n(r.taka_lost), daysLost: n(r.days_lost),
    threshold: n(r.threshold) || 25, ready: !!r.ready,
  }
}

/** Totals for many petitions at once, so a list page is one round trip. */
export async function fetchAllPetitionTotals(): Promise<Map<string, PetitionTotals>> {
  const out = new Map<string, PetitionTotals>()
  if (!db) return out
  const { data } = await db.from('petition_totals').select('*')
  for (const r of ((data ?? []) as unknown as Row[])) {
    out.set(String(r.petition_id), {
      signatures: n(r.signatures),
      directSignatures: n(r.direct_signatures),
      inheritedSupport: n(r.inherited_support),
      takaLost: n(r.taka_lost), daysLost: n(r.days_lost),
      threshold: n(r.threshold) || 25, ready: !!r.ready,
    })
  }
  return out
}

export async function fetchSignatures(id: string, limit = 50): Promise<Signature[]> {
  if (!db) return []
  const { data } = await db.from('petition_signatures')
    .select('id,created_at,note,taka_lost,days_lost')
    .eq('petition_id', id).order('created_at', { ascending: false }).limit(limit)
  return ((data ?? []) as unknown as Row[]).map(r => ({
    id: String(r.id), createdAt: String(r.created_at),
    note: (r.note as string | null) ?? null,
    takaLost: (r.taka_lost as number | null) ?? null,
    daysLost: (r.days_lost as number | null) ?? null,
  }))
}
