'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { isLang, path, strings, type Lang } from '@/lib/i18n'

/**
 * Mobile-only dropdown under the "রিপোর্ট করুন" button.
 *
 * A 2×2 grid of quick actions that slides down from the header. Designed for
 * thumb reach on a phone screen: the four most useful destinations without
 * needing to scroll the nav strip.
 */

const ICONS = {
  ledger: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6">
      <path d="M4 6h16M4 12h16M4 18h10" />
    </svg>
  ),
  explore: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6">
      <circle cx="12" cy="12" r="10" />
      <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20M2 12h20" />
    </svg>
  ),
  petition: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6">
      <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
      <path d="M14 2v4a2 2 0 0 0 2 2h4" />
      <path d="M10 13h4M10 17h4M10 9h1" />
    </svg>
  ),
  track: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6">
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  ),
} as const

export default function MobileReportMenu() {
  const [open, setOpen] = useState(false)
  const panelRef = useRef<HTMLDivElement>(null)
  const raw = String(useParams()?.lang ?? 'bn')
  const lang: Lang = isLang(raw) ? raw : 'bn'
  const s = strings(lang)
  const p = (href: string) => path(lang, href)

  // Close on outside click
  useEffect(() => {
    if (!open) return
    function onDown(e: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) setOpen(false)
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

  const items = [
    { href: '/',         icon: ICONS.ledger,  label: s.nav.ledger,  desc: lang === 'bn' ? 'সব হিসাব এক জায়গায়' : 'All ledgers in one place' },
    { href: '/explore',  icon: ICONS.explore, label: s.nav.data,    desc: lang === 'bn' ? 'তথ্যচিত্র ও প্যাটার্ন' : 'Charts and patterns' },
    { href: '/petition', icon: ICONS.petition,label: s.nav.petitions, desc: lang === 'bn' ? 'কর্তৃপক্ষের কাছে আবেদন' : 'Petition the authority' },
    { href: '/track',    icon: ICONS.track,   label: s.nav.track,   desc: lang === 'bn' ? 'রিপোর্টের অবস্থা খুঁজুন' : 'Find your report' },
  ]

  return (
    <div ref={panelRef} className="relative sm:hidden">
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        className="flex items-center gap-1.5 rounded-md bg-brand px-3 py-1.5 text-sm font-medium text-white transition hover:bg-brand-deep sm:px-4 sm:py-2"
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

      {/* Backdrop */}
      <div
        className={`fixed inset-0 z-30 bg-ink/20 backdrop-blur-sm transition-opacity duration-200 sm:hidden ${
          open ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
        onClick={() => setOpen(false)}
        aria-hidden="true"
      />

      {/* Panel */}
      <div
        className={`absolute right-0 top-full z-40 mt-2 w-[calc(100vw-2rem)] max-w-sm origin-top-right rounded-xl border border-line bg-paper shadow-xl transition-all duration-200 ease-out sm:hidden ${
          open
            ? 'scale-100 opacity-100'
            : 'scale-95 opacity-0 pointer-events-none'
        }`}
      >
        <div className="p-3">
          <p className="mb-2 px-1 text-xs font-medium tracking-wide text-ink-mute uppercase">
            {lang === 'bn' ? 'দ্রুত যান' : 'Quick access'}
          </p>
          <div className="grid grid-cols-2 gap-2">
            {items.map(item => (
              <Link
                key={item.href}
                href={p(item.href)}
                onClick={() => setOpen(false)}
                className="group flex flex-col items-center gap-1.5 rounded-lg border border-line bg-paper-dim p-3 text-center transition hover:border-brand hover:bg-brand-tint"
              >
                <span className="text-ink-mute transition group-hover:text-brand">{item.icon}</span>
                <span className="text-sm font-medium text-ink transition group-hover:text-brand">{item.label}</span>
                <span className="text-[10px] leading-tight text-ink-mute">{item.desc}</span>
              </Link>
            ))}
          </div>
        </div>

        {/* Direct report link at the bottom */}
        <div className="border-t border-line p-3">
          <Link
            href={p('/report')}
            onClick={() => setOpen(false)}
            className="flex items-center justify-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white transition hover:bg-brand-deep"
          >
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
              <path d="M10.75 4.75a.75.75 0 00-1.5 0v4.5h-4.5a.75.75 0 000 1.5h4.5v4.5a.75.75 0 001.5 0v-4.5h4.5a.75.75 0 000-1.5h-4.5v-4.5z" />
            </svg>
            {lang === 'bn' ? 'নতুন রিপোর্ট শুরু করুন' : 'Start a new report'}
          </Link>
        </div>
      </div>
    </div>
  )
}
