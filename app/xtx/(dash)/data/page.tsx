import { loadReports } from '@/lib/model/admin-reports'
import { loadMail } from '@/lib/model/admin-mail'
import { loadAdminStats } from '@/lib/model/admin-stats'
import { H, Stat } from '../../ui/bits'

export const dynamic = 'force-dynamic'

/**
 * Every dataset behind this dashboard, as a file.
 *
 * PLAIN ANCHORS TO A SERVER ROUTE, the same construction as the public CSV
 * exports: a reader who never exports pays nothing for the export, and nothing
 * here needs JavaScript to work. That is also why this page did not become a
 * client component when the rest of the dashboard did -- there is no state to
 * hold, and a download button that needs a hydrated bundle to work is worse
 * than a link.
 *
 * These are NOT the public /data/[set] exports. They carry pulled reports, flag
 * notes and government addresses, so they sit behind the session.
 *
 * EACH CARD SAYS WHAT IS MISSING FROM IT. A CSV is the form these figures leave
 * in, and the omissions are the part somebody downstream cannot see for
 * themselves: `reports.csv` has no reporter contact and never will, and
 * `mail.csv` has an empty opened column because nothing was ever collected, not
 * because nobody opened anything.
 */
export default async function DataPage() {
  const [inv, mail, stats] = await Promise.all([loadReports(), loadMail(), loadAdminStats()])

  const sets = [
    {
      set: 'reports', label: 'Reports', rows: inv.counts.total,
      what: 'Every report, all columns, pulled ones included, with what is holding each one down.',
      not: 'No reporter contact: contact_hash and contact_sealed are never selected into this process, let alone written to a file.',
    },
    {
      set: 'flags', label: 'Flags', rows: inv.reports.reduce((n, r) => n + r.flags.length, 0),
      what: 'Every flag, its reason, its note, its threshold and the decision taken on it.',
      not: 'No flagger hash. It is the only thing linking a flag to a person and it stays in the database.',
    },
    {
      set: 'offices', label: 'Offices', rows: mail.offices.length,
      what: 'All 509 upazilas: address, when it was written to, and the delivery state read from the provider.',
      not: 'Opened and replied are blank columns, not zeroes. Neither is collected.',
    },
    {
      set: 'mail', label: 'Mail', rows: mail.all.length,
      what: 'Every message sent from somossha.me with its last event.',
      not: 'Only this domain. The provider account also holds another project, whose recipients never reach this file.',
    },
    {
      set: 'traffic', label: 'Traffic', rows: stats.visitors.full.length,
      what: 'Visitors and pageviews per day, the whole series, one row per day.',
      not: 'No visitor rows. The per-visitor hash rotates daily and is never exported; a day is the finest grain this file has.',
    },
  ]

  const total = sets.reduce((n, s) => n + s.rows, 0)

  return (
    <>
      <H>Exports</H>
      <div className="xtx-grid">
        <Stat label="Datasets" value={sets.length.toLocaleString()} />
        <Stat label="Rows in all" value={total.toLocaleString()} sub="across every file" />
        <Stat label="Cached" value="never" sub="generated on the click" />
      </div>

      <p className="xtx-sub" style={{ maxWidth: '70ch', margin: '14px 0 16px' }}>
        Each file is generated at the moment you click it, never cached. Opened in a spreadsheet they
        read as UTF-8 with the source and retrieval date in three comment lines above the header. The
        BOM is deliberate: without it Excel reads Bangla as Windows-1252 and turns most of these files
        into mojibake.
      </p>

      <div className="xtx-sets">
        {sets.map(s => (
          <section key={s.set} className="xtx-set">
            <div className="xtx-set-head">
              <strong>{s.label}</strong>
              <span className="xtx-sub">{s.rows.toLocaleString()} rows</span>
            </div>
            <p>{s.what}</p>
            <p className="xtx-not"><strong>Not in it.</strong> {s.not}</p>
            <a href={`/export/${s.set}`} className="xtx-dl" download>Download CSV</a>
          </section>
        ))}
      </div>
    </>
  )
}
