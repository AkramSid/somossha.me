'use client'

import type { OfficeRow } from '@/lib/model/admin-mail'
import { Chip, when, NOT_MEASURED } from '../../ui/bits'
import { DataTable, type Column, type FacetGroup } from '../../ui/Table'

/**
 * All 509 offices, sortable by the thing you came to sort by.
 *
 * STATUS SORTS BY HOW BAD IT IS, not alphabetically. "bounced" before
 * "delivered" is an accident of the alphabet; the order below is the order an
 * operator works through, worst first, and it is why `sort` returns a rank
 * rather than the string.
 */

const STATUS_TEXT: Record<OfficeRow['status'], string> = {
  delivered: 'delivered',
  bounced: 'bounced',
  unverifiable: 'no readable state',
  pending: 'in flight',
  unsent: 'not written to',
  'no-address': 'no address',
}

/** Worst first. Delivered is the only settled good state, so it sorts last. */
const RANK: Record<OfficeRow['status'], number> = {
  bounced: 0, 'no-address': 1, unsent: 2, unverifiable: 3, pending: 4, delivered: 5,
}

const COLUMNS: Column<OfficeRow>[] = [
  {
    key: 'upazila', label: 'Upazila', sort: o => o.upazilaEn,
    render: o => <>{o.upazilaEn}<div className="xtx-sub">{o.upazilaBn}</div></>,
  },
  { key: 'district', label: 'District', sort: o => o.districtEn, render: o => o.districtEn },
  {
    key: 'email', label: 'Address', sort: o => o.email,
    render: o => (
      <span style={{ wordBreak: 'break-all' }}>
        {o.email ?? <span className="xtx-sub">{o.lookupNote ?? 'none found'}</span>}
      </span>
    ),
  },
  {
    key: 'status', label: 'Status', sort: o => RANK[o.status],
    render: o => (
      <Chip kind={o.status === 'bounced' ? 'bad' : o.status === 'delivered' ? 'plain' : 'unknown'}>
        {STATUS_TEXT[o.status]}
      </Chip>
    ),
  },
  { key: 'sent', label: 'Sent', sort: o => o.sentAt, render: o => when(o.sentAt) },
  { key: 'via', label: 'Via', sort: o => o.provider, render: o => <span className="xtx-sub">{o.provider ?? NOT_MEASURED}</span> },
  { key: 'opened', label: 'Opened', render: () => <span className="xtx-sub">{NOT_MEASURED}</span> },
  {
    key: 'replied', label: 'Replied',
    render: o => <span className="xtx-sub">{o.repliedAt ? when(o.repliedAt) : NOT_MEASURED}</span>,
  },
]

const FACETS: FacetGroup<OfficeRow>[] = [
  {
    label: 'Status', mode: 'one',
    options: [
      { key: 'bounced', label: 'Bounced', test: o => o.status === 'bounced' },
      { key: 'unsent', label: 'Not written to', test: o => o.status === 'unsent' },
      { key: 'unverifiable', label: 'Unverifiable', test: o => o.status === 'unverifiable' },
      { key: 'no-address', label: 'No address', test: o => o.status === 'no-address' },
    ],
  },
  {
    label: 'Reach', mode: 'one',
    options: [
      { key: 'confirmed', label: 'Confirmed', test: o => o.status === 'delivered' },
      { key: 'not', label: 'Not confirmed', test: o => o.status !== 'delivered' },
    ],
  },
]

export function OfficesTable({ rows }: { rows: OfficeRow[] }) {
  return (
    <DataTable
      rows={rows}
      columns={COLUMNS}
      rowKey={o => o.slug}
      facets={FACETS}
      placeholder="upazila, district, address or slug"
      match={(o, q) =>
        o.slug.includes(q) || o.upazilaEn.toLowerCase().includes(q) ||
        o.districtEn.toLowerCase().includes(q) || (o.email ?? '').toLowerCase().includes(q) ||
        o.upazilaBn.includes(q)}
      caption="Status comes from the provider, not from our own tracker. Sorting by it puts the offices that need work first."
      empty="No office matches that."
    />
  )
}
