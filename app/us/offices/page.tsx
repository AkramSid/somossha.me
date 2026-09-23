import type { Metadata } from 'next'
import { US_BRANCHES, usChildrenOf, usOfficesInBranch } from '@/lib/registry/us-offices'

/**
 * The US office directory, cut from the BD offices page (`app/[lang]/offices/
 * page.tsx`) but without the transparency index (which reads the BD reports
 * table) — no DB totals exist for US offices yet, and inventing a score with
 * zero data would be a lie. When the US report form ships, this page gains
 * the same per-office numbers and a transparency index over them.
 */
export const metadata: Metadata = {
  title: 'US offices — directory',
  description: 'Federal, state and local offices a report can name, by branch.',
}

export const revalidate = 3600

export default function UsOfficesPage() {
  return (
    <main className="shell py-12">
      <h1 className="text-3xl">US offices</h1>
      <p className="mt-3 max-w-3xl text-ink-soft">
        The agencies a report can be filed against, by branch. A report names
        the office; the office carries its own branch, so any chart can roll
        up without the reporter having to know the department chart.
      </p>

      {US_BRANCHES.map(b => {
        const offices = usOfficesInBranch(b.id)
        return (
          <section key={b.id} className="mt-14">
            <h2 className="text-2xl">{b.en}</h2>
            <p className="mt-1 mb-5 text-sm text-ink-mute">{b.blurbEn}</p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {offices.map(o => {
                const kids = usChildrenOf(o.id)
                return (
                  <article key={o.id} className="border border-line p-4">
                    <h3 className="text-sm font-semibold text-ink">{o.en}</h3>
                    <p className="mt-1 mb-0 text-xs text-ink-mute">
                      {o.kind}{kids.length ? ` · ${kids.length} bureau${kids.length === 1 ? '' : 's'}` : ''}
                    </p>
                  </article>
                )
              })}
            </div>
          </section>
        )
      })}

      <p className="mt-14 border-t border-line pt-6 text-sm text-ink-mute">
        Branch totals and a transparency index over US offices land with the US
        report form, which is the next milestone.
      </p>
    </main>
  )
}
