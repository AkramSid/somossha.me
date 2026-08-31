'use client'

import { useMemo } from 'react'
import Dropdown, { type DropdownOption } from '@/components/Dropdown'
import type { FeedRow } from '@/lib/db'
import { fmt } from '@/lib/format'
import { pick, strings, type Lang } from '@/lib/i18n'
import { CATEGORIES, categoryById } from '@/lib/registry/categories'
import { DIVISIONS, districtById } from '@/lib/registry/geography'
import { officeById } from '@/lib/registry/offices'
import { SERVICE_RESULTS } from '@/lib/model/service'

export type Filters = {
  division: string
  category: string
  result: string
  q: string
}

export const EMPTY_FILTERS: Filters = { division: '', category: '', result: '', q: '' }

export const hasAnyFilter = (f: Filters): boolean =>
  !!(f.division || f.category || f.result || f.q.trim())

/**
 * Filtering, done in the browser over the rows already loaded.
 *
 * Deliberately not a server round trip. The feed holds the newest few dozen
 * complaints and the whole point of the panel is that it answers instantly
 * while someone is scanning it; a query per keystroke would be slower, would
 * put a filterable surface on the public anon key, and would let a crafted
 * request enumerate the ledger by parameter. Narrowing what is already on the
 * page can do none of those things.
 *
 * The consequence, stated rather than hidden: these filters narrow the visible
 * page, they do not search the whole ledger. `/explore` is where the full set
 * lives, and the count beside the filters always says how many of how many.
 */
export function applyFilters(rows: FeedRow[], f: Filters, lang: Lang): FeedRow[] {
  const q = f.q.trim().toLowerCase()
  return rows.filter(r => {
    if (f.division && r.divisionId !== f.division) return false
    if (f.category && !r.categories.includes(f.category)) return false
    if (f.result && r.serviceResult !== f.result) return false
    if (!q) return true
    // Match what the reader can actually see on the card, in their own
    // language: the subject, the office and the district.
    const hay = [
      r.subject,
      pick(officeById(r.officeId), lang),
      pick(districtById(r.districtId), lang),
      ...r.categories.map(c => pick(categoryById(c), lang)),
    ].join(' ').toLowerCase()
    return hay.includes(q)
  })
}

export default function FeedFilters({
  rows, shown, filters, onChange, lang,
}: {
  rows: FeedRow[]
  shown: number
  filters: Filters
  onChange: (f: Filters) => void
  lang: Lang
}) {
  const s = strings(lang)
  const f = fmt(lang)

  // Only offer values that are actually present. A dropdown listing all eight
  // divisions when the ledger holds two is a menu of dead ends.
  const divisions = useMemo(() => {
    const present = new Set(rows.map(r => r.divisionId))
    return DIVISIONS.filter(d => present.has(d.id))
  }, [rows])

  const categories = useMemo(() => {
    const present = new Set(rows.flatMap(r => r.categories))
    return CATEGORIES.filter(c => present.has(c.id))
  }, [rows])

  const results = useMemo(() => {
    const present = new Set(rows.map(r => r.serviceResult).filter(Boolean))
    return SERVICE_RESULTS.filter(r => present.has(r.id))
  }, [rows])

  const set = (patch: Partial<Filters>) => onChange({ ...filters, ...patch })
  const active = hasAnyFilter(filters)

  return (
    <div className="glass-soft mt-6 p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <span className="text-[11px] font-semibold tracking-[0.08em] text-ink-mute uppercase">
          {s.home.filters}
        </span>

        <label className="relative min-w-0 flex-1 sm:max-w-xs">
          <span className="sr-only">{s.home.filterSearch}</span>
          <svg
            viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.8}
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-mute"
          >
            <circle cx="9" cy="9" r="6" />
            <path d="m17 17-3.4-3.4" strokeLinecap="round" />
          </svg>
          <input
            type="search"
            value={filters.q}
            onChange={e => set({ q: e.target.value })}
            placeholder={s.home.filterSearchHint}
            className="rounded-surface w-full border border-line bg-paper py-2 pr-3 pl-9 text-sm text-ink outline-none transition placeholder:text-ink-mute focus:border-brand"
          />
        </label>

        {divisions.length > 1 && (
          <Select
            label={s.home.filterDivision}
            value={filters.division}
            onChange={v => set({ division: v })}
            all={s.home.filterAll}
            lang={lang}
            options={divisions.map(d => ({ value: d.id, label: pick(d, lang), keywords: `${d.bn} ${d.en}` }))}
          />
        )}

        {categories.length > 1 && (
          <Select
            label={s.home.filterCategory}
            value={filters.category}
            onChange={v => set({ category: v })}
            all={s.home.filterAll}
            lang={lang}
            options={categories.map(c => ({ value: c.id, label: pick(c, lang), keywords: `${c.bn} ${c.en}` }))}
          />
        )}

        {results.length > 1 && (
          <Select
            label={s.home.filterResult}
            value={filters.result}
            onChange={v => set({ result: v })}
            all={s.home.filterAll}
            lang={lang}
            options={results.map(r => ({ value: r.id, label: pick(r, lang), keywords: `${r.bn} ${r.en}` }))}
          />
        )}

        <span className="tnum ml-auto shrink-0 text-xs text-ink-mute">
          {s.home.showing(f.num(shown), f.num(rows.length))}
        </span>

        {active && (
          <button
            type="button"
            onClick={() => onChange(EMPTY_FILTERS)}
            className="rounded-surface shrink-0 border border-line bg-paper px-3 py-1.5 text-xs font-medium text-ink-soft transition hover:border-brand hover:text-brand"
          >
            {s.home.filterClear}
          </button>
        )}
      </div>
    </div>
  )
}

function Select({
  label, value, onChange, options, all, lang,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  options: DropdownOption[]
  all: string
  lang: Lang
}) {
  const s = strings(lang)
  return (
    <div className="min-w-0 max-w-[11rem]">
      <Dropdown
        value={value}
        onChange={onChange}
        label={label}
        placeholder={`${label}: ${all}`}
        options={options}
        searchPlaceholder={s.grid.search}
        noMatchLabel={s.grid.noMatch}
        className={`rounded-surface w-full border bg-paper px-3 py-2 text-sm outline-none transition focus:border-brand ${
          value ? 'border-brand bg-brand-tint font-medium text-brand' : 'border-line text-ink-soft'
        }`}
      />
    </div>
  )
}
