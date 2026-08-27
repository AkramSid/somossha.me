'use client'

import { useEffect, useRef, useState } from 'react'
import { db } from '@/lib/db'

/**
 * How many people are on the site right now.
 *
 * Built on Supabase Realtime presence, which is the only approach here that does
 * not contradict the rest of the design. Presence lives in the realtime server's
 * memory for as long as a socket is open and then it is gone: nothing is written
 * to a table, no address is recorded, no cookie is set, and there is no visitor
 * row that could ever be subpoenaed. The key each client tracks under is a fresh
 * random value per tab, meaningless anywhere else.
 *
 * An analytics product would answer the same question by storing a row per
 * visitor. On a site whose users are reporting the government, that row is the
 * liability the whole project is built to avoid.
 */
export default function LiveCount({
  className = '',
  lang = 'bn',
}: { className?: string; lang?: 'bn' | 'en' }) {
  const [count, setCount] = useState<number | null>(null)
  const [bump, setBump] = useState<'up' | 'down' | null>(null)
  const prev = useRef<number | null>(null)

  useEffect(() => {
    // Captured locally: the null-check does not narrow inside the cleanup closure.
    const client = db
    if (!client) return
    const key = (globalThis.crypto?.randomUUID?.() ?? String(Math.random())).slice(0, 12)
    const channel = client.channel('presence:site', { config: { presence: { key } } })

    channel
      .on('presence', { event: 'sync' }, () => {
        setCount(Object.keys(channel.presenceState()).length)
      })
      .subscribe(status => {
        // track() with an empty payload: presence needs a member, not a profile.
        if (status === 'SUBSCRIBED') void channel.track({})
      })

    return () => { void client.removeChannel(channel) }
  }, [])

  // A number that changes with no visible transition reads as a static figure,
  // and the whole point of this one is that it is live. Flag the direction of
  // the change for a moment, then settle.
  useEffect(() => {
    if (count === null) return
    const before = prev.current
    prev.current = count
    if (before === null || before === count) return
    setBump(count > before ? 'up' : 'down')
    const t = setTimeout(() => setBump(null), 900)
    return () => clearTimeout(t)
  }, [count])

  // The figure is hidden until connected, never absent. A counter that flashes
  // "0 people here" on every load reads as broken, but removing the element
  // entirely was worse: it appears a beat after the page paints and shoves the
  // heading it sits beside, so the whole counter panel jumped on every refresh.
  // The pill keeps its box from the first paint and only its contents fade in.
  const ready = count !== null && count >= 1
  const n = count ?? 1
  const shown = lang === 'bn' ? String(n).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[+d]) : String(n)
  const label = lang === 'bn' ? 'জন এখন দেখছেন' : n === 1 ? 'person here now' : 'people here now'

  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border border-line bg-paper px-3 py-1.5 transition-opacity duration-300 ${
        ready ? 'opacity-100' : 'opacity-0'
      } ${className}`}
      title={ready ? `${n} viewing now` : undefined}
      aria-hidden={!ready}
      aria-live="polite"
    >
      <span className="relative flex h-2 w-2 shrink-0">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand opacity-70" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-brand" />
      </span>
      <span
        key={count}
        className={`tnum tabular-nums transition-colors duration-300 ${
          bump === 'up' ? 'text-brand' : bump === 'down' ? 'text-ink-mute' : ''
        }`}
        style={bump ? { animation: 'somossha-tick 900ms ease-out' } : undefined}
      >
        <span className="font-semibold">{shown}</span> {label}
      </span>
      <style>{`
        @keyframes somossha-tick {
          0%   { transform: translateY(${bump === 'up' ? '0.35em' : '-0.35em'}); opacity: 0 }
          100% { transform: translateY(0); opacity: 1 }
        }
      `}</style>
    </span>
  )
}
