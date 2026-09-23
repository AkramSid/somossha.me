import type { Metadata } from 'next'
import Link from 'next/link'

/**
 * The US report form does not exist yet.
 *
 * The Bangladesh form writes into a schema that requires a division, a
 * district and a BD office id; the US migration (0030-0032) added `country`,
 * a US state (0031) and a US county (0032), but the form itself still
 * resolves offices and places from the BD registries. Filing a US report
 * through that form would put a New Jersey counter into a Bangladesh
 * district. So this page states the promise and stays out of the way until
 * the US form ships.
 *
 * The visitor arriving here from a fee page has just read the official
 * number; the honest ask in the meantime is to read more of the charter. The
 * permanent ask, the report itself, is the next milestone.
 */
export const metadata: Metadata = {
  title: 'Report — US edition',
  robots: { index: true, follow: true },
}

export default function UsReportPlaceholder() {
  return (
    <main className="shell py-12">
      <div className="mx-auto max-w-2xl">
        <h1 className="text-3xl">Report — US edition</h1>
        <p className="mt-4 leading-relaxed text-ink-soft">
          The US report form is the next milestone in this build. When it
          ships, it will accept a federal or state office, one figure, and
          the gap between what a government service was supposed to cost and
          what you paid — the same two numbers the Bangladesh form records,
          in dollars.
        </p>

        <section className="mt-8 border border-line bg-paper-dim p-6">
          <p className="mb-0 leading-relaxed text-ink-soft">
            Until then, the official-fee pages are the useful part of the US
            edge.
          </p>
          <Link
            href="/us/fee"
            className="mt-4 inline-block bg-brand px-5 py-3 font-medium text-white transition hover:bg-brand-deep"
          >
            Browse the US fee charter
          </Link>
        </section>
      </div>
    </main>
  )
}
