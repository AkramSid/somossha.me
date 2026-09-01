'use client'

import type { MailRow } from '@/lib/model/admin-mail'
import { Chip, when, NOT_MEASURED } from '../../ui/bits'
import { DataTable, type Column, type FacetGroup } from '../../ui/Table'

/**
 * Every message sent from somossha.me, newest first.
 *
 * This is the one table on the dashboard that can hold thousands of rows, which
 * is why ui/Table.tsx draws a window and grows it rather than painting the lot:
 * the whole campaign plus every transactional mail is a list nobody scrolls to
 * the end of, and the count above always reports the full match anyway.
 */

/** Settled-good last, so a sort by state opens on what went wrong. */
const RANK: Record<string, number> = {
  bounced: 0, complained: 1, failed: 2, canceled: 3, delivery_delayed: 4,
  unknown: 5, scheduled: 6, queued: 7, sent: 8, delivered: 9,
}

const COLUMNS: Column<MailRow>[] = [
  { key: 'sent', label: 'Sent', sort: m => m.sentAt, render: m => when(m.sentAt) },
  { key: 'to', label: 'To', sort: m => m.to, render: m => <span style={{ wordBreak: 'break-all' }}>{m.to}</span> },
  { key: 'subject', label: 'Subject', sort: m => m.subject, render: m => m.subject },
  {
    key: 'state', label: 'State', sort: m => RANK[m.event] ?? 5,
    render: m => (
      <Chip kind={m.event === 'delivered' ? 'plain' : m.event === 'bounced' ? 'bad' : 'unknown'}>
        {m.event}
      </Chip>
    ),
  },
  { key: 'opened', label: 'Opened', render: () => <span className="xtx-sub">{NOT_MEASURED}</span> },
]

export function MessagesTable({ rows }: { rows: MailRow[] }) {
  const events = [...new Set(rows.map(m => m.event))]
    .sort((a, b) => (RANK[a] ?? 5) - (RANK[b] ?? 5))

  const facets: FacetGroup<MailRow>[] = [
    {
      label: 'State', mode: 'one',
      // Built from what the account actually returned. A hard-coded list would
      // draw a "complained" pill on a project that has never had one.
      options: events.map(e => ({ key: e, label: e.replace(/_/g, ' '), test: m => m.event === e })),
    },
    {
      label: 'Outcome', mode: 'one',
      options: [
        { key: 'ok', label: 'Delivered', test: m => m.event === 'delivered' },
        { key: 'bad', label: 'Not delivered', test: m => m.event !== 'delivered' },
      ],
    },
  ]

  return (
    <DataTable
      rows={rows}
      columns={COLUMNS}
      rowKey={m => m.id}
      facets={facets}
      placeholder="recipient or subject"
      match={(m, q) => m.to.toLowerCase().includes(q) || m.subject.toLowerCase().includes(q)}
      empty="No message matches that."
    />
  )
}
