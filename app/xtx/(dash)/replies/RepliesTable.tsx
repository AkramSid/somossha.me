'use client'

import type { InboundRow } from '@/lib/model/admin-inbox'
import { Chip, when } from '../../ui/bits'
import { DataTable, type Column, type FacetGroup } from '../../ui/Table'

/**
 * Replies, unanswered first by default sort rank.
 *
 * THE BODY LIVES IN THE EXPANDER, not in a column. A reply is prose, often in
 * Bangla, and a truncated column of it tells you a message exists without
 * telling you what it says, which is the state this whole table replaced.
 *
 * Rendered as plain text inside a pre, deliberately. This is arbitrary content
 * from an unknown sender arriving over a public endpoint, and the one thing an
 * admin page must never do with it is interpret it as markup.
 */

const COLUMNS: Column<InboundRow>[] = [
  { key: 'received', label: 'Received', sort: r => r.receivedAt, render: r => when(r.receivedAt) },
  {
    key: 'from', label: 'From', sort: r => r.from,
    render: r => (
      <span style={{ wordBreak: 'break-all' }}>
        {r.fromName ? <><strong>{r.fromName}</strong>{' '}</> : null}{r.from}
      </span>
    ),
  },
  { key: 'subject', label: 'Subject', sort: r => r.subject ?? '', render: r => r.subject ?? <span className="xtx-sub">(no subject)</span> },
  {
    key: 'status', label: 'Status', sort: r => (r.handledAt ? 1 : 0),
    render: r => r.handledAt
      ? <Chip kind="plain">handled</Chip>
      : <Chip kind="bad">waiting</Chip>,
  },
]

export function RepliesTable({ rows }: { rows: InboundRow[] }) {
  const facets: FacetGroup<InboundRow>[] = [
    {
      label: 'Status', mode: 'one',
      options: [
        { key: 'waiting', label: 'Waiting', test: r => !r.handledAt },
        { key: 'handled', label: 'Handled', test: r => !!r.handledAt },
      ],
    },
  ]

  return (
    <DataTable
      rows={rows}
      columns={COLUMNS}
      rowKey={r => r.id}
      facets={facets}
      placeholder="sender or subject"
      match={(r, q) =>
        r.from.toLowerCase().includes(q) ||
        (r.fromName ?? '').toLowerCase().includes(q) ||
        (r.subject ?? '').toLowerCase().includes(q) ||
        (r.body ?? '').toLowerCase().includes(q)}
      detail={r => (
        <div>
          <p className="xtx-sub" style={{ marginTop: 0 }}>
            To {r.to}
            {r.handledAt ? ` · marked handled ${when(r.handledAt)}` : ' · not yet handled'}
          </p>
          <pre style={{
            whiteSpace: 'pre-wrap', wordBreak: 'break-word', margin: 0,
            font: '13px/1.55 ui-monospace, SFMono-Regular, Menlo, monospace',
          }}>
            {r.body?.trim() || '(no text part)'}
          </pre>
        </div>
      )}
      empty="No reply matches that."
    />
  )
}
