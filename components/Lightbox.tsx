'use client'

import { useCallback, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { fmt } from '@/lib/format'
import { strings, type Lang } from '@/lib/i18n'

export type LightboxShot = {
  id: string
  url: string | null
  thumb: string | null
  caption: string | null
}

/**
 * A photograph at full size, over everything.
 *
 * ---------------------------------------------------------------------------
 * WHY THIS IS A PORTAL
 * ---------------------------------------------------------------------------
 * It renders into `document.body`, not where it is written. A `position: fixed`
 * element is positioned against the viewport ONLY while no ancestor carries a
 * transform, filter or backdrop-filter. The peek panel has all three: an entry
 * animation on its wrapper and `translateZ(0)` plus `backdrop-filter` on the
 * glass itself. Rendered in place, this would be trapped inside the panel and
 * clipped by its scroll container, which is exactly the "image appears below"
 * behaviour it replaces.
 *
 * Body scroll is already locked by whatever opened this, so it is not locked
 * again here: two components racing to restore `overflow` leaves the page
 * unscrollable when the inner one closes first.
 */
export default function Lightbox({
  shots, index, onIndex, onClose, lang,
}: {
  shots: LightboxShot[]
  index: number
  onIndex: (i: number) => void
  onClose: () => void
  lang: Lang
}) {
  const s = strings(lang)
  const f = fmt(lang)
  const touchX = useRef<number | null>(null)

  const many = shots.length > 1
  const go = useCallback((step: number) => {
    if (!many) return
    // Wraps, so the last photograph steps forward to the first rather than
    // dead-ending on a disabled arrow.
    onIndex((index + step + shots.length) % shots.length)
  }, [index, many, onIndex, shots.length])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); onClose(); return }
      if (e.key === 'ArrowRight') { e.preventDefault(); go(1) }
      if (e.key === 'ArrowLeft')  { e.preventDefault(); go(-1) }
    }
    // Capture phase: the panel underneath also listens for Escape, and without
    // this both would fire and close the panel along with the photograph.
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [go, onClose])

  // A plain render-time check, not a mounted flag set from an effect: the
  // effect version costs a second render on every open and trips the
  // cascading-render rule. This component is only ever rendered after a click,
  // so in practice the guard is for reuse rather than for this caller.
  if (typeof document === 'undefined') return null
  const shot = shots[index]
  if (!shot) return null

  return createPortal(
    <div
      className="fixed inset-0 z-[70] flex flex-col bg-ink/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={shot.caption ?? s.rv.evidence}
      style={{ animation: 'lb-fade 180ms ease-out' }}
      onClick={onClose}
      onTouchStart={e => { touchX.current = e.touches[0]?.clientX ?? null }}
      onTouchEnd={e => {
        const from = touchX.current
        touchX.current = null
        if (from == null) return
        const dx = (e.changedTouches[0]?.clientX ?? from) - from
        // 48px, comfortably past a thumb wobble and short of a deliberate drag.
        if (Math.abs(dx) > 48) go(dx < 0 ? 1 : -1)
      }}
    >
      <div className="flex shrink-0 items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <span className="tnum text-sm font-medium text-white/85">
          {many ? `${f.num(index + 1)} / ${f.num(shots.length)}` : s.rv.evidence}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label={s.home.peekClose}
          className="rounded-full border border-white/25 bg-white/10 p-2 text-white transition hover:bg-white/20"
        >
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" className="h-4 w-4">
            <path d="M5 5l10 10M15 5L5 15" />
          </svg>
        </button>
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center px-4 pb-4 sm:px-16">
        {/* Stops a click on the photograph itself from closing, so someone can
            pinch or drag it without the whole thing vanishing. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={shot.url ?? shot.thumb ?? ''}
          alt={shot.caption ?? s.rv.evidence}
          onClick={e => e.stopPropagation()}
          draggable={false}
          onContextMenu={e => e.preventDefault()}
          className="max-h-full max-w-full rounded-lg object-contain shadow-2xl select-none"
        />

        {many && (
          <>
            <Arrow side="left"  onClick={() => go(-1)} label={s.rv.prevImage} />
            <Arrow side="right" onClick={() => go(1)}  label={s.rv.nextImage} />
          </>
        )}
      </div>

      {shot.caption && (
        <p
          onClick={e => e.stopPropagation()}
          className="mx-auto mb-4 max-w-2xl shrink-0 px-4 text-center text-sm text-white/80"
        >
          {shot.caption}
        </p>
      )}

      {/* A strip, not a grid: with more than a handful it scrolls sideways
          rather than growing a second row and eating the photograph. */}
      {many && (
        <div
          onClick={e => e.stopPropagation()}
          className="scrollbar-none flex shrink-0 justify-start gap-2 overflow-x-auto px-4 pb-4 sm:justify-center sm:px-6"
        >
          {shots.map((sh, i) => (
            <button
              key={sh.id}
              type="button"
              onClick={() => onIndex(i)}
              aria-label={`${f.num(i + 1)} / ${f.num(shots.length)}`}
              aria-current={i === index}
              className={`h-12 w-12 shrink-0 overflow-hidden rounded-md border-2 transition ${
                i === index ? 'border-white' : 'border-white/25 opacity-60 hover:opacity-100'
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={sh.thumb ?? sh.url ?? ''} alt="" draggable={false} className="h-full w-full object-cover select-none" />
            </button>
          ))}
        </div>
      )}

      <style>{`
        @keyframes lb-fade { from { opacity: 0 } to { opacity: 1 } }
        @media (prefers-reduced-motion: reduce) {
          [style*="lb-fade"] { animation: none !important }
        }
      `}</style>
    </div>,
    document.body,
  )
}

function Arrow({
  side, onClick, label,
}: { side: 'left' | 'right'; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={e => { e.stopPropagation(); onClick() }}
      className={`absolute top-1/2 -translate-y-1/2 rounded-full border border-white/25 bg-white/10 p-2.5 text-white transition hover:bg-white/25 ${
        side === 'left' ? 'left-2 sm:left-4' : 'right-2 sm:right-4'
      }`}
    >
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
        {side === 'left' ? <path d="M12.5 4L6.5 10l6 6" /> : <path d="M7.5 4l6 6-6 6" />}
      </svg>
    </button>
  )
}
