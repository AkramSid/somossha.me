import Link from 'next/link'
import { loadReports, FLAG_THRESHOLD, type ReportRow } from '@/lib/model/admin-reports'
import { H, Stat, Chip, when, NOT_MEASURED } from '../../ui/bits'
import { Restore } from '../../ui/Restore'
import { ReportsTable } from './ReportsTable'

export const dynamic = 'force-dynamic'

/**
 * Every report this project holds, pulled ones first.
 *
 * "DELETED" IS NOT A STATE HERE, and the page says so, because the word is the
 * one thing an operator is most likely to get wrong about this database. A
 * report that vanished from the ledger is `state = 'hidden'`: intact, with its
 * narrative, its evidence and every flag against it. Nothing in this codebase
 * issues a delete against `reports`.
 *
 * THE PAGE IS ORDERED BY WHAT NEEDS DOING. Down now, then close to going down,
 * then everything. The full table is the archive and it is last, because a
 * screen that opens on eight hundred rows buries the two that wanted a decision
 * this morning.
 */

const show = (v: unknown): string =>
  v === null || v === undefined || v === '' ? NOT_MEASURED : String(v)

/** How close the worst reason on a report is to pulling it, 0 to 1. */
const pressureOf = (r: ReportRow): number =>
  r.pressure.length === 0 ? 0 : Math.max(...r.pressure.map(p => p.flaggers / p.threshold))

export default async function ReportsPage() {
  const inv = await loadReports()

  // Up, but with at least one reason counting against it. The queue that has
  // no other home: these are invisible on the public site and invisible in the
  // "pulled" list, and they are the ones where a dismissal still costs nothing.
  const underPressure = inv.reports
    .filter(r => r.state !== 'hidden' && r.pressure.length > 0)
    .sort((a, b) => pressureOf(b) - pressureOf(a))

  return (
    <>
      <H right={<Link href="/data" className="xtx-sub">export CSV</Link>}>Reports</H>
      <div className="xtx-grid">
        <Stat label="All time" value={inv.counts.total.toLocaleString()} />
        <Stat label="Published" value={inv.counts.published.toLocaleString()} sub="visible in the ledger" />
        <Stat label="Pulled" value={inv.counts.hidden.toLocaleString()} sub="hidden, not deleted" />
        <Stat label="Under pressure" value={underPressure.length.toLocaleString()} sub="up, but being flagged" />
        <Stat label="Open flags" value={inv.openFlags.length.toLocaleString()} sub="undecided, still counting" />
        <Stat label="With evidence" value={inv.counts.withEvidence.toLocaleString()} />
        <Stat label="Office replies" value={inv.counts.replied.toLocaleString()} sub="right of reply exercised" />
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
          <article key={r.id} className="xtx-queue">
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

            <Restore id={r.id} />
          </article>
        ))
      )}

      <H>Close to going down</H>
      {underPressure.length === 0 ? (
        <p className="xtx-sub">
          Nothing published is carrying a live flag. This list is the warning the public site cannot
          give you: a report here is still up, and a flag on it is still counting.
        </p>
      ) : (
        <div className="xtx-scroll">
          <table>
            <thead>
              <tr><th>Report</th><th>Filed</th><th>Pressure</th><th className="num">Worst</th></tr>
            </thead>
            <tbody>
              {underPressure.map(r => (
                <tr key={r.id}>
                  <td>
                    <a href={`https://somossha.me/r/${r.id}`} rel="noreferrer noopener">
                      {show((r as unknown as Record<string, unknown>).subject)}
                    </a>
                    <div className="xtx-sub">{r.id}</div>
                  </td>
                  <td>{when(r.created_at)}</td>
                  <td>
                    <span style={{ display: 'inline-flex', gap: 4, flexWrap: 'wrap' }}>
                      {r.pressure.map(p => (
                        <Chip key={p.reason}>{p.reason} {p.flaggers}/{p.threshold}</Chip>
                      ))}
                    </span>
                  </td>
                  <td className="num">{Math.round(pressureOf(r) * 100)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <H right={<span className="xtx-sub">{inv.reports.length.toLocaleString()} rows</span>}>
        Everything filed
      </H>
      {inv.error && (
        <p className="xtx-card" style={{ borderColor: 'var(--color-brand)' }}>{inv.error}</p>
      )}
      {inv.reports.length === 0
        ? <p className="xtx-sub">No reports yet.</p>
        : <ReportsTable rows={inv.reports} />}
    </>
  )
}
