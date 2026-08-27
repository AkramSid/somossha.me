'use client'

import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { fmt } from '@/lib/format'
import { pick, strings, type Lang } from '@/lib/i18n'
import { BRANCHES, COMMON_OFFICES, OFFICES, officeById, searchOffices, type Office } from '@/lib/registry/offices'

/**
 * The office field: type to search, or browse the same grouped list as before.
 *
 * A native <select> holding 190 offices is browsable in theory and unusable in
 * practice, so this keeps the grouping for anyone who wants to scroll and adds
 * the far faster path of typing a few letters. Matching runs over the Bangla
 * name, the English name and the `alias` acronyms, so দুদক and ACC both reach
 * the Anti-Corruption Commission.
 *
 * The chosen id still leaves in a hidden input under the same field name, so
 * every server action reads it exactly as it read the select.
 */

type Props = {
  lang: Lang
  /** Field name in the submitted form. */
  name?: string
  /** Controlled id. Omit to let the component hold its own. */
  value?: string
  defaultValue?: string
  onChange?: (id: string) => void
  className?: string
}

type Section = { label: string; items: Office[] }

export default function OfficePicker({
  lang, name = 'officeId', value, defaultValue = 'land_office', onChange, className = '',
}: Props) {
  const s = strings(lang)
  const f = fmt(lang)
  const [inner, setInner] = useState(defaultValue)
  const id = value ?? inner
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const listId = useId()

  const selected = officeById(id)
  const label = selected ? pick(selected, lang) : ''

  // Empty query browses the grouped registry; a query flattens to a ranked list.
  const sections: Section[] = useMemo(() => {
    if (query.trim()) {
      const hits = searchOffices(query)
      return hits.length ? [{ label: s.form.officeCount(f.num(hits.length)), items: hits }] : []
    }
    return [
      { label: s.form.officeCommon, items: COMMON_OFFICES.map(x => officeById(x)).filter(Boolean) as Office[] },
      ...BRANCHES.map(b => ({ label: pick(b, lang), items: OFFICES.filter(o => o.branch === b.id) })),
    ]
  }, [query, lang, s, f])

  // One flat list for keyboard movement; the sections are only how it is drawn.
  const flat = useMemo(() => sections.flatMap(sec => sec.items), [sections])

  // Close on outside click or Escape
  useEffect(() => {
    if (!open) return
    function onDown(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) close()
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  // Keep the highlighted row in view while arrowing through 190 offices.
  useEffect(() => {
    if (!open) return
    listRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [active, open])

  function open_() {
    setOpen(true)
    setActive(0)
  }

  function close() {
    setOpen(false)
    setQuery('')
  }

  function choose(o: Office) {
    if (value === undefined) setInner(o.id)
    onChange?.(o.id)
    close()
    inputRef.current?.blur()
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Escape') { close(); return }
    if (e.key === 'Tab') { close(); return }
    if (!open && (e.key === 'ArrowDown' || e.key === 'Enter')) { open_(); e.preventDefault(); return }
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(i => Math.min(i + 1, flat.length - 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(i => Math.max(i - 1, 0)) }
    else if (e.key === 'Enter') {
      e.preventDefault()
      const o = flat[active]
      if (o) choose(o)
    }
  }

  let row = -1 // running index across sections, matched against `active`

  return (
    <div ref={rootRef} className="relative">
      <input type="hidden" name={name} value={id} />

      <div className="relative">
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && flat[active] ? `${listId}-${flat[active].id}` : undefined}
          autoComplete="off"
          className={`w-full rounded-md border border-line bg-paper py-2.5 pr-9 pl-3 text-ink outline-none transition placeholder:text-ink-mute focus:border-brand ${className}`}
          value={open ? query : label}
          placeholder={s.form.officeSearch}
          onFocus={open_}
          onClick={open_}
          onChange={e => { setQuery(e.target.value); setActive(0); setOpen(true) }}
          onKeyDown={onKeyDown}
        />
        <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-ink-mute">
          {/* A magnifier while typing, a chevron at rest: the field says which it is. */}
          {open ? (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" className="h-4 w-4">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.8-3.8" />
            </svg>
          ) : (
            <svg viewBox="0 0 16 16" fill="currentColor" className="h-3.5 w-3.5">
              <path d="M4.427 6.427l3.396 3.396a.25.25 0 00.354 0l3.396-3.396A.25.25 0 0011.396 6H4.604a.25.25 0 00-.177.427z" />
            </svg>
          )}
        </span>
      </div>

      {open && (
        <div
          ref={listRef}
          id={listId}
          role="listbox"
          className="absolute z-30 mt-1 max-h-72 w-full overflow-y-auto rounded-md border border-line bg-paper shadow-xl"
        >
          {sections.length === 0 && (
            <p className="mb-0 px-3 py-4 text-sm text-ink-soft">{s.form.officeNoMatch}</p>
          )}
          {sections.map(sec => (
            <div key={sec.label}>
              <p className="mb-0 border-b border-line bg-paper-dim px-3 py-1.5 text-xs font-medium tracking-wide text-ink-mute">
                {sec.label}
              </p>
              {sec.items.map(o => {
                row += 1
                const isActive = row === active
                return (
                  <button
                    key={o.id}
                    id={`${listId}-${o.id}`}
                    type="button"
                    role="option"
                    aria-selected={o.id === id}
                    data-active={isActive}
                    onMouseEnter={() => setActive(flat.indexOf(o))}
                    onClick={() => choose(o)}
                    className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition ${
                      isActive ? 'bg-brand-tint text-brand' : 'text-ink-soft'
                    }`}
                  >
                    <span className={`w-3 shrink-0 ${o.id === id ? 'text-brand' : 'text-transparent'}`}>✓</span>
                    <span className="min-w-0 flex-1">{pick(o, lang)}</span>
                  </button>
                )
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
