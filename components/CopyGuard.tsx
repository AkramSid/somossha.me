'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'

/**
 * Discourages casual copying of report content.
 *
 * BE CLEAR ABOUT WHAT THIS IS. It is friction, not a control. View Source, curl,
 * the browser's reader mode, a screen reader, or a phone camera all defeat it in
 * seconds, and anything the server sends can be read. Nothing client-side can
 * prevent copying; the only real protections are the ones already in place:
 * evidence watermarks, published SHA-256 hashes, and the QR provenance trail.
 *
 * What it does buy is that lifting a block of text is no longer a thoughtless
 * gesture, which is the actual request.
 *
 * THREE EXEMPTIONS, all load-bearing:
 *
 *  - Form fields stay fully selectable. Blocking copy inside a textarea would
 *    stop a reporter drafting elsewhere and pasting in, or copying their own
 *    report id off the confirmation screen. That is the one interaction the site
 *    cannot afford to break.
 *  - The print routes are exempt entirely. The evidence PDF is produced by the
 *    browser's own print engine, and interfering there breaks the document a
 *    citizen carries to a government office.
 *  - Printing is never blocked anywhere, for the same reason.
 *
 * Selection is suppressed via CSS rather than by cancelling selectstart, so
 * assistive technology can still read the page: screen readers do not use the
 * selection API.
 */

const FIELD = 'input, textarea, select, [contenteditable="true"]'

export default function CopyGuard() {
  const pathname = usePathname() ?? '/'
  // The filing documents must stay printable and selectable.
  const exempt = pathname.includes('/print')

  useEffect(() => {
    if (exempt) return

    const inField = (t: EventTarget | null) =>
      t instanceof Element && !!t.closest(FIELD)

    const block = (e: Event) => {
      if (inField(e.target)) return
      e.preventDefault()
    }

    // Images are the evidence; dragging one out is the easiest lift of all.
    const noDrag = (e: DragEvent) => {
      if (e.target instanceof HTMLImageElement) e.preventDefault()
    }

    const keys = (e: KeyboardEvent) => {
      if (inField(e.target)) return
      const k = e.key.toLowerCase()
      const mod = e.ctrlKey || e.metaKey
      // Ctrl/Cmd + C, X, A, S. NOT P: printing stays available everywhere,
      // because the evidence PDF depends on it.
      if (mod && ['c', 'x', 'a', 's'].includes(k)) e.preventDefault()
    }

    document.addEventListener('copy', block)
    document.addEventListener('cut', block)
    document.addEventListener('contextmenu', block)
    document.addEventListener('dragstart', noDrag)
    document.addEventListener('keydown', keys)

    document.body.dataset.copyGuard = 'on'

    return () => {
      document.removeEventListener('copy', block)
      document.removeEventListener('cut', block)
      document.removeEventListener('contextmenu', block)
      document.removeEventListener('dragstart', noDrag)
      document.removeEventListener('keydown', keys)
      delete document.body.dataset.copyGuard
    }
  }, [exempt])

  return null
}
