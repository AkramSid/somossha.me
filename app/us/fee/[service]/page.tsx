import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { US_SERVICES, usServiceById } from '@/lib/registry/us-charter'

/**
 * One US service: what it officially costs, how long it officially takes, who
 * says so, and then the only question this project actually wants answered.
 *
 * The order is the whole point, inherited from the BD fee page: the figure the
 * visitor came for is complete, with its source, before anything is asked of
 * them, and the report ask is last and small.
 *
 * The CTA carries `?src=us-fee-<id>` so the funnel can say which US service
 * brought a reporter. The BD funnel counts `quick` opens; the US side reuses
 * the same stages. The full report form is still Bangladesh-shaped (division,
 * district, office lookups), so for now the CTA goes to the report page that
 * exists: the BD one would be wrong for a US reader, and a U.S. report needs
 * its own form before any CTA here means anything. That form is the next
 * milestone.
 */

export const revalidate = 3600

export function generateStaticParams() {
  return US_SERVICES.map(s => ({ service: s.id }))
}

export async function generateMetadata(
  { params }: { params: Promise<{ service: string }> },
): Promise<Metadata> {
  const { service } = await params
  const svc = usServiceById(service)
  if (!svc) return {}
  return {
    title: `${svc.en} — official fee & time`,
    description: svc.leadEn,
  }
}

export default async function UsFeeServicePage(
  { params }: { params: Promise<{ service: string }> },
) {
  const { service } = await params
  const svc = usServiceById(service)
  if (!svc) notFound()

  const faq = svc.rows.map(r => ({
    '@type': 'Question',
    name: `What is the official fee for ${r.en.toLowerCase()}?`,
    acceptedAnswer: { '@type': 'Answer', text: r.feeEn },
  }))
  const ld = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faq,
  })

  return (
    <main className="mx-auto max-w-3xl px-5 py-14 sm:px-6">
      <p className="mb-3 text-sm">
        <Link href="/us/fee" className="text-ink-mute underline hover:text-brand">Official fees & timelines</Link>
      </p>
      <h1 className="text-3xl">{svc.en}</h1>
      <p className="mt-3 max-w-2xl leading-relaxed text-ink-soft">{svc.leadEn}</p>

      <section className="mt-8 border border-brand/30 bg-brand-tint px-6 py-5">
        <h2 className="text-sm font-semibold tracking-wide text-ink-mute uppercase">Official timeline</h2>
        <p className="tnum mt-2 mb-0 text-xl font-bold text-brand">{svc.daysEn}</p>
        {svc.daysNoteEn && <p className="mt-3 mb-0 text-sm leading-relaxed text-ink-soft">{svc.daysNoteEn}</p>}
      </section>

      <section className="mt-10">
        <h2 className="text-xl">Official fees</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-line-firm/40 text-left">
                <th className="py-2.5 pr-4 font-semibold text-ink-soft">What you pay for</th>
                <th className="py-2.5 text-right font-semibold text-ink-soft">Fee</th>
              </tr>
            </thead>
            <tbody>
              {svc.rows.map((r, i) => (
                <tr key={i} className="border-b border-line">
                  <td className="py-2.5 pr-4 text-ink-soft">{r.en}</td>
                  <td className="tnum py-2.5 text-right font-medium whitespace-nowrap text-ink">{r.feeEn}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {svc.caveatEn && (
        <section className="mt-8 border-l-2 border-brand pl-5">
          <h2 className="text-sm font-semibold tracking-wide text-ink-mute uppercase">Caveat</h2>
          <p className="mt-2 mb-0 text-sm leading-relaxed text-ink-soft">{svc.caveatEn}</p>
        </section>
      )}

      <section className="mt-8 border-t border-line pt-5 text-sm">
        <h2 className="text-sm font-semibold tracking-wide text-ink-mute uppercase">Source</h2>
        <p className="mt-2 mb-0 leading-relaxed text-ink-soft">{svc.source.en}</p>
        <p className="mt-1 mb-0 text-xs text-ink-mute">{svc.source.dateEn}</p>
        <p className="mt-2 mb-0">
          <a href={svc.source.url} rel="nofollow noopener noreferrer" target="_blank" className="text-brand underline">
            Open the government source
          </a>
        </p>
      </section>

      <section className="mt-12 border border-line bg-paper-dim p-6 sm:p-8">
        <h2 className="text-2xl">Did the real number match?</h2>
        <p className="mt-3 leading-relaxed text-ink-soft">
          This page publishes the official figure. If you were charged more — or kept waiting
          long past the published timeline — that gap is exactly what this ledger records.
          The US report form is the next milestone; it replaces this placeholder when it ships.
        </p>
        <Link
          href="/us/report?src=us-fee-note"
          className="mt-5 inline-block bg-brand px-6 py-3.5 font-medium text-white transition hover:bg-brand-deep"
        >
          Report the real number
        </Link>
      </section>

      <nav className="mt-12 border-t border-line pt-6">
        <h2 className="text-sm font-semibold tracking-wide text-ink-mute uppercase">Other official fees</h2>
        <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
          {US_SERVICES.filter(o => o.id !== svc.id).map(o => (
            <li key={o.id}>
              <Link href={`/us/fee/${o.id}`} className="text-ink-soft underline hover:text-brand">{o.en}</Link>
            </li>
          ))}
        </ul>
      </nav>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld }} />
    </main>
  )
}