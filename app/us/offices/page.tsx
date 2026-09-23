import type { Metadata } from 'next'
import { US_BRANCHES, usChildrenOf, usOfficesInBranch } from '@/lib/registry/us-offices'

/**
 * The US office directory, cut from the BD offices page but without the
 * transparency index (which reads the BD reports table) — no DB totals exist
 * for US offices yet, and inventing a score with zero data would be a lie.
 * When the US report form ships, this page gains the same per-office numbers
 * and a transparency index over them.
 */
export const metadata: Metadata = {
  title: 'US offices — directory',
  description: 'Federal, state and local offices a report can name, by branch.',
}

export const revalidate = 3600

export default function UsOfficesPage() {
  return (
    <main className="us-shell">
      <h1>US offices</h1>
      <p className="lead">
        The agencies a report can be filed against, by branch. A report names
        the office; the office carries its own branch, so any chart can roll up
        without the reporter having to know the department chart.
      </p>

      {US_BRANCHES.map(b => {
        const offices = usOfficesInBranch(b.id)
        return (
          <section key={b.id}>
            <h2>{b.en}</h2>
            <p className="soft" style={{ marginTop: '-0.25rem' }}>{b.blurbEn}</p>
            <div className="cards" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(14rem, 1fr))', marginTop: 0 }}>
              {offices.map(o => {
                const kids = usChildrenOf(o.id)
                return (
                  <div key={o.id} className="card">
                    <strong>{o.en}</strong>
                    <span>{o.kind}{kids.length ? ` · ${kids.length} bureau${kids.length === 1 ? '' : 's'}` : ''}</span>
                  </div>
                )
              })}
            </div>
          </section>
        )
      })}

      <p className="note">
        Branch totals and a transparency index over US offices land with the US
        report form, which is the next milestone.
      </p>
    </main>
  )
}