'use client'

import { useState, useTransition } from 'react'
import { restoreReport } from '../actions'

/**
 * Put a pulled report back in front of the public.
 *
 * The reason box is required and short-circuits at ten characters. This is the
 * only control on the dashboard that changes what a citizen can see, and a
 * reversal with no stated reason is one nobody can audit later -- including you,
 * six months from now, looking at a report you cannot remember restoring. The
 * note is appended to `reports.review_note`, which is the column that already
 * exists for exactly this.
 */
export function Restore({ id }: { id: string }) {
  const [why, setWhy] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, start] = useTransition()

  return (
    <form
      style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', marginTop: 8 }}
      onSubmit={e => {
        e.preventDefault()
        start(async () => {
          const res = await restoreReport(id, why)
          setMsg({ ok: res.ok, text: res.message })
          if (res.ok) setWhy('')
        })
      }}
    >
      <input
        type="text" value={why} onChange={e => setWhy(e.target.value)}
        placeholder="why this goes back up" style={{ flex: '1 1 260px', minWidth: 180 }}
        aria-label="reason for restoring"
      />
      <button type="submit" disabled={pending || why.trim().length < 10}>
        {pending ? 'Restoring' : 'Restore'}
      </button>
      {msg && (
        <span className="xtx-sub" style={{ color: msg.ok ? 'var(--color-ink)' : 'var(--color-brand)' }}>
          {msg.text}
        </span>
      )}
    </form>
  )
}
