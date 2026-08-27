'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { evidenceFor } from '@/app/[lang]/r/[id]/actions'
import { fetchReport, type FeedRow, type FullReport } from '@/lib/db'
import { duration, fmt, stamp } from '@/lib/format'
import { path, pick, strings, type Lang } from '@/lib/i18n'
import { categoryById } from '@/lib/registry/categories'
import { districtById } from '@/lib/registry/geography'
import { officeById } from '@/lib/registry/offices'
import { AbuseChip, CostChip, ResultChip } from '@/components/ServiceChip'
import { wasAbused } from '@/lib/model/service'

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
  /** The photograph opened in place, if any. */
  const [open, setOpen] = useState<Shot | null>(null)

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
    // Escape closes the opened photograph first, and only then the panel.
    // Closing both at once loses the reader's place in a long complaint.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOpen(prev => { if (prev) return null; onClose(); return null })
    }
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
    // Hours, not days. A morning at a counter is not a lost day.
    row.hoursCounted > 0   && { k: s.rv.timeLost,       v: duration(row.hoursCounted, lang) },
    row.publicAmount > 0   && { k: s.rv.publicEstimate, v: `${f.cur}${f.taka(row.publicAmount)}` },
    row.peopleAffected > 0 && { k: s.rv.peopleAffected, v: `${f.people(row.peopleAffected)} ${s.common.people}` },
  ].filter(Boolean) as { k: string; v: string }[]

  const chips = row.serviceResult || row.serviceCost || wasAbused(row.abuse) || row.categories.length > 0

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
        className="relative flex max-h-[92dvh] w-full max-w-3xl flex-col sm:max-h-[88dvh]"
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

          <header className="relative flex items-start gap-4 px-6 pt-5 pb-5 sm:px-8 sm:pt-7">
            <div className="min-w-0 flex-1">
              <p className="mb-2.5 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs">
                <span className="font-semibold text-ink-soft">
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
              <p className="tnum mt-2.5 mb-0 text-xs text-ink-mute">
                {s.rv.filedAt} {stamp(row.createdAt, lang)}
                <span className="mx-1.5 opacity-50">·</span>
                <span className="font-mono">{row.id}</span>
              </p>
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

          <div className="relative min-h-0 flex-1 overflow-y-auto px-6 pb-7 sm:px-8">
            {/* Facts and proof, side by side.
                They answer the reader's two first questions at once: how much
                did this cost, and is there anything backing it up. Stacking the
                gallery below the narrative buried the second one under a screen
                of text. Collapses to one column below `sm`, where two columns of
                ~150px would be worse than either. */}
            <div className={`mb-7 grid gap-4 ${shots.length > 0 ? 'sm:grid-cols-2' : ''}`}>
              {(chips || figures.length > 0) && (
                <div className="rounded-2xl border border-line/70 bg-paper/55 p-4 sm:p-5">
                  {chips && (
                    <div className="flex flex-wrap gap-1.5">
                      <ResultChip id={row.serviceResult} lang={lang} size="xs" />
                      <CostChip id={row.serviceCost} lang={lang} size="xs" />
                      <AbuseChip id={row.abuse} lang={lang} size="xs" />
                      {row.categories.map(c => (
                        <span key={c} className="rounded-full border border-line/80 bg-paper/70 px-2.5 py-1 text-[11px] text-ink-soft">
                          {pick(categoryById(c), lang) || c}
                        </span>
                      ))}
                    </div>
                  )}

                  {figures.length > 0 && (
                    <dl className={`flex flex-wrap gap-x-8 gap-y-4 ${chips ? 'mt-4 border-t border-line/70 pt-4' : ''}`}>
                      {figures.map(x => (
                        <div key={x.k} className="min-w-[7rem]">
                          <dt className="mb-0.5 text-[11px] tracking-wide text-ink-mute uppercase">{x.k}</dt>
                          <dd className="tnum mb-0 text-2xl leading-none font-extrabold text-brand">{x.v}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </div>
              )}

              {shots.length > 0 && (
                <div className="rounded-2xl border border-line/70 bg-paper/55 p-4 sm:p-5">
                  <Heading>{s.rv.evidence}</Heading>
                  <ul className="grid grid-cols-3 gap-2">
                    {shots.slice(0, 6).map(sh => {
                      const isOpen = open?.id === sh.id
                      return (
                        <li key={sh.id}>
                          <button
                            type="button"
                            onClick={() => setOpen(isOpen ? null : sh)}
                            aria-expanded={isOpen}
                            aria-label={sh.caption ?? s.rv.evidence}
                            className={`group relative block aspect-square w-full overflow-hidden rounded-lg border transition ${
                              isOpen
                                ? 'border-brand ring-2 ring-brand/30'
                                : 'border-white/60 hover:border-brand/50'
                            } bg-paper-dim`}
                          >
                            {/* Unoptimised: the src is a short-lived signed URL,
                                so Next's optimiser would cache a link that is
                                dead within the hour and then serve a broken
                                image to everyone after it. */}
                            <Image
                              src={sh.thumb as string}
                              alt=""
                              fill
                              unoptimized
                              sizes="120px"
                              className="object-cover transition duration-300 group-hover:scale-[1.04]"
                            />
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                  {shots.length > 6 && (
                    <p className="mt-2 mb-0 text-[11px] text-ink-mute">+{f.num(shots.length - 6)}</p>
                  )}
                </div>
              )}
            </div>

            {/* Opened in place. Sending the reader to /r/[id] to look at a
                photograph loses them at the click, which is the same reason the
                report itself opens here rather than on its own route. */}
            {open && (
              <figure
                className="mb-7 overflow-hidden rounded-2xl border border-line/70 bg-ink/[0.03]"
                style={{ animation: 'shot-open 260ms cubic-bezier(0.16, 1, 0.3, 1)' }}
              >
                <div className="relative">
                  {/* A plain img, not next/image, and for the same reason the
                      thumbnails pass `unoptimized`: this src is a signed URL
                      that expires within the hour, so the optimiser would cache
                      a dead link and serve a broken image to everyone after it. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={open.url ?? open.thumb ?? ''}
                    alt={open.caption ?? s.rv.evidence}
                    className="block max-h-[52vh] w-full bg-paper-dim object-contain"
                  />
                  <button
                    type="button"
                    onClick={() => setOpen(null)}
                    aria-label={s.home.peekClose}
                    className="absolute top-2.5 right-2.5 rounded-full border border-white/70 bg-paper/85 p-1.5 text-ink-soft shadow-sm transition hover:bg-paper hover:text-brand"
                  >
                    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" className="h-3.5 w-3.5">
                      <path d="M5 5l10 10M15 5L5 15" />
                    </svg>
                  </button>
                </div>
                {open.caption && (
                  <figcaption className="border-t border-line/70 px-4 py-2.5 text-xs text-ink-soft">
                    {open.caption}
                  </figcaption>
                )}
              </figure>
            )}

            <Heading>{s.rv.whatHappened}</Heading>
            {state === 'loading' && <SkeletonLines />}
            {state === 'gone' && <p className="text-sm text-ink-mute">{s.home.peekGone}</p>}
            {state === 'done' && full && (
              <p className="text-[0.9375rem] leading-[1.85] whitespace-pre-line text-ink-soft">
                {full.narrative}
              </p>
            )}

            <p className="mt-8 mb-0 border-t border-line/70 pt-4 text-xs text-ink-mute">
              {s.rv.supportLine(f.num(row.confirms), f.num(row.disputes))}
            </p>
          </div>

          <footer className="relative shrink-0 border-t border-white/60 bg-paper/40 px-6 py-4 sm:px-8">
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
        @keyframes shot-open {
          from { opacity: 0; transform: translate3d(0, -6px, 0) }
          to   { opacity: 1; transform: translate3d(0, 0, 0) }
        }
        /* Moves and fades. No scale: scaling a surface that sits under a
           backdrop-filter is what made this panel shake. */
        @keyframes peek-rise {
          from { opacity: 0; transform: translate3d(0, 18px, 0) }
          to   { opacity: 1; transform: translate3d(0, 0, 0) }
        }
        @media (prefers-reduced-motion: reduce) {
          [style*="peek-rise"], [style*="peek-fade"], [style*="shot-open"] { animation: none !important }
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
