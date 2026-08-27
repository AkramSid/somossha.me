'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { evidenceFor } from '@/app/[lang]/r/[id]/actions'
import { fetchReport, type FeedRow, type FullReport } from '@/lib/db'
import { fmt } from '@/lib/format'
import { path, pick, strings, type Lang } from '@/lib/i18n'
import { categoryById } from '@/lib/registry/categories'
import { districtById } from '@/lib/registry/geography'
import { officeById } from '@/lib/registry/offices'
import { CostChip, ResultChip } from '@/components/ServiceChip'

type Shot = Awaited<ReturnType<typeof evidenceFor>>[number]

/**
 * A report read in place, over the front page.
 *
 * The feed is the hook and the report is the payoff, so sending the reader to
 * another route to find out what happened loses most of them at the click. The
 * summary is already in hand from the feed row and draws immediately; the
 * narrative and the photographs are fetched, and a failed fetch still leaves a
 * usable card rather than an empty box.
 *
 * ---------------------------------------------------------------------------
 * WHY THE ANIMATION IS ON A WRAPPER
 * ---------------------------------------------------------------------------
 * The panel used to carry both `backdrop-filter` and its own entry animation,
 * including a `scale(0.97)`. Chrome re-samples the backdrop of a filtered
 * element on every frame, and re-sampling a surface that is simultaneously
 * being scaled produces subpixel drift: the panel appeared to shake as it
 * settled, and kept shivering afterwards whenever anything behind it animated.
 *
 * Two changes fix it and both must stay:
 *   1. The transform lives on an OUTER wrapper that has no filter of its own,
 *      so the filtered surface is never transformed.
 *   2. The entry animation moves and fades only. No scale.
 * The live badge in the feed also stops its ping while this is open, for the
 * same reason: a loop behind the glass forces a repaint of the blur forever.
 */
export default function ReportPeek({
  row, lang, onClose,
}: { row: FeedRow; lang: Lang; onClose: () => void }) {
  const s = strings(lang)
  const f = fmt(lang)
  const [full, setFull] = useState<FullReport | null>(null)
  const [state, setState] = useState<'loading' | 'done' | 'gone'>('loading')
  const [shots, setShots] = useState<Shot[]>([])

  const office = officeById(row.officeId)
  const district = districtById(row.districtId)

  useEffect(() => {
    // Mounted per report (LiveFeed keys on the id), so the initial state is
    // already the loading state and there is nothing to reset here.
    let live = true
    fetchReport(row.id)
      .then(r => { if (!live) return; setFull(r); setState(r ? 'done' : 'gone') })
      .catch(() => { if (live) setState('gone') })
    // Photographs load independently. They are the slowest part of the panel
    // and the least important: the narrative must never wait on a signed URL.
    evidenceFor(row.id)
      .then(e => { if (live) setShots(e.filter(x => x.kind === 'image' && x.thumb)) })
      .catch(() => { /* the report is still readable without its pictures */ })
    return () => { live = false }
  }, [row.id])

  // Escape closes, and the page behind must not scroll under the overlay.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [onClose])

  const figures = [
    row.takaLost > 0       && { k: s.rv.citizenLoss,    v: `${f.cur}${f.taka(row.takaLost)}` },
    row.daysCounted > 0    && { k: s.rv.timeLost,       v: `${f.days(row.daysCounted)} ${s.common.days}` },
    row.publicAmount > 0   && { k: s.rv.publicEstimate, v: `${f.cur}${f.taka(row.publicAmount)}` },
    row.peopleAffected > 0 && { k: s.rv.peopleAffected, v: `${f.people(row.peopleAffected)} ${s.common.people}` },
  ].filter(Boolean) as { k: string; v: string }[]

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={row.subject}
    >
      {/* Scrim. Fades only, never transforms. */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-ink/30"
        style={{ animation: 'peek-fade 200ms ease-out' }}
        aria-hidden="true"
      />

      {/* Wrapper carries the motion. Nothing here is filtered, so the transform
          is free and the glass inside it never re-rasterises mid-animation. */}
      <div
        className="relative flex max-h-[92dvh] w-full max-w-2xl flex-col sm:max-h-[88dvh]"
        style={{ animation: 'peek-rise 300ms cubic-bezier(0.16, 1, 0.3, 1)' }}
      >
        <div className="glass relative flex min-h-0 flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl">
          <div aria-hidden="true" className="glass-sheen" />
          <div
            aria-hidden="true"
            className="glass-bloom -top-16 -right-12 h-52 w-52 bg-brand/25"
          />

          {/* Grab handle: this opens as a sheet from the bottom on a phone. */}
          <div aria-hidden="true" className="relative mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-ink/15 sm:hidden" />

          <header className="relative flex items-start gap-3 px-5 pt-4 pb-4 sm:px-7 sm:pt-6">
            <div className="min-w-0 flex-1">
              <p className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs">
                <span className="font-medium text-ink-soft">
                  {[pick(office, lang), pick(district, lang)].filter(Boolean).join(' · ')}
                </span>
                {row.hasEvidence && (
                  <span className="rounded-full border border-brand/30 bg-brand-tint/80 px-2 py-0.5 font-medium text-brand">
                    {s.rv.evidence}
                  </span>
                )}
              </p>
              <h3 className="mb-0 text-lg leading-snug font-bold tracking-tight text-ink sm:text-xl">
                {row.subject}
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={s.home.peekClose}
              className="shrink-0 rounded-full border border-white/70 bg-paper/60 p-2 text-ink-soft shadow-sm transition hover:bg-paper hover:text-brand"
            >
              <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" className="h-4 w-4">
                <path d="M5 5l10 10M15 5L5 15" />
              </svg>
            </button>
          </header>

          <div className="relative min-h-0 flex-1 overflow-y-auto px-5 pb-6 sm:px-7">
            {(row.serviceResult || row.serviceCost || row.categories.length > 0) && (
              <div className="mb-5 flex flex-wrap gap-1.5">
                <ResultChip id={row.serviceResult} lang={lang} size="xs" />
                <CostChip id={row.serviceCost} lang={lang} size="xs" />
                {row.categories.map(c => (
                  <span key={c} className="rounded-full border border-line/80 bg-paper/60 px-2.5 py-1 text-[11px] text-ink-soft">
                    {pick(categoryById(c), lang) || c}
                  </span>
                ))}
              </div>
            )}

            {figures.length > 0 && (
              <dl className="mb-6 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {figures.map(x => (
                  <div key={x.k} className="glass-soft rounded-xl px-3 py-2.5">
                    <dt className="text-[11px] text-ink-mute">{x.k}</dt>
                    <dd className="tnum mb-0 text-base leading-tight font-bold text-brand">{x.v}</dd>
                  </div>
                ))}
              </dl>
            )}

            <Heading>{s.rv.whatHappened}</Heading>
            {state === 'loading' && <SkeletonLines />}
            {state === 'gone' && <p className="text-sm text-ink-mute">{s.home.peekGone}</p>}
            {state === 'done' && full && (
              <p className="text-[0.9375rem] leading-[1.85] whitespace-pre-line text-ink-soft">
                {full.narrative}
              </p>
            )}

            {shots.length > 0 && (
              <>
                <Heading className="mt-7">{s.rv.evidence}</Heading>
                <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {shots.slice(0, 6).map(sh => (
                    <li key={sh.id}>
                      <Link
                        href={path(lang, `/r/${row.id}`)}
                        className="group relative block aspect-4/3 overflow-hidden rounded-xl border border-white/60 bg-paper-dim"
                      >
                        {/* Unoptimised: the src is a short-lived signed URL, so
                            Next's optimiser would cache a link that is dead
                            within the hour and serve a broken image after it. */}
                        <Image
                          src={sh.thumb as string}
                          alt={sh.caption ?? s.rv.evidence}
                          fill
                          unoptimized
                          sizes="(max-width: 640px) 45vw, 200px"
                          className="object-cover transition duration-300 group-hover:scale-[1.03]"
                        />
                      </Link>
                    </li>
                  ))}
                </ul>
                {shots.length > 6 && (
                  <p className="mt-2 mb-0 text-xs text-ink-mute">
                    {f.num(shots.length - 6)}+
                  </p>
                )}
              </>
            )}

            <p className="mt-6 mb-0 text-xs text-ink-mute">
              {s.rv.supportLine(f.num(row.confirms), f.num(row.disputes))}
            </p>
          </div>

          <footer className="relative shrink-0 border-t border-white/60 bg-paper/40 px-5 py-3.5 sm:px-7">
            <Link
              href={path(lang, `/r/${row.id}`)}
              className="flex items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-white transition hover:bg-brand-deep"
            >
              {s.home.peekFull}
              <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
                <path d="M7.22 4.22a.75.75 0 011.06 0l5 5a.75.75 0 010 1.06l-5 5a.75.75 0 11-1.06-1.06L11.69 10 7.22 5.28a.75.75 0 010-1.06z" />
              </svg>
            </Link>
          </footer>
        </div>
      </div>

      <style>{`
        @keyframes peek-fade { from { opacity: 0 } to { opacity: 1 } }
        /* Moves and fades. No scale: scaling a surface that sits under a
           backdrop-filter is what made this panel shake. */
        @keyframes peek-rise {
          from { opacity: 0; transform: translate3d(0, 18px, 0) }
          to   { opacity: 1; transform: translate3d(0, 0, 0) }
        }
        @media (prefers-reduced-motion: reduce) {
          [style*="peek-rise"], [style*="peek-fade"] { animation: none !important }
        }
      `}</style>
    </div>
  )
}

function Heading({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <h4 className={`mb-2.5 text-[11px] leading-none font-semibold tracking-[0.08em] text-ink-mute uppercase ${className}`}>
      {children}
    </h4>
  )
}

/** Three grey bars while the narrative loads. Holds the panel's height steady,
 *  so the footer does not jump up the screen the moment the text arrives. */
function SkeletonLines() {
  return (
    <div aria-hidden="true" className="space-y-2.5">
      <div className="h-3.5 w-full rounded bg-ink/8" />
      <div className="h-3.5 w-[92%] rounded bg-ink/8" />
      <div className="h-3.5 w-[70%] rounded bg-ink/8" />
    </div>
  )
}
