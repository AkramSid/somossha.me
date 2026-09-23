import Link from 'next/link'
import { notFound } from 'next/navigation'
import { isUsLang, path, strings, type UsLang } from '@/lib/us-i18n'
import { US_SERVICES } from '@/lib/registry/us-charter'

/**
 * The index of official US fees and timelines. Same layout as the BD fee
 * index — search is the distribution plan for both, so both have to be
 * crawlable, light, and useful at zero reports.
 */
export const revalidate = 3600

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  const { lang: raw } = await params
  const lang: UsLang = isUsLang(raw) ? raw : 'en'
  const s = strings(lang)
  return { title: s.fee.indexTitle, description: s.fee.indexLead }
}

export default async function UsFeeIndex({ params }: { params: Promise<{ lang: string }> }) {
  const { lang: raw } = await params
  if (!isUsLang(raw)) notFound()
  const lang: UsLang = raw
  const s = strings(lang)
  const p = (href: string) => path(lang, href)

  return (
    <main className="mx-auto max-w-3xl px-5 py-14 sm:px-6">
      <h1 className="text-3xl">{s.fee.indexTitle}</h1>
      <p className="mt-4 max-w-2xl leading-relaxed text-ink-soft">{s.fee.indexLead}</p>

      <ul className="mt-10 space-y-4">
        {US_SERVICES.map(svc => (
          <li key={svc.id}>
            <Link
              href={p(`/fee/${svc.id}`)}
              className="block border border-line p-6 transition hover:border-brand"
            >
              <h2 className="text-xl font-semibold tracking-tight text-ink">
                {lang === 'es' ? svc.es : svc.en}
              </h2>
              <p className="mt-2 mb-0 text-sm leading-relaxed text-ink-soft">
                {lang === 'es' ? svc.leadEs : svc.leadEn}
              </p>
              <p className="tnum mt-3 mb-0 text-sm text-brand">
                {lang === 'es' ? svc.daysEs : svc.daysEn}
              </p>
            </Link>
          </li>
        ))}
      </ul>

      <section className="mt-12 border-l-2 border-brand pl-5">
        <h2 className="text-lg font-semibold tracking-tight">{s.fee.whyTitle}</h2>
        <p className="mt-2 mb-0 text-sm leading-relaxed text-ink-soft">{s.fee.whyBody}</p>
      </section>
    </main>
  )
}
