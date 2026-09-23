import type { Metadata } from 'next'
import Link from 'next/link'

/**
 * The US report form does not exist yet.
 *
 * The Bangladesh form writes into a schema that requires a division, a
 * district and a BD office id; the US migration (0030) added `country` but the
 * form itself still resolves offices and places from the BD registries. Filing
 * a US report through that form would put a New Jersey counter into a
 * Bangladesh district. So this page states the promise and stays out of the
 * way until the US form ships.
 *
 * The visitor arriving here from a fee page has just read the official number;
 * the honest ask in the meantime is to read more of the charter. The permanent
 * ask — the report itself — is the next milestone.
 */
export const metadata: Metadata = {
  title: 'Report — US edition',
  robots: { index: true, follow: true },
}

export default function UsReportPlaceholder() {
  return (
    <main className="us-shell">
      <h1>Report — US edition</h1>
      <p className="soft">
        The US report form is the next milestone in this build. When it ships,
        it will accept a federal or state office, one figure, and the gap
        between what a government service was supposed to cost and what you paid
        — the same two numbers the Bangladesh form records, in dollars.
      </p>
      <p className="soft">
        Until then, the official-fee pages are the useful part of the US edge:
        <Link href="/us/fee" className="text-brand underline"> browse the US fee charter</Link>.
      </p>
    </main>
  )
}