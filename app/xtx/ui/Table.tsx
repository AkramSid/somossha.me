'use client'

import { useState } from 'react'

/**
 * The one table on this dashboard. Reports, Outreach and Mail all show a few
 * hundred to a few thousand rows of different shapes and want the same four
 * things done to them, so they get the same component rather than three tables
 * that drift.
 *
 * EVERYTHING IS CLIENT-SIDE, over rows the server already sent: a query
 * parameter per keystroke would put a Supabase read behind every letter typed.
 * The tell for when that stops being right is the paint, not a metric. This
 * replaced ui/Filter.tsx, which did the search and the facets but not the
 * sorting, the row detail or the windowing, and which no page still used.
 *
 * IT DOES NOT PAGINATE, IT REVEALS. Mail can hold two thousand messages and
 * painting all of them costs a visible beat on open, so the table draws a
 * window and grows it on request. That is not paging: the count above always
 * reports the whole match, so a filter never silently hides a row behind a
 * page number nobody clicked to.
 *
 * SORTING IS THREE-STATE. Click a header to sort, click again to reverse,
 * click a third time to go back to the order the server sent -- which for
 * every table here is newest first, and is the order an operator actually
 * wants to return to.
 */

export type Column<T> = {
  key: string
  label: string
  /** Right-aligns and tabular-numbers the cell. */
  num?: boolean
  /** Makes the header clickable. Return null for "no value", which always
   *  sorts last in both directions rather than pretending to be zero. */
  sort?: (row: T) => string | number | null
  render: (row: T) => React.ReactNode
}

/** One narrowing control. `mode` decides whether its options are exclusive. */
export type FacetGroup<T> = {
  label: string
  /** 'one': picking an option replaces the choice, as statuses must.
   *  'many': options stack, and stacking means AND. */
  mode: 'one' | 'many'
  options: { key: string; label: string; test: (row: T) => boolean }[]
}

const STEP = 150

export function DataTable<T>({
  rows, columns, rowKey, match, placeholder, facets, detail, empty, caption,
}: {
  rows: T[]
  columns: Column<T>[]
  rowKey: (row: T) => string
  /** Free-text search. Omit to hide the search box. */
  match?: (row: T, q: string) => boolean
  placeholder?: string
  facets?: FacetGroup<T>[]
  /** Renders under a row when it is opened. Omit for a flat table. */
  detail?: (row: T) => React.ReactNode
  empty?: React.ReactNode
  caption?: React.ReactNode
}) {
  const [q, setQ] = useState('')
  const [picked, setPicked] = useState<Record<string, string[]>>({})
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 } | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [limit, setLimit] = useState(STEP)

  const toggle = (group: FacetGroup<T>, key: string) => {
    setLimit(STEP)
    setPicked(p => {
      const had = p[group.label] ?? []
      if (had.includes(key)) return { ...p, [group.label]: had.filter(k => k !== key) }
      return { ...p, [group.label]: group.mode === 'one' ? [key] : [...had, key] }
    })
  }

  let shown = rows
  for (const group of facets ?? []) {
    const keys = picked[group.label] ?? []
    if (keys.length === 0) continue
    const tests = group.options.filter(o => keys.includes(o.key)).map(o => o.test)
    // 'one' can only ever hold a single test, so both modes are an AND here.
    shown = shown.filter(r => tests.every(t => t(r)))
  }
  const needle = q.trim().toLowerCase()
  if (needle && match) shown = shown.filter(r => match(r, needle))

  if (sort) {
    const col = columns.find(c => c.key === sort.key)
    if (col?.sort) {
      const get = col.sort
      shown = [...shown].sort((a, b) => {
        const x = get(a), y = get(b)
        if (x === null && y === null) return 0
        if (x === null) return 1   // absent sorts last whichever way we are going
        if (y === null) return -1
        return (typeof x === 'number' && typeof y === 'number'
          ? x - y
          : String(x).localeCompare(String(y))) * sort.dir
      })
    }
  }

  const head = (col: Column<T>) => {
    if (!col.sort) return <th key={col.key} className={col.num ? 'num' : undefined}>{col.label}</th>
    const on = sort?.key === col.key
    return (
      <th key={col.key} className={col.num ? 'num' : undefined}>
        <button type="button" className={on ? 'xtx-sort is-on' : 'xtx-sort'}
          aria-label={`Sort by ${col.label}`}
          onClick={() => setSort(s =>
            s?.key !== col.key ? { key: col.key, dir: 1 }
              : s.dir === 1 ? { key: col.key, dir: -1 }
                : null)}>
          {col.label}
          <span aria-hidden="true" className="xtx-caret">{on ? (sort!.dir === 1 ? '▲' : '▼') : '·'}</span>
        </button>
      </th>
    )
  }

  const anyFilter = needle.length > 0 || Object.values(picked).some(v => v.length > 0)

  return (
    <>
      <div className="xtx-tools">
        {match ? (
          <input type="search" value={q} placeholder={placeholder ?? 'filter'}
            onChange={e => { setQ(e.target.value); setLimit(STEP) }}
            style={{ flex: '1 1 240px', minWidth: 160 }} />
        ) : null}

        {(facets ?? []).map(group => (
          <div key={group.label} className="xtx-facet">
            <span className="xtx-label">{group.label}</span>
            {group.options.map(o => {
              const on = (picked[group.label] ?? []).includes(o.key)
              return (
                <button key={o.key} type="button" aria-pressed={on}
                  className={on ? 'xtx-pill is-on' : 'xtx-pill'}
                  onClick={() => toggle(group, o.key)}>
                  {o.label}
                </button>
              )
            })}
          </div>
        ))}

        <span className="xtx-sub xtx-count">
          {shown.length.toLocaleString()} of {rows.length.toLocaleString()}
        </span>
        {anyFilter ? (
          <button type="button" className="xtx-ghost"
            onClick={() => { setQ(''); setPicked({}); setLimit(STEP) }}>Reset</button>
        ) : null}
      </div>

      {caption ? <p className="xtx-sub" style={{ margin: '0 0 10px' }}>{caption}</p> : null}

      {shown.length === 0 ? (
        <p className="xtx-sub">{empty ?? 'Nothing matches.'}</p>
      ) : (
        <>
          <div className="xtx-scroll">
            <table>
              <thead>
                <tr>
                  {detail ? <th className="xtx-open-h"><span className="xtx-sr">Detail</span></th> : null}
                  {columns.map(head)}
                </tr>
              </thead>
              <tbody>
                {shown.slice(0, limit).map(row => {
                  const id = rowKey(row)
                  const isOpen = open === id
                  return (
                    <Row key={id} id={id} row={row} columns={columns} detail={detail}
                      isOpen={isOpen} onToggle={() => setOpen(isOpen ? null : id)} />
                  )
                })}
              </tbody>
            </table>
          </div>

          {shown.length > limit ? (
            <button type="button" className="xtx-ghost" style={{ marginTop: 10 }}
              onClick={() => setLimit(n => n + STEP)}>
              Show {Math.min(STEP, shown.length - limit).toLocaleString()} more
              <span className="xtx-sub">{(shown.length - limit).toLocaleString()} left</span>
            </button>
          ) : null}
        </>
      )}
    </>
  )
}

function Row<T>({
  id, row, columns, detail, isOpen, onToggle,
}: {
  id: string
  row: T
  columns: Column<T>[]
  detail?: (row: T) => React.ReactNode
  isOpen: boolean
  onToggle: () => void
}) {
  return (
    <>
      <tr className={isOpen ? 'is-open' : undefined}>
        {detail ? (
          <td className="xtx-open-c">
            <button type="button" className="xtx-open" aria-expanded={isOpen}
              aria-controls={`d-${id}`} onClick={onToggle}>
              <span aria-hidden="true" className={isOpen ? 'xtx-caret is-open' : 'xtx-caret'}>›</span>
              <span className="xtx-sr">{isOpen ? 'Hide detail' : 'Show detail'}</span>
            </button>
          </td>
        ) : null}
        {columns.map(c => (
          <td key={c.key} className={c.num ? 'num' : undefined}>{c.render(row)}</td>
        ))}
      </tr>
      {detail && isOpen ? (
        <tr id={`d-${id}`} className="xtx-detail">
          <td colSpan={columns.length + 1}>{detail(row)}</td>
        </tr>
      ) : null}
    </>
  )
}
