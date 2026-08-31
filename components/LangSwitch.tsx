'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { swapPath, strings, type Lang } from '@/lib/i18n'

/**
 * Switches language while staying on the same page.
 *
 * A switcher that dumps the reader on the homepage is the usual version of this
 * and it is the wrong one: someone reading a specific report in Bangla wants
 * that report in English, not the front page.
 */
export default function LangSwitch({ lang }: { lang: Lang }) {
  const pathname = usePathname() ?? '/'
  return (
    <Link
      href={swapPath(lang, pathname)}
      hrefLang={lang === 'bn' ? 'en' : 'bn'}
      className="rounded-surface border border-line px-2.5 py-1.5 text-xs font-medium text-ink-soft transition hover:border-brand hover:text-brand"
    >
      {strings(lang).nav.switchTo}
    </Link>
  )
}
