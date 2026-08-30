import type { Metadata } from 'next'
import { isLang, path, strings, type Lang } from '@/lib/i18n'

/**
 * Metadata only. `page.tsx` here is a client component and cannot export any,
 * which is why this route carried the site's generic title until now.
 *
 * Corrections come from people who stood at the counter, not from whoever
 * built the registry, so this page has to be reachable by search.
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
  return {
    title: `${s.suggest.title} | ${s.brand.name}`,
    description: s.suggest.lead,
    alternates: {
      canonical: path(lang, '/suggest'),
      languages: { 'bn-BD': '/suggest', en: '/en/suggest' },
    },
  }
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
