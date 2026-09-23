import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { LANGS_US, isUsLang, path, strings, type UsLang } from '@/lib/us-i18n'
import { US_SERVICES, usServiceById } from '@/lib/registry/us-charter'

/**
 * One US service: what it officially costs, how long it officially takes, who
 * says so, and then the only question this project actually wants answered.
 * Same order as the BD fee page: the figure the visitor came for is complete,
 * with its source, before anything is asked of them.
 */
export const revalidate = 3600

export function generateStaticParams() {
  return LANGS_US.flatMap(lang => US_SERVICES.map(s => ({ lang, service: s.id })))
}

export async function generateMetadata(
  { params }: { params: Promise<{ lang: string; service: string }> },
): Promise<Metadata> {
  const { lang: raw, service } = await params
  const lang: UsLang = isUsLang(raw) ? raw : 'en'
  const svc = usServiceById(service)
  if (!svc) return {}
  const name = lang === 'es' ? svc.es : svc.en
  return {
    title: lang === 'es' ? `${name} — tarifa y plazo oficial` : `${name} — official fee & time`,
    description: lang === 'es' ? svc.leadEs : svc.leadEn,
  }
}

export default async function UsFeeServicePage(
  { params }: { params: Promise<{ lang: string; service: string }> },
) {
  const { lang: raw, service } = await params
  if (!isUsLang(raw)) notFound()
  const lang: UsLang = raw
  const s = strings(lang)
  const p = (href: string) => path(lang, href)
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

  const name = lang === 'es' ? svc.es : svc.en
  const lead = lang === 'es' ? svc.leadEs : svc.leadEn
  const days = lang === 'es' ? svc.daysEs : svc.daysEn
  const daysNote = lang === 'es' ? svc.daysNoteEs : svc.daysNoteEn
  const caveat = lang === 'es' ? svc.caveatEs : svc.caveatEn
  const sourceName = lang === 'es' ? svc.source.es : svc.source.en
  const sourceDate = lang === 'es' ? svc.source.dateEs : svc.source.dateEn

  return (
    <main className="mx-auto max-w-3xl px-5 py-14 sm:px-6">
      <p className="mb-3 text-sm">
        <Link href={p('/fee')} className="text-ink-mute underline hover:text-brand">{s.fee.back}</Link>
      </p>
      <h1 className="text-3xl">{name}</h1>
      <p className="mt-3 max-w-2xl leading-relaxed text-ink-soft">{lead}</p>

      <section className="mt-8 border border-brand/30 bg-brand-tint px-6 py-5">
        <h2 className="text-sm font-semibold tracking-wide text-ink-mute uppercase">{s.fee.officialTimeline}</h2>
        <p className="tnum mt-2 mb-0 text-xl font-bold text-brand">{days}</p>
        {daysNote && <p className="mt-3 mb-0 text-sm leading-relaxed text-ink-soft">{daysNote}</p>}
      </section>

      <section className="mt-10">
        <h2 className="text-xl">{s.fee.officialFees}</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-line-firm/40 text-left">
                <th className="py-2.5 pr-4 font-semibold text-ink-soft">{s.fee.whatYouPayFor}</th>
                <th className="py-2.5 text-right font-semibold text-ink-soft">{s.fee.feeCol}</th>
              </tr>
            </thead>
            <tbody>
              {svc.rows.map((r, i) => (
                <tr key={i} className="border-b border-line">
                  <td className="py-2.5 pr-4 text-ink-soft">{lang === 'es' ? r.es : r.en}</td>
                  <td className="tnum py-2.5 text-right font-medium whitespace-nowrap text-ink">
                    {lang === 'es' ? r.feeEs : r.feeEn}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {caveat && (
        <section className="mt-8 border-l-2 border-brand pl-5">
          <h2 className="text-sm font-semibold tracking-wide text-ink-mute uppercase">{s.fee.caveat}</h2>
          <p className="mt-2 mb-0 text-sm leading-relaxed text-ink-soft">{caveat}</p>
        </section>
      )}

      <section className="mt-8 border-t border-line pt-5 text-sm">
        <h2 className="text-sm font-semibold tracking-wide text-ink-mute uppercase">{s.fee.source}</h2>
        <p className="mt-2 mb-0 leading-relaxed text-ink-soft">{sourceName}</p>
        <p className="mt-1 mb-0 text-xs text-ink-mute">{sourceDate}</p>
        <p className="mt-2 mb-0">
          <a href={svc.source.url} rel="nofollow noopener noreferrer" target="_blank" className="text-brand underline">
            {s.fee.openSource}
          </a>
        </p>
      </section>

      <section className="mt-12 border border-line bg-paper-dim p-6 sm:p-8">
        <h2 className="text-2xl">{s.fee.didItMatchTitle}</h2>
        <p className="mt-3 leading-relaxed text-ink-soft">{s.fee.didItMatchBody}</p>
        <Link
          href={`${p('/report')}?src=us-fee-${svc.id}`}
          className="mt-5 inline-block bg-brand px-6 py-3.5 font-medium text-white transition hover:bg-brand-deep"
        >
          {s.fee.reportTheNumber}
        </Link>
      </section>

      <nav className="mt-12 border-t border-line pt-6">
        <h2 className="text-sm font-semibold tracking-wide text-ink-mute uppercase">{s.fee.otherFees}</h2>
        <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
          {US_SERVICES.filter(o => o.id !== svc.id).map(o => (
            <li key={o.id}>
              <Link href={p(`/fee/${o.id}`)} className="text-ink-soft underline hover:text-brand">
                {lang === 'es' ? o.es : o.en}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld }} />
    </main>
  )
}
