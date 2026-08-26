'use client'

import { useParams } from 'next/navigation'
import { isLang, strings, type Lang } from '@/lib/i18n'

/**
 * Screen-only. `.no-print` removes it from the printed page and the PDF.
 *
 * The document below stays in Bangla in both languages, deliberately. It is an
 * আবেদনপত্র handed across a desk to a Bangladeshi officer, and an English one
 * would be less likely to be accepted, not more. English readers get a line
 * saying so rather than a silently Bangla page.
 */
export default function PrintButton() {
  const raw = String(useParams()?.lang ?? 'bn')
  const lang: Lang = isLang(raw) ? raw : 'bn'
  const s = strings(lang)
  return (
    <div className="no-print mb-6 flex items-center gap-3 rounded-md border border-line bg-paper-dim px-4 py-3">
      <button
        onClick={() => window.print()}
        className="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-deep"
      >
        {s.print.button}
      </button>
      <p className="mb-0 text-xs text-ink-mute">
        {s.print.hint}
        {lang === 'en' && <><br />{s.print.bnOnly}</>}
      </p>
    </div>
  )
}
