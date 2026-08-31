'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'

/**
 * Re-fetches the server components on an interval, which is what "real time"
 * means on this dashboard: every page is server-rendered from live queries, so
 * a refresh IS new data.
 *
 * POLLING, NOT A SOCKET, for the same reason the public feed polls. Realtime on
 * `reports` opens a subscription to a table carrying sealed reporter contact,
 * and a dashboard that two people open a few times a week does not need one.
 *
 * Pauses when the tab is hidden. A backgrounded tab left open all week would
 * otherwise poll Supabase and Resend a few thousand times for nobody.
 */
export function AutoRefresh({ seconds = 30 }: { seconds?: number }) {
  const router = useRouter()
  const [on, setOn] = useState(true)
  const [at, setAt] = useState<string>('')

  useEffect(() => {
    if (!on) return
    const tick = () => {
      if (document.visibilityState !== 'visible') return
      router.refresh()
      setAt(new Date().toLocaleTimeString())
    }
    const id = setInterval(tick, seconds * 1000)
    return () => clearInterval(id)
  }, [on, seconds, router])

  return (
    <button type="button" className="xtx-ghost" onClick={() => setOn(v => !v)}
      title={at ? `last refreshed ${at}` : 'refreshes on an interval'}>
      <span className={on ? 'xtx-dot is-live' : 'xtx-dot'} />
      {on ? `Live · ${seconds}s` : 'Paused'}
    </button>
  )
}
