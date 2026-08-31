import Link from 'next/link'
import { loadReports, FLAG_THRESHOLD, type ReportRow } from '@/lib/model/admin-reports'
import { H, Stat, Chip, when } from '../../ui/bits'
import { Restore } from '../../ui/Restore'

export const dynamic = 'force-dynamic'

/**
 * Every report this project holds, pulled ones first.
 *
 * "DELETED" IS NOT A STATE HERE, and the page says so, because the word is the
 * one thing an operator is most likely to get wrong about this database. A
 * report that vanished from the ledger is `state = 'hidden'`: intact, with its
 * narrative, its evidence and every flag against it. Nothing in this codebase
 * issues a delete against `reports`.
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

function show(v: unknown): string {
  if (v === null || v === undefined || v === '') return '—'
  if (Array.isArray(v)) return v.join(', ')
  if (typeof v === 'boolean') return v ? 'yes' : 'no'
  return String(v)
}

function Detail({ r }: { r: ReportRow }) {
  const rec = r as unknown as Record<string, unknown>
  return (
    <details>
      <summary style={{ cursor: 'pointer', color: 'var(--color-ink-mute)', fontSize: 12 }}>
        every field
      </summary>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '2px 16px', margin: '8px 0' }}>
        {FIELD_ORDER.filter(k => k in rec).map(k => (
          <div key={k} style={{ fontSize: 12, display: 'flex', gap: 8, justifyContent: 'space-between', borderBottom: '1px solid var(--color-line)', padding: '3px 0' }}>
            <span style={{ color: 'var(--color-ink-mute)' }}>{k}</span>
            <span style={{ textAlign: 'right' }}>{show(rec[k])}</span>
          </div>
        ))}
      </div>
      <p style={{ fontSize: 13, margin: '6px 0', whiteSpace: 'pre-wrap' }}>
        <span className="xtx-label">narrative</span><br />{show(rec.narrative)}
      </p>
      <p className="xtx-sub">
        Reporter contact is {r.hasContact ? 'attached and sealed' : 'not attached'}. It is never read into this page.
      </p>
    </details>
  )
}

export default async function ReportsPage() {
  const inv = await loadReports()

  return (
    <>
      <H right={<Link href="/data" className="xtx-sub">export CSV</Link>}>Reports</H>
      <div className="xtx-grid">
        <Stat label="All time" value={inv.counts.total.toLocaleString()} />
        <Stat label="Published" value={inv.counts.published.toLocaleString()} />
        <Stat label="Pulled" value={inv.counts.hidden.toLocaleString()} sub="hidden, not deleted" />
        <Stat label="Open flags" value={inv.openFlags.length.toLocaleString()} sub="undecided, still counting" />
        <Stat label="With evidence" value={inv.counts.withEvidence.toLocaleString()} />
      </div>

      <H>Pulled from the ledger</H>
      {inv.hidden.length === 0 ? (
        <p className="xtx-sub">
          Nothing is down. A report goes down when one flag reason reaches its threshold in distinct
          flaggers ({Object.entries(FLAG_THRESHOLD).map(([k, v]) => `${k} ${v}`).join(', ')}), and it stays
          in the database the whole time.
        </p>
      ) : (
        inv.hidden.map(r => (
          <article key={r.id} className="xtx-card" style={{ marginBottom: 10, borderColor: 'var(--color-brand)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <div>
                <strong>{show((r as unknown as Record<string, unknown>).subject)}</strong>{' '}
                <span className="xtx-sub">{r.id}</span>
              </div>
              <span className="xtx-sub">filed {when(r.created_at)}</span>
            </div>

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '8px 0' }}>
              {r.pressure.map(p => (
                <Chip key={p.reason} kind={p.tripped ? 'bad' : 'plain'}>
                  {p.reason} {p.flaggers}/{p.threshold}{p.tripped ? ' tripped' : ''}
                </Chip>
              ))}
            </div>

            <p className="xtx-sub" style={{ margin: '4px 0' }}>
              Pulled because <strong>{r.hiddenBy.join(', ') || 'a reason no longer counting'}</strong> reached
              its threshold. Restoring dismisses the flags that are still counting, and the database
              trigger republishes it in the same write.
            </p>

            {r.flags.filter(f => f.note).map(f => (
              <p key={f.id} className="xtx-sub" style={{ borderLeft: '2px solid var(--color-line)', paddingLeft: 8, margin: '4px 0' }}>
                <em>{f.reason}</em>, {when(f.createdAt)}: {f.note}
                {f.link ? <> · <a href={f.link} rel="noreferrer noopener nofollow">evidence</a></> : null}
              </p>
            ))}

            <Detail r={r} />
            <Restore id={r.id} />
          </article>
        ))
      )}

      <H>Everything filed</H>
      {inv.reports.length === 0 ? <p className="xtx-sub">No reports yet.</p> : (
        <div className="xtx-scroll">
          <table>
            <thead>
              <tr>
                <th>Id</th><th>Filed</th><th>State</th><th>Office</th><th>Where</th>
                <th className="num">Taka</th><th className="num">Days</th><th>Flags</th><th>Reply</th>
              </tr>
            </thead>
            <tbody>
              {inv.reports.map(r => {
                const rec = r as unknown as Record<string, unknown>
                return (
                  <tr key={r.id}>
                    <td><a href={`https://somossha.me/r/${r.id}`} rel="noreferrer noopener">{r.id}</a></td>
                    <td>{when(r.created_at)}</td>
                    <td>{r.state === 'hidden'
                      ? <Chip kind="bad">pulled</Chip>
                      : <span className="xtx-sub">{r.state}</span>}</td>
                    <td>{show(rec.office_id)}</td>
                    <td>{show(rec.district_id)}{rec.upazila ? ` · ${show(rec.upazila)}` : ''}</td>
                    <td className="num">{show(rec.taka_lost)}</td>
                    <td className="num">{show(rec.days_counted)}</td>
                    <td>{r.pressure.length === 0 ? '—' : r.pressure.map(p => `${p.reason} ${p.flaggers}/${p.threshold}`).join(', ')}</td>
                    <td>{rec.replied_at ? when(String(rec.replied_at)) : '—'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
