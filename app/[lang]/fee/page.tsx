import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { isLang, path, strings, type Lang } from '@/lib/i18n'
import { pageMeta } from '@/lib/seo'
import { SERVICES } from '@/lib/registry/charter'

/**
 * The index of official fees and timelines.
 *
 * See the header of lib/registry/charter.ts for why this section exists: the
 * ledger is useless at zero rows, and this page is useful at zero rows, so it
 * is the only part of the site that can carry a first-time visitor. It answers
 * the question they arrived searching for and asks its own question second.
 *
 * Server-rendered and cached for an hour. It has to be crawlable, because
 * search is the entire distribution plan for it, and it has to be light,
 * because the people it is for are on metered connections.
 */
export const revalidate = 3600

export async function generateMetadata(
  { params }: { params: Promise<{ lang: string }> },
): Promise<Metadata> {
  const { lang: raw } = await params
  const lang: Lang = isLang(raw) ? raw : 'bn'
  const s = strings(lang)
  return pageMeta(lang, '/fee', `${s.fee.title} | ${s.brand.name}`, s.fee.lead)
}

export default async function FeeIndex({ params }: { params: Promise<{ lang: string }> }) {
  const { lang: raw } = await params
  if (!isLang(raw)) notFound()
  const lang: Lang = raw
  const s = strings(lang)
  const p = (href: string) => path(lang, href)

  return (
    <main className="mx-auto max-w-3xl px-5 py-14 sm:px-6">
      <h1 className="text-3xl">{s.fee.title}</h1>
      <p className="mt-4 max-w-2xl leading-relaxed text-ink-soft">{s.fee.lead}</p>

      <ul className="mt-10 space-y-4">
        {SERVICES.map(svc => (
          <li key={svc.id}>
            <Link
              href={p(`/fee/${svc.id}`)}
              className="block border border-line p-6 transition hover:border-brand"
            >
              <h2 className="text-xl font-semibold tracking-tight text-ink">
                {lang === 'bn' ? svc.bn : svc.en}
              </h2>
              <p className="mt-2 mb-0 text-sm leading-relaxed text-ink-soft">
                {lang === 'bn' ? svc.leadBn : svc.leadEn}
              </p>
              <p className="tnum mt-3 mb-0 text-sm text-brand">
                {lang === 'bn' ? svc.daysBn : svc.daysEn}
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
