import { admin } from '@/lib/db-admin'

/**
 * The full report inventory for the dashboard: every row, every flag, and for
 * anything currently down, why it went down and what it would take to put it
 * back up.
 *
 * NOTHING IS EVER DELETED, so "deleted" on this dashboard always means
 * `state = 'hidden'`. No migration in this repo contains a delete against
 * `reports`, and the cascades on evidence and flags can only fire if a report
 * row is removed, which nothing does. A hidden report is intact in the database
 * with its narrative, its evidence and its flags; it is withheld from the
 * public ledger and nothing more.
 *
 * WHY IT WENT DOWN. `apply_flags` (migration 0010) is a circuit breaker, not a
 * moderator: a report hides the moment any SINGLE reason reaches its threshold
 * in distinct flaggers. The thresholds are asymmetric on purpose --
 * `names_person` and `shows_face` trip at 2 because they are the operator's
 * legal exposure under the Cyber Security Ordinance 2025 and a wrong takedown
 * is reversible, while `false_claim` needs 5 because a low bar there hands
 * anyone with two browsers a delete button for reports about their own office.
 * So the reason a report is down is always a specific reason and a specific
 * count, and this file carries both.
 *
 * REPORTER CONTACT IS NEVER SELECTED. `contact_hash` and `contact_sealed` are
 * the sealed identity of a person who accused a named government office, and
 * they are the single most dangerous pair of columns in this database. This
 * dashboard reports only WHETHER a report carries contact, never the value,
 * and the export routes drop both columns before serialising. A dashboard that
 * can be signed into from anywhere must not be able to answer "who filed this".
 */

export const FLAG_THRESHOLD: Record<string, number> = {
  names_person: 2,
  shows_face: 2,
  abusive: 3,
  false_claim: 5,
  duplicate: 5,
  other: 6,
}

/** Every column except the two that identify a reporter. */
const REPORT_COLUMNS = [
  'id', 'created_at', 'state', 'division_id', 'district_id', 'upazila', 'office_id',
  'office_detail', 'role', 'categories', 'subject', 'narrative', 'occurred_on', 'ongoing',
  'official_fee', 'amount_asked', 'amount_paid', 'trips', 'days_lost', 'public_amount',
  'public_basis', 'project_ref', 'people_affected', 'outcome', 'evidence_kinds',
  'confirms', 'disputes', 'resolved', 'reviewed_at', 'review_note', 'severity_base',
  'taka_lost', 'days_counted', 'has_evidence', 'service_result', 'service_cost',
  'charter_days', 'hours_lost', 'abuse', 'hours_counted', 'travel_hours', 'wait_hours',
  'leave_days', 'reply_requested_at', 'reply_deadline', 'replied_at', 'reply_designation',
].join(',')

export type Flag = {
  id: string
  reportId: string
  reason: string
  note: string | null
  link: string | null
  /** null = nobody has reviewed it yet, and it COUNTS towards hiding while null. */
  upheld: boolean | null
  handledAt: string | null
  createdAt: string
  flaggerHash: string
}

export type ReportRow = Record<string, unknown> & {
  id: string
  created_at: string
  state: string
  flags: Flag[]
  /** Per reason: distinct flaggers still counting, and the bar that reason trips at. */
  pressure: { reason: string; flaggers: number; threshold: number; tripped: boolean }[]
  /** Set only when the report is hidden: the reasons that actually pulled it. */
  hiddenBy: string[]
  hasContact: boolean
}

export type ReportInventory = {
  ok: boolean
  reports: ReportRow[]
  hidden: ReportRow[]
  openFlags: Flag[]
  counts: { total: number; published: number; hidden: number; replied: number; withEvidence: number }
  error: string | null
}

const EMPTY: ReportInventory = {
  ok: false, reports: [], hidden: [], openFlags: [],
  counts: { total: 0, published: 0, hidden: 0, replied: 0, withEvidence: 0 },
  error: 'no service-role client',
}

export async function loadReports(): Promise<ReportInventory> {
  if (!admin) return EMPTY

  const [reportsRes, flagsRes, contactRes] = await Promise.all([
    admin.from('reports').select(REPORT_COLUMNS).order('created_at', { ascending: false }).limit(5000),
    admin.from('flags').select('id,report_id,reason,note,link,upheld,handled_at,created_at,flagger_hash').limit(20000),
    // Presence only. The value is never read into this process.
    admin.from('reports').select('id,contact_hash').limit(5000),
  ])

  const error = reportsRes.error?.message ?? flagsRes.error?.message ?? null
  if (error) return { ...EMPTY, error }

  const flags: Flag[] = (flagsRes.data ?? []).map(f => ({
    id: String(f.id),
    reportId: String(f.report_id),
    reason: String(f.reason),
    note: f.note ? String(f.note) : null,
    link: f.link ? String(f.link) : null,
    upheld: f.upheld === null || f.upheld === undefined ? null : Boolean(f.upheld),
    handledAt: f.handled_at ? String(f.handled_at) : null,
    createdAt: String(f.created_at),
    flaggerHash: String(f.flagger_hash),
  }))

  const withContact = new Set((contactRes.data ?? []).filter(r => r.contact_hash).map(r => String(r.id)))

  const reports: ReportRow[] = ((reportsRes.data ?? []) as unknown as Record<string, unknown>[]).map(r => {
    const id = String(r.id)
    const mine = flags.filter(f => f.reportId === id)

    // A dismissed flag does not count, exactly as the trigger computes it.
    const counting = mine.filter(f => f.upheld !== false)
    const byReason = new Map<string, Set<string>>()
    for (const f of counting) {
      if (!byReason.has(f.reason)) byReason.set(f.reason, new Set())
      byReason.get(f.reason)!.add(f.flaggerHash)
    }
    const pressure = [...byReason.entries()].map(([reason, hashes]) => {
      const threshold = FLAG_THRESHOLD[reason] ?? 6
      return { reason, flaggers: hashes.size, threshold, tripped: hashes.size >= threshold }
    }).sort((a, b) => b.flaggers / b.threshold - a.flaggers / a.threshold)

    return {
      ...r,
      id,
      created_at: String(r.created_at),
      state: String(r.state),
      flags: mine,
      pressure,
      hiddenBy: r.state === 'hidden' ? pressure.filter(p => p.tripped).map(p => p.reason) : [],
      hasContact: withContact.has(id),
    } as ReportRow
  })

  const hidden = reports.filter(r => r.state === 'hidden')
  return {
    ok: true,
    reports,
    hidden,
    openFlags: flags.filter(f => f.upheld === null),
    counts: {
      total: reports.length,
      published: reports.filter(r => r.state !== 'hidden' && r.state !== 'unverified').length,
      hidden: hidden.length,
      replied: reports.filter(r => r.replied_at).length,
      withEvidence: reports.filter(r => r.has_evidence).length,
    },
    error: null,
  }
}
