'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import { fetchAllPetitionTotals, type PetitionTotals } from '@/lib/petitions'
import { ago, fmt } from '@/lib/format'
import { strings, type Lang } from '@/lib/i18n'

/**
 * The signature count, live.
 *
 * WHY IT HAS TO MOVE. A petition is a race against the reader's belief that
 * nothing they do matters, which is the belief the whole country's experience of
 * complaining has taught them. The one thing that argues against it is watching
 * the number go up while the page is open, minutes after they sent the link to
 * their cousin. A figure that only changes on reload is a figure nobody trusts
 * came from anywhere.
 *
 * ONE REQUEST, HOWEVER MANY METERS. The list page renders fifty of these, and
 * fifty independent intervals would be fifty requests a minute from one reader
 * on a metered connection. They share a single module-level poll: the first
 * meter to mount starts it, the last to unmount stops it, and every one of them
 * reads the same map. `petition_totals` is one view and one round trip whether
 * the page shows one petition or all of them, so the cost does not grow with
 * the list.
 *
 * SERVER FIRST, THEN LIVE. The initial figures are rendered on the server, so
 * the count is correct and complete with JavaScript off and there is no flash of
 * zero. The poll only ever replaces them.
 *
 * FAILS CLOSED, like every other reader here: an error yields an empty map and
 * the meter keeps the number it has rather than dropping to nothing on a blip.
 */

const POLL_MS = 20_000

let cache: Map<string, PetitionTotals> | null = null
let readAt = ''
let timer: ReturnType<typeof setInterval> | null = null
const listeners = new Set<() => void>()

function announce() {
  for (const l of listeners) l()
}

async function poll() {
  const next = await fetchAllPetitionTotals()
  if (!next.size) return
  cache = next
  readAt = new Date().toISOString()
  announce()
}

function subscribe(fn: () => void) {
  listeners.add(fn)
  if (!timer) timer = setInterval(() => void poll(), POLL_MS)
  return () => {
    listeners.delete(fn)
    if (listeners.size === 0 && timer) { clearInterval(timer); timer = null }
  }
}

/** Snapshot identity is the map itself, so React re-renders only on a real poll. */
const snapshot = () => cache
const serverSnapshot = () => null

export function useTotals(id: string, initial: PetitionTotals): { totals: PetitionTotals; at: string } {
  const map = useSyncExternalStore(subscribe, snapshot, serverSnapshot)
  return { totals: map?.get(id) ?? initial, at: readAt }
}

// ---------------------------------------------------------------------------

/** The compact meter: a bar and a count. Used once per row on the list page. */
export default function PetitionMeter({
  id, initial, lang,
}: { id: string; initial: PetitionTotals; lang: Lang }) {
  const { totals } = useTotals(id, initial)
  const s = strings(lang)
  const f = fmt(lang)
  const pct = Math.min(100, Math.round((totals.signatures / Math.max(1, totals.threshold)) * 100))

  return (
    <>
      <div className="h-2 w-full overflow-hidden bg-line">
        <div className="h-full bg-brand transition-all duration-500" style={{ width: `${pct}%` }} />
      </div>
      <p className="tnum mt-2 mb-0 text-sm text-ink-soft">
        {f.num(totals.signatures)} / {f.num(totals.threshold)} {s.petition.signatures}
        {totals.takaLost > 0 && <> · {f.cur}{f.taka(totals.takaLost)} {s.petition.lossSuffix}</>}
      </p>
    </>
  )
}

/** The full progress panel on a petition's own page. */
export function PetitionProgress({
  id, initial, lang, fetchedAt,
}: { id: string; initial: PetitionTotals; lang: Lang; fetchedAt: string }) {
  const { totals: t, at } = useTotals(id, initial)
  const s = strings(lang)
  const f = fmt(lang)
  // `ago()` reads the clock rather than state, so the freshness line needs a
  // nudge between polls. Same trick as the transparency grid.
  const [, tick] = useState(0)
  useEffect(() => {
    const h = setInterval(() => tick(n => n + 1), 30_000)
    return () => clearInterval(h)
  }, [])

  const pct = Math.min(100, Math.round((t.signatures / Math.max(1, t.threshold)) * 100))

  return (
    <section className="rounded-surface border border-line bg-paper-dim p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <p className="tnum mb-0 text-2xl font-extrabold text-brand">
          {f.num(t.signatures)}{' '}
          <span className="text-base font-normal text-ink-soft">
            / {f.num(t.threshold)} {s.petition.signatures}
          </span>
        </p>
        {t.ready
          ? <span className="rounded-surface bg-brand px-3 py-1 text-xs font-medium text-white">{s.petition.ready}</span>
          : <span className="text-sm text-ink-mute">
              {s.petition.needMore} {f.num(Math.max(0, t.threshold - t.signatures))} {s.petition.needMoreSuffix}
            </span>}
      </div>

      {t.inheritedSupport > 0 && (
        <p className="mt-2 mb-0 text-sm text-ink-mute">
          {f.num(t.inheritedSupport)} {s.petition.inherited} · {f.num(t.directSignatures)} {s.petition.directSign}
        </p>
      )}

      <div className="mt-3 h-2.5 w-full overflow-hidden bg-line">
        <div className="h-full bg-brand transition-all duration-500" style={{ width: `${pct}%` }} />
      </div>

      {(t.takaLost > 0 || t.daysLost > 0) && (
        <p className="mt-4 mb-0 text-sm text-ink-soft">
          {s.petition.signersTotal}{' '}
          {t.takaLost > 0 && <strong className="text-brand">{f.cur}{f.taka(t.takaLost)}</strong>}
          {t.takaLost > 0 && t.daysLost > 0 && ' + '}
          {t.daysLost > 0 && <strong className="text-brand">{f.days(t.daysLost)} {s.common.days}</strong>}
        </p>
      )}

      {/* Said out loud, because a number that moves without explanation reads as
          a glitch rather than as other people arriving. */}
      <p className="mt-4 mb-0 flex items-center gap-2 text-xs text-ink-mute">
        <span className="relative flex h-1.5 w-1.5 shrink-0" aria-hidden="true">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand opacity-70" />
          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-brand" />
        </span>
        {s.petition.live} · {s.petition.updated} {ago(at || fetchedAt, lang)}
      </p>
    </section>
  )
}
