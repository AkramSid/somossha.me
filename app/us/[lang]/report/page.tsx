import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { isUsLang, path, strings, type UsLang } from '@/lib/us-i18n'

/**
 * The US report form does not exist yet.
 *
 * The Bangladesh form writes into a schema that requires a division, a
 * district and a BD office id; the US migrations (0030-0032) added
 * `country`, a US state (0031) and a US county (0032), but the form itself
 * still resolves offices and places from the BD registries. Filing a US
 * report through that form would put a New Jersey counter into a Bangladesh
 * district. So this page states the promise and stays out of the way until
 * the US form ships.
 */
export const revalidate = 3600

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang: raw } = await params
  const lang: UsLang = isUsLang(raw) ? raw : 'en'
  const s = strings(lang)
  return { title: `${s.report.title} | ${s.brand.name}`, robots: { index: true, follow: true } }
}

export default async function UsReportPlaceholder({ params }: { params: Promise<{ lang: string }> }) {
  const { lang: raw } = await params
  if (!isUsLang(raw)) notFound()
  const lang: UsLang = raw
  const s = strings(lang)
  const p = (href: string) => path(lang, href)

  return (
    <main className="shell py-12">
      <div className="mx-auto max-w-2xl">
        <h1 className="text-3xl">{s.report.title}</h1>
        <p className="mt-4 leading-relaxed text-ink-soft">{s.report.lead}</p>

        <section className="mt-8 border border-line bg-paper-dim p-6">
          <p className="mb-0 leading-relaxed text-ink-soft">{s.report.untilThen}</p>
          <Link
            href={p('/fee')}
            className="mt-4 inline-block bg-brand px-5 py-3 font-medium text-white transition hover:bg-brand-deep"
          >
            {s.report.cta}
          </Link>
        </section>
      </div>
    </main>
  )
}
