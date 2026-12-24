import type { Metadata } from 'next'
import { isLang, strings, type Lang } from '@/lib/i18n'
import { pageMeta } from '@/lib/seo'

/**
 * Metadata only. `page.tsx` here is a client component and cannot export any,
 * which is why this route carried the site's generic title until now.
 *
 * The page every other page is trying to send a reader to, so a wrong title
 * here is more expensive than anywhere else.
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
  return pageMeta(lang, '/report', `${s.form.title} | ${s.brand.name}`, s.form.lead)
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
