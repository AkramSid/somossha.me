import type { Metadata } from 'next'
import { isLang, strings, type Lang } from '@/lib/i18n'
import { pageMeta } from '@/lib/seo'

/** Metadata only. The page is a client component and cannot export its own. */
export async function generateMetadata(
  { params }: { params: Promise<{ lang: string }> },
): Promise<Metadata> {
  const { lang: raw } = await params
  const lang: Lang = isLang(raw) ? raw : 'bn'
  const s = strings(lang)
  return pageMeta(lang, '/report/quick', `${s.quick.title} | ${s.brand.name}`, s.quick.lead)
}

export default function QuickLayout({ children }: { children: React.ReactNode }) {
  return children
}
