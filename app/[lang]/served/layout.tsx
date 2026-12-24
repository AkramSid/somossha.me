import type { Metadata } from 'next'
import { isLang, strings, type Lang } from '@/lib/i18n'
import { pageMeta } from '@/lib/seo'

/**
 * Metadata only. `page.tsx` here is a client component and cannot export any,
 * which is why this route carried the site's generic title until now.
 *
 * The positive path, and the denominator under every rate on the site. It has
 * to be findable on its own terms: somebody who had a good visit is not
 * searching for a complaints ledger.
 *
 * Both strings already exist for both languages, so there is nothing new to
 * write and nothing that can drift out of translation.
 */
export async function generateMetadata(
  { params }: { params: Promise<{ lang: string }> },
): Promise<Metadata> {
  const { lang: raw } = await params
  const lang: Lang = isLang(raw) ? raw : 'bn'
  const s = strings(lang)
  return pageMeta(lang, '/served', `${s.served.title} | ${s.brand.name}`, s.served.lead)
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
