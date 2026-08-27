'use client'

import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchRecentReports, type FeedRow } from '@/lib/db'
import { ago, fmt } from '@/lib/format'
import { path, pick, strings, type Lang } from '@/lib/i18n'
import { districtById } from '@/lib/registry/geography'
import { officeById } from '@/lib/registry/offices'
import ReportPeek from '@/components/ReportPeek'

/**
 * Reports as they arrive.
 *
 * Polled, not pushed. Realtime's postgres_changes would mean putting whole
 * `reports` rows on a socket held open by anonymous clients, and that table
 * carries the sealed reporter contact; `lib/db.ts` reads the published view
 * instead, and this asks it again every 30 seconds. On a ledger that gains a
 * report every few minutes, a poll is indistinguishable from a push, and it
 * cannot leak a column the view does not select.
 *
 * The first page is server-rendered, so the list is complete before any script
 * runs and a reader with JavaScript off still sees the newest reports.
 */
const POLL_MS = 30_000

export default function LiveFeed({
  initial, lang,
}: { initial: FeedRow[]; lang: Lang }) {
  const s = strings(lang)
  const f = fmt(lang)
  const [rows, setRows] = useState<FeedRow[]>(initial)
  const [fresh, setFresh] = useState<Set<string>>(new Set())
  const [peek, setPeek] = useState<FeedRow | null>(null)
  const seen = useRef(new Set(initial.map(r => r.id)))

  const poll = useCallback(async () => {
    // No point asking while the tab is in the background.
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
    const next = await fetchRecentReports(8)
    if (!next.length) return
    const added = next.filter(r => !seen.current.has(r.id)).map(r => r.id)
    next.forEach(r => seen.current.add(r.id))
    setRows(next)
    if (!added.length) return
    setFresh(new Set(added))
    // The highlight is a signal that something moved, not a permanent state.
    setTimeout(() => setFresh(new Set()), 6000)
  }, [])

  useEffect(() => {
    const t = setInterval(() => { void poll() }, POLL_MS)
    const onVisible = () => { if (document.visibilityState === 'visible') void poll() }
    document.addEventListener('visibilitychange', onVisible)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onVisible) }
  }, [poll])

  return (
    <section className="mt-20">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2 className="mb-0 text-2xl">{s.home.liveTitle}</h2>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-brand/30 bg-brand-tint px-2.5 py-1 text-xs font-medium text-brand">
          <span className="relative flex h-1.5 w-1.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand opacity-70" />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-brand" />
          </span>
          {s.home.liveTag}
        </span>
      </div>
      <p className="mt-2 max-w-3xl text-sm text-ink-mute">{s.home.liveNote}</p>

      {rows.length === 0 ? (
        <div className="mt-6 flex flex-col items-center gap-3 rounded-xl border border-dashed border-line px-6 py-10 text-center">
          <p className="mb-0 text-sm text-ink-mute">{s.home.liveEmpty}</p>
          <Link
            href={path(lang, '/report')}
            className="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-deep"
          >
            {s.home.ctaReport}
          </Link>
        </div>
      ) : (
        <ul className="mt-6 space-y-2">
          {rows.map(r => {
            const isNew = fresh.has(r.id)
            return (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => setPeek(r)}
                  className={`group flex w-full flex-wrap items-baseline gap-x-3 gap-y-1 rounded-xl border px-4 py-3 text-left transition ${
                    isNew
                      ? 'border-brand/40 bg-brand-tint'
                      : 'border-line bg-paper hover:border-brand/40 hover:bg-brand-tint/40'
                  }`}
                  style={isNew ? { animation: 'feed-in 520ms cubic-bezier(0.16, 1, 0.3, 1)' } : undefined}
                >
                  <span className="flex-1 font-medium text-ink group-hover:text-brand">{r.subject}</span>
                  <span className="text-sm text-ink-mute">
                    {/* An id can outlive its registry entry. Join only what
                        resolved, so a retired office never leaves a stray dot. */}
                    {[pick(officeById(r.officeId), lang), pick(districtById(r.districtId), lang)]
                      .filter(Boolean).join(' · ')}
                  </span>
                  {r.takaLost > 0 && (
                    <span className="tnum text-sm text-brand">{f.cur}{f.taka(r.takaLost)}</span>
                  )}
                  <span className="tnum shrink-0 text-xs text-ink-mute">{ago(r.createdAt, lang)}</span>
                </button>
              </li>
            )
          })}
        </ul>
      )}

      {peek && <ReportPeek key={peek.id} row={peek} lang={lang} onClose={() => setPeek(null)} />}

      <style>{`
        @keyframes feed-in {
          from { opacity: 0; transform: translateY(-8px) }
          to   { opacity: 1; transform: translateY(0) }
        }
      `}</style>
    </section>
  )
}
