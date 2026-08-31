import { loadReports } from '@/lib/model/admin-reports'
import { loadMail } from '@/lib/model/admin-mail'
import { loadAdminStats } from '@/lib/model/admin-stats'
import { H } from '../../ui/bits'

export const dynamic = 'force-dynamic'

/**
 * Every dataset behind this dashboard, as a file.
 *
 * PLAIN ANCHORS TO A SERVER ROUTE, the same construction as the public CSV
 * exports: a reader who never exports pays nothing for the export, and nothing
 * here needs JavaScript to work. UTF-8 with a BOM and CRLF, because without the
 * BOM Excel reads Bangla as Windows-1252 and turns most of these files into
 * mojibake.
 *
 * These are NOT the public /data/[set] exports. They carry pulled reports, flag
 * notes and government addresses, so they sit behind the session.
 */
export default async function DataPage() {
  const [inv, mail, stats] = await Promise.all([loadReports(), loadMail(), loadAdminStats()])

  const sets = [
    { set: 'reports', label: 'Reports', rows: inv.counts.total,
      what: 'Every report, all columns, pulled ones included, with what is holding each one down. No reporter contact: those two columns are never selected.' },
    { set: 'flags', label: 'Flags', rows: inv.reports.reduce((n, r) => n + r.flags.length, 0),
      what: 'Every flag, its reason, its note, its threshold and the decision taken on it. The flagger hash is deliberately left out.' },
    { set: 'offices', label: 'Offices', rows: mail.offices.length,
      what: 'All 509 upazilas: address, when it was written to, and the delivery state read from the provider.' },
    { set: 'mail', label: 'Mail', rows: mail.all.length,
      what: 'Every message sent from somossha.me with its last event. Opens and replies are blank because neither is collected.' },
    { set: 'traffic', label: 'Traffic', rows: stats.visitors.full.length,
      what: 'Visitors and pageviews per day, the whole series.' },
  ]

  return (
    <>
      <H>Exports</H>
      <p className="xtx-sub" style={{ maxWidth: '70ch', marginBottom: 14 }}>
        Each file is generated at the moment you click it, never cached. Opened in a spreadsheet they
        read as UTF-8 with the source and retrieval date in three comment lines above the header.
      </p>

      <div className="xtx-scroll">
        <table>
          <thead><tr><th>Set</th><th className="num">Rows</th><th>What is in it</th><th /></tr></thead>
          <tbody>
            {sets.map(s => (
              <tr key={s.set}>
                <td><strong>{s.label}</strong></td>
                <td className="num">{s.rows.toLocaleString()}</td>
                <td style={{ maxWidth: '52ch' }}>{s.what}</td>
                <td><a href={`/export/${s.set}`} className="xtx-chip">Download CSV</a></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
