'use client'

import { useEffect, useRef, useState } from 'react'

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
 *
 * THE CLIENT IS IMPORTED LAZILY, INSIDE THE EFFECT, and that is the whole
 * reason this file no longer imports it at the top. `@supabase/supabase-js` is
 * 63 KB gzipped, and a static import here put all of it in the shared chunk of
 * every route on the site. Presence is a nicety on one page; the reader on a
 * metered 2G connection was paying for its websocket stack on the report form,
 * the ledger and every category page as well. Now the library is fetched after
 * first paint, only on the page that shows the counter, and a reader who leaves
 * before it arrives never pays for it at all.
 *
 * The counter is hidden until it connects, so a failed or slow import is
 * indistinguishable from not having loaded yet, which is what it is.
 */
export default function LiveCount({
  className = '',
  lang = 'bn',
}: { className?: string; lang?: 'bn' | 'en' | 'es' }) {
  const [count, setCount] = useState<number | null>(null)
  const [bump, setBump] = useState<'up' | 'down' | null>(null)
  const prev = useRef<number | null>(null)

  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    if (!url || !anon) return

    // Held so the cleanup can tear down a channel the import may not have
    // finished creating when the reader navigates away mid-download.
    let teardown: (() => void) | null = null
    let dead = false

    void (async () => {
      const { createClient } = await import('@supabase/supabase-js')
      if (dead) return
      const client = createClient(url, anon, { auth: { persistSession: false } })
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

      teardown = () => { void client.removeChannel(channel) }
    })()

    return () => { dead = true; teardown?.() }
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
  const label = lang === 'bn' ? 'জন এখন দেখছেন'
    : lang === 'es' ? (n === 1 ? 'persona aquí ahora' : 'personas aquí ahora')
    : n === 1 ? 'person here now' : 'people here now'

  return (
    <span
      className={`inline-flex items-center gap-2 border border-line bg-paper px-3 py-1.5 transition-opacity duration-300 ${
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
