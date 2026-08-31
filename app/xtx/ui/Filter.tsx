'use client'

import { useState, useMemo } from 'react'

/**
 * Filter a table on the client, over rows the server already sent.
 *
 * No round trip, because the whole table is a few hundred rows and a query
 * parameter per keystroke would put a Supabase read behind every letter typed.
 * If this ever holds tens of thousands of rows it has to move server-side, and
 * the tell will be the paint, not a metric.
 */
export function Filtered<T>({
  rows, match, render, facets, placeholder,
}: {
  rows: T[]
  match: (row: T, q: string) => boolean
  render: (rows: T[]) => React.ReactNode
  /** Optional one-click narrowings, e.g. by delivery state. */
  facets?: { key: string; label: string; test: (row: T) => boolean }[]
  placeholder?: string
}) {
  const [q, setQ] = useState('')
  const [facet, setFacet] = useState<string | null>(null)

  const shown = useMemo(() => {
    const f = facets?.find(x => x.key === facet)
    let out = f ? rows.filter(f.test) : rows
    const needle = q.trim().toLowerCase()
    if (needle) out = out.filter(r => match(r, needle))
    return out
  }, [rows, q, facet, facets, match])

  return (
    <>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', margin: '0 0 10px' }}>
        <input type="search" value={q} onChange={e => setQ(e.target.value)}
          placeholder={placeholder ?? 'filter'} style={{ flex: '1 1 220px', minWidth: 160 }} />
        {facets?.map(f => (
          <button key={f.key} type="button"
            className={facet === f.key ? 'xtx-ghost' : 'xtx-ghost'}
            style={facet === f.key ? { borderColor: 'var(--color-brand)', color: 'var(--color-brand)' } : undefined}
            onClick={() => setFacet(facet === f.key ? null : f.key)}>
            {f.label}
          </button>
        ))}
        <span className="xtx-sub">{shown.length.toLocaleString()} of {rows.length.toLocaleString()}</span>
      </div>
      {render(shown)}
    </>
  )
}
