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
/**
 * Print the sheet under the RECORD'S address, not this route's.
 *
 * Chrome stamps the page's own URL into the footer of every sheet it prints, so
 * a document whose whole purpose is to be verifiable was going out footed with
 * `somossha.me/r/c861c4/print`. That address is noindex, it is a rendering of
 * the record rather than the record, and an officer who types it lands on a
 * print view instead of the page that carries the office's reply and any later
 * corroboration. The footer is the browser's furniture and there is no API to
 * suppress it, but there is one to change what it says.
 *
 * `replaceState` rewrites only what the address bar shows. No navigation
 * happens, nothing re-renders, and the entry is put back the moment printing
 * ends, so the tab's history and a reload both behave exactly as before.
 *
 * The path is derived rather than passed in, because both print documents (a
 * report and a petition) live one segment below the thing they print.
 */
function printAsReport() {
  const here = window.location.pathname + window.location.search
  const canonical = window.location.pathname.replace(/\/print\/?$/, '')
  const moved = canonical !== window.location.pathname

  // Guarded, because Chrome fires `afterprint` AND returns from print(); this
  // must not put the address back twice or, worse, on a later unrelated print.
  let done = false
  const restore = () => {
    if (done) return
    done = true
    window.removeEventListener('afterprint', restore)
    if (moved) window.history.replaceState(null, '', here)
  }

  if (moved) window.history.replaceState(null, '', canonical)
  window.addEventListener('afterprint', restore)
  try {
    window.print()
  } finally {
    restore()
  }
}

export default function PrintButton() {
  const raw = String(useParams()?.lang ?? 'bn')
  const lang: Lang = isLang(raw) ? raw : 'bn'
  const s = strings(lang)
  return (
    <div className="rounded-surface no-print mb-6 flex items-center gap-3 border border-line bg-paper-dim px-4 py-3">
      <button
        onClick={printAsReport}
        className="rounded-surface bg-brand px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-deep"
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
