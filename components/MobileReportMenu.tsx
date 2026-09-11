'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { isLang, path, strings, type Lang } from '@/lib/i18n'
import { navLinks, type NavIcon } from '@/lib/nav'
import Portal from '@/components/Portal'

/**
 * The mobile nav, hung under the "রিপোর্ট করুন" button.
 *
 * Below `sm` this is the only nav: the header has no room for five links and a
 * second strip of them under the masthead repeated everything this panel
 * already holds. The list comes from `lib/nav.ts`, the same one the desktop
 * header and the footer read, so a destination cannot be added to one and
 * missed by another.
 */

const ICONS: Record<NavIcon, React.ReactNode> = {
  ledger: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6">
      <path d="M4 6h16M4 12h16M4 18h10" />
    </svg>
  ),
  data: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6">
      <circle cx="12" cy="12" r="10" />
      <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20M2 12h20" />
    </svg>
  ),
  // The index grid itself: rows of cells, some filled. Not a map pin, which
  // would promise a map the page does not draw.
  grid: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6">
      <rect x="3" y="3" width="18" height="18" rx="1" />
      <path d="M3 9h18M3 15h18M9 3v18M15 3v18" />
    </svg>
  ),
  // A public office: a building with a door, not a generic pin.
  offices: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6">
      <path d="M3 21h18M4 21V8l8-5 8 5v13" />
      <path d="M10 21v-5h4v5" />
      <path d="M8 11h.01M16 11h.01" />
    </svg>
  ),
  petitions: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6">
      <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
      <path d="M14 2v4a2 2 0 0 0 2 2h4" />
      <path d="M10 13h4M10 17h4M10 9h1" />
    </svg>
  ),
  fee: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6">
      <path d="M4 4h16v16H4z" />
      <path d="M8 9h8M8 13h8M8 17h4" />
    </svg>
  ),
  track: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6">
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  ),
  // A completed form, not a tick in a circle: this is "the counter did its job",
  // and a bare tick reads as approval of the office rather than a record of it.
  served: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6">
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z" />
      <path d="M14 3v5h5" />
      <path d="m9 14 2 2 4-4" />
    </svg>
  ),
}

export default function MobileReportMenu() {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const btnRef = useRef<HTMLButtonElement>(null)
  // Where the panel is pinned, measured off the trigger. See the note on the
  // portal below for why it cannot simply be positioned against it in the DOM.
  const [at, setAt] = useState({ top: 56, right: 16 })
  const raw = String(useParams()?.lang ?? 'bn')
  const lang: Lang = isLang(raw) ? raw : 'bn'
  const s = strings(lang)
  const p = (href: string) => path(lang, href)

  // Pin the panel under the trigger, and keep it there. The header is sticky,
  // so this rarely changes, but a rotation or a URL-bar collapse moves it.
  useEffect(() => {
    if (!open) return
    const place = () => {
      const r = btnRef.current?.getBoundingClientRect()
      if (!r) return
      const next = { top: Math.round(r.bottom + 8), right: Math.round(Math.max(8, window.innerWidth - r.right)) }
      // Only on a real move. The header is sticky, so scrolling does not shift
      // the trigger at all, and setting state unconditionally here re-rendered
      // the whole menu on every scroll event for no change in the output.
      setAt(prev => (prev.top === next.top && prev.right === next.right ? prev : next))
    }
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, { passive: true })
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place)
    }
  }, [open])

  // Close on outside click
  useEffect(() => {
    if (!open) return
    function onDown(e: MouseEvent) {
      // Two nodes now, in two places in the document: the trigger, and the
      // panel that no longer lives inside it.
      const t = e.target as Node
      if (rootRef.current?.contains(t) || panelRef.current?.contains(t)) return
      setOpen(false)
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  // Close on navigation (next/link triggers a popstate)
  useEffect(() => {
    if (!open) return
    const close = () => setOpen(false)
    window.addEventListener('popstate', close)
    return () => window.removeEventListener('popstate', close)
  }, [open])

  const items = navLinks(s)

  return (
    <div ref={rootRef} className="relative sm:hidden">
      <button
        ref={btnRef}
        type="button"
        onClick={() => setOpen(v => !v)}
        className="flex items-center gap-1.5 bg-brand px-3 py-1.5 text-sm font-medium text-white transition hover:bg-brand-deep sm:px-4 sm:py-2"
        aria-expanded={open}
        aria-haspopup="true"
      >
        {s.nav.report}
        <svg
          viewBox="0 0 16 16" fill="currentColor"
          className={`h-3.5 w-3.5 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
        >
          <path d="M4.427 6.427l3.396 3.396a.25.25 0 00.354 0l3.396-3.396A.25.25 0 0011.396 6H4.604a.25.25 0 00-.177.427z" />
        </svg>
      </button>

      {/* Scrim AND panel, both portalled to the body, and the panel has to go
          with it or this whole menu is unreadable.

          The header carries a backdrop-filter. That does two things to its
          descendants: it makes the header the containing block for anything
          `fixed`, which is why the scrim was portalled out in the first place,
          and it opens a new STACKING CONTEXT, which is the part that was
          missed. A stacking context flattens the z-index of everything inside
          it, so the panel's z-50 stopped meaning "above the scrim" and started
          meaning "above its siblings in the header". The scrim, portalled to
          the body at z-40, then painted over the top of it: the menu opened
          correctly every time and was rendered behind a blur, which reads as a
          broken page rather than an open menu.

          Portalling both puts them back in one stacking context where z-40 and
          z-50 mean what they say. The panel is `fixed` and pinned to the
          measured position of the trigger, since it can no longer be positioned
          against it in the DOM. */}
      {open && (
        <Portal>
          <div
            className="fixed inset-0 z-40 bg-ink/25 backdrop-blur-sm sm:hidden"
            style={{ animation: 'scrim-in 200ms ease-out' }}
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <div
            ref={panelRef}
            className="fixed z-50 w-[calc(100vw-2rem)] max-w-sm origin-top-right border border-line bg-paper shadow-xl sm:hidden"
            style={{
              top: at.top, right: at.right,
              // Capped so a long list cannot run off the bottom of a short
              // screen with no way to reach the button at the end of it.
              maxHeight: `calc(100vh - ${at.top + 16}px)`,
              overflowY: 'auto',
              animation: 'scrim-in 160ms ease-out',
            }}
          >
            <div className="p-3">
              <p className="mb-2 px-1 text-xs font-medium tracking-wide text-ink-mute uppercase">
                {lang === 'bn' ? 'দ্রুত যান' : 'Quick access'}
              </p>
              <div className="grid grid-cols-2 gap-2">
                {items.map((item, i) => {
                  // An odd count leaves the last tile alone on its row: give it the
                  // full width and lay it out sideways rather than leave a gap.
                  const wide = i === items.length - 1 && items.length % 2 === 1
                  return (
                    <Link
                      key={item.href}
                      href={p(item.href)}
                      onClick={() => setOpen(false)}
                      className={`group flex gap-1.5 border border-line bg-paper-dim p-3 transition hover:border-brand hover:bg-brand-tint ${
                        wide
                          ? 'col-span-2 flex-row items-center gap-3 text-left'
                          : 'flex-col items-center text-center'
                      }`}
                    >
                      <span className="shrink-0 text-ink-mute transition group-hover:text-brand">{ICONS[item.icon]}</span>
                      <span className={wide ? 'flex flex-col' : 'contents'}>
                        <span className="text-sm font-medium text-ink transition group-hover:text-brand">{item.label}</span>
                        <span className="text-[10px] leading-tight text-ink-mute">{item.desc}</span>
                      </span>
                    </Link>
                  )
                })}
              </div>
            </div>

            {/* Direct report link at the bottom */}
            <div className="border-t border-line p-3">
              <Link
                href={p('/report')}
                onClick={() => setOpen(false)}
                className="flex items-center justify-center gap-2 bg-brand px-4 py-2.5 text-sm font-medium text-white transition hover:bg-brand-deep"
              >
                <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
                  <path d="M10.75 4.75a.75.75 0 00-1.5 0v4.5h-4.5a.75.75 0 000 1.5h4.5v4.5a.75.75 0 001.5 0v-4.5h4.5a.75.75 0 000-1.5h-4.5v-4.5z" />
                </svg>
                {lang === 'bn' ? 'নতুন অভিযোগ শুরু করুন' : 'Start a new complaint'}
              </Link>
            </div>
          </div>
        </Portal>
      )}
    </div>
  )
}
