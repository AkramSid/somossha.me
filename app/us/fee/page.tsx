import type { Metadata } from 'next'
import Link from 'next/link'
import { US_SERVICES } from '@/lib/registry/us-charter'

/**
 * The index of official US fees and timelines. Same layout as the BD fee
 * index (`app/[lang]/fee/page.tsx`) — search is the distribution plan for
 * both, so both have to be crawlable, light, and useful at zero reports.
 */
export const metadata: Metadata = {
  title: 'Official US fees & timelines',
  description: 'What federal services are supposed to cost and how long they are supposed to take, from the government sources.',
}

export const revalidate = 3600

export default function UsFeeIndex() {
  return (
    <main className="mx-auto max-w-3xl px-5 py-14 sm:px-6">
      <h1 className="text-3xl">Official fees &amp; timelines</h1>
      <p className="mt-4 max-w-2xl leading-relaxed text-ink-soft">
        What a US government service is supposed to cost and how long it is
        supposed to take, taken from the office&rsquo;s own published figures.
        Every number carries its source and the source&rsquo;s own date.
      </p>

      <ul className="mt-10 space-y-4">
        {US_SERVICES.map(svc => (
          <li key={svc.id}>
            <Link
              href={`/us/fee/${svc.id}`}
              className="block border border-line p-6 transition hover:border-brand"
            >
              <h2 className="text-xl font-semibold tracking-tight text-ink">{svc.en}</h2>
              <p className="mt-2 mb-0 text-sm leading-relaxed text-ink-soft">{svc.leadEn}</p>
              <p className="tnum mt-3 mb-0 text-sm text-brand">{svc.daysEn}</p>
            </Link>
          </li>
        ))}
      </ul>

      <section className="mt-12 border-l-2 border-brand pl-5">
        <h2 className="text-lg font-semibold tracking-tight">Why publish the official number</h2>
        <p className="mt-2 mb-0 text-sm leading-relaxed text-ink-soft">
          A citizen who does not know the real fee cannot tell overcharge from
          the printed price. Publishing the official figure first, with its
          source, is what makes the gap a citizen reports meaningful rather
          than a guess.
        </p>
      </section>
    </main>
  )
}
