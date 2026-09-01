'use client'

import type { ReportRow } from '@/lib/model/admin-reports'
import { Chip, when, NOT_MEASURED } from '../../ui/bits'
import { DataTable, type Column, type FacetGroup } from '../../ui/Table'

/**
 * The ledger, as something you can interrogate.
 *
 * A CLIENT COMPONENT BECAUSE THE COLUMNS ARE FUNCTIONS. `render` and `sort` are
 * closures, and a closure cannot cross the server/client boundary as a prop, so
 * the shape of the table is declared on the client and only the rows travel.
 * Same reason Outreach and Mail each have one of these.
 *
 * SEARCH REACHES THE NARRATIVE. An operator looking for a report is usually
 * looking for something somebody wrote in it, not for an id they never saw.
 * The narrative is already in this payload -- it is on the detail panel -- so
 * matching against it costs nothing and is the difference between this box
 * being useful and being decorative.
 */

const FIELD_ORDER = [
  'office_id', 'office_detail', 'division_id', 'district_id', 'upazila', 'role', 'service',
  'categories', 'outcome', 'occurred_on', 'ongoing', 'official_fee', 'amount_asked', 'amount_paid',
  'taka_lost', 'trips', 'days_lost', 'days_counted', 'hours_lost', 'travel_hours', 'wait_hours',
  'leave_days', 'hours_counted', 'service_result', 'service_cost', 'charter_days', 'abuse',
  'people_affected', 'public_amount', 'public_basis', 'project_ref', 'evidence_kinds', 'has_evidence',
  'severity_base', 'confirms', 'disputes', 'resolved', 'reviewed_at', 'review_note',
  'reply_requested_at', 'reply_deadline', 'replied_at', 'reply_designation',
]

const show = (v: unknown): string => {
  if (v === null || v === undefined || v === '') return NOT_MEASURED
  if (Array.isArray(v)) return v.join(', ')
  if (typeof v === 'boolean') return v ? 'yes' : 'no'
  return String(v)
}

const rec = (r: ReportRow) => r as unknown as Record<string, unknown>
const str = (r: ReportRow, k: string): string => {
  const v = rec(r)[k]
  return v === null || v === undefined ? '' : String(v)
}
const numOf = (r: ReportRow, k: string): number | null => {
  const v = rec(r)[k]
  const n = Number(v)
  return v === null || v === undefined || v === '' || !Number.isFinite(n) ? null : n
}

function Detail({ r }: { r: ReportRow }) {
  const map = rec(r)
  return (
    <>
      <div className="xtx-fields">
        {FIELD_ORDER.filter(k => k in map).map(k => (
          <div key={k} className="xtx-field">
            <span>{k}</span><span>{show(map[k])}</span>
          </div>
        ))}
      </div>
      <p style={{ fontSize: 13, margin: '10px 0 4px', whiteSpace: 'pre-wrap' }}>
        <span className="xtx-label">narrative</span><br />{show(map.narrative)}
      </p>
      {r.flags.length > 0 && (
        <div style={{ margin: '8px 0 4px' }}>
          <span className="xtx-label">flags</span>
          {r.flags.map(f => (
            <p key={f.id} className="xtx-sub" style={{ margin: '3px 0' }}>
              <em>{f.reason}</em>, {when(f.createdAt)}
              {f.upheld === null ? ', still counting' : f.upheld ? ', upheld' : ', dismissed'}
              {f.note ? `: ${f.note}` : ''}
              {f.link ? <> · <a href={f.link} rel="noreferrer noopener nofollow">evidence</a></> : null}
            </p>
          ))}
        </div>
      )}
      <p className="xtx-sub" style={{ margin: '6px 0 0' }}>
        Reporter contact is {r.hasContact ? 'attached and sealed' : 'not attached'}. It is never read
        into this page, and the export routes drop both columns before serialising.
      </p>
    </>
  )
}

const COLUMNS: Column<ReportRow>[] = [
  {
    key: 'id', label: 'Id',
    sort: r => r.id,
    render: r => (
      <a href={`https://somossha.me/r/${r.id}`} rel="noreferrer noopener">{r.id}</a>
    ),
  },
  { key: 'filed', label: 'Filed', sort: r => r.created_at, render: r => when(r.created_at) },
  {
    key: 'state', label: 'State', sort: r => r.state,
    render: r => r.state === 'hidden'
      ? <Chip kind="bad">pulled</Chip>
      : <span className="xtx-sub">{r.state}</span>,
  },
  { key: 'subject', label: 'Subject', sort: r => str(r, 'subject'), render: r => show(rec(r).subject) },
  { key: 'office', label: 'Office', sort: r => str(r, 'office_id'), render: r => show(rec(r).office_id) },
  {
    key: 'where', label: 'Where', sort: r => str(r, 'district_id'),
    render: r => `${show(rec(r).district_id)}${rec(r).upazila ? ` · ${show(rec(r).upazila)}` : ''}`,
  },
  { key: 'taka', label: 'Taka', num: true, sort: r => numOf(r, 'taka_lost'), render: r => show(rec(r).taka_lost) },
  { key: 'days', label: 'Days', num: true, sort: r => numOf(r, 'days_counted'), render: r => show(rec(r).days_counted) },
  {
    key: 'flags', label: 'Flags',
    // Sorts by how close the worst reason is to its threshold, which is the
    // order "what is about to go down" actually means.
    sort: r => (r.pressure.length === 0 ? null : Math.max(...r.pressure.map(p => p.flaggers / p.threshold))),
    render: r => r.pressure.length === 0
      ? <span className="xtx-sub">{NOT_MEASURED}</span>
      : (
        <span style={{ display: 'inline-flex', gap: 4, flexWrap: 'wrap' }}>
          {r.pressure.map(p => (
            <Chip key={p.reason} kind={p.tripped ? 'bad' : 'plain'}>
              {p.reason} {p.flaggers}/{p.threshold}
            </Chip>
          ))}
        </span>
      ),
  },
  {
    key: 'reply', label: 'Reply', sort: r => str(r, 'replied_at') || null,
    render: r => rec(r).replied_at ? when(String(rec(r).replied_at)) : <span className="xtx-sub">{NOT_MEASURED}</span>,
  },
]

const FACETS: FacetGroup<ReportRow>[] = [
  {
    label: 'State', mode: 'one',
    options: [
      { key: 'published', label: 'Published', test: r => r.state !== 'hidden' && r.state !== 'unverified' },
      { key: 'hidden', label: 'Pulled', test: r => r.state === 'hidden' },
      { key: 'unverified', label: 'Unverified', test: r => r.state === 'unverified' },
    ],
  },
  {
    label: 'Has', mode: 'many',
    options: [
      { key: 'evidence', label: 'Evidence', test: r => Boolean(rec(r).has_evidence) },
      { key: 'flags', label: 'Open flags', test: r => r.pressure.length > 0 },
      { key: 'reply', label: 'Office reply', test: r => Boolean(rec(r).replied_at) },
      { key: 'money', label: 'Taka lost', test: r => (numOf(r, 'taka_lost') ?? 0) > 0 },
    ],
  },
]

export function ReportsTable({ rows }: { rows: ReportRow[] }) {
  return (
    <DataTable
      rows={rows}
      columns={COLUMNS}
      rowKey={r => r.id}
      facets={FACETS}
      placeholder="id, subject, narrative, office or district"
      match={(r, q) =>
        r.id.toLowerCase().includes(q) ||
        str(r, 'subject').toLowerCase().includes(q) ||
        str(r, 'narrative').toLowerCase().includes(q) ||
        str(r, 'office_id').toLowerCase().includes(q) ||
        str(r, 'district_id').toLowerCase().includes(q) ||
        str(r, 'upazila').toLowerCase().includes(q)}
      detail={r => <Detail r={r} />}
      caption="Open a row for every column it carries, its narrative and each flag against it."
      empty="No report matches that."
    />
  )
}
