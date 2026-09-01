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
    key: 'kind', label: 'Kind', sort: r => (r.kind === 'reply' ? 0 : 1),
    render: r => r.kind === 'reply'
      ? <Chip kind="plain">reply</Chip>
      : <Chip kind="unknown">{r.kind}</Chip>,
  },
  {
    // Three renderings, not two. A dash means the forward was never attempted,
    // which for machine mail is correct and expected rather than a failure.
    key: 'mailbox', label: 'Mailbox', sort: r => (r.forwarded === false ? 0 : r.forwarded === null ? 1 : 2),
    render: r => r.forwarded === false
      ? <Chip kind="bad">not forwarded</Chip>
      : r.forwarded === true
        ? <Chip kind="plain">forwarded</Chip>
        : <span className="xtx-sub" title={r.kind === 'reply' ? 'not reported' : 'machine mail is not forwarded'}>—</span>,
  },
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
    {
      label: 'Kind', mode: 'one',
      options: [
        { key: 'human', label: 'Replies', test: r => r.kind === 'reply' },
        { key: 'machine', label: 'Machine', test: r => r.kind !== 'reply' },
      ],
    },
    {
      label: 'Mailbox', mode: 'one',
      options: [
        { key: 'nf', label: 'Not forwarded', test: r => r.forwarded === false },
        { key: 'f', label: 'Forwarded', test: r => r.forwarded === true },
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
            {r.forwarded === false ? ` · NOT forwarded to the mailbox${r.forwardError ? `: ${r.forwardError}` : ''}` : null}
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
