import type { Metadata } from 'next'
import Link from 'next/link'
import { US_SERVICES } from '@/lib/registry/us-charter'

/**
 * The index of official US fees and timelines. Same reasoning as the BD fee
 * index: search is the distribution plan, the page has to be crawlable and
 * light, and it is useful at zero reports.
 */
export const metadata: Metadata = {
  title: 'Official US fees & timelines',
  description: 'What federal services are supposed to cost and how long they are supposed to take, from the government sources.',
}

export const revalidate = 3600

export default function UsFeeIndex() {
  return (
    <main className="us-shell">
      <h1>Official fees & timelines</h1>
      <p className="lead">
        What a US government service is supposed to cost and how long it is
        supposed to take, taken from the office&rsquo;s own published figures.
        Every number carries its source and the source&rsquo;s own date.
      </p>

      <ul className="fee-list">
        {US_SERVICES.map(svc => (
          <li key={svc.id}>
            <Link href={`/us/fee/${svc.id}`}>
              {svc.en}
              <small>{svc.daysEn}</small>
            </Link>
          </li>
        ))}
      </ul>

      <p className="note">
        The last time you paid more than this, or waited longer than this — that
        gap is a report. The US report form is the next milestone.
      </p>
    </main>
  )
}