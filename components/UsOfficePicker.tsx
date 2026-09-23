'use client'

import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { strings, type UsLang } from '@/lib/us-i18n'
import {
  US_BRANCHES, US_COMMON_OFFICES, US_OFFICES, usOfficeById, searchUsOffices, type USOffice,
} from '@/lib/registry/us-offices'

/**
 * The office field: browse the grouped list, or search it. Sibling of
 * `OfficePicker.tsx` — same grouped-search-panel shape (the common offices
 * first, then a section per branch), reading the US registry instead. Office
 * names are shown in English only regardless of `lang` (see
 * lib/registry/us-offices.ts's `US_OFFICE_KIND_ES` comment: proper nouns stay
 * English even on Spanish federal pages), so this picker only needs `lang`
 * for its own chrome text.
 */
type Props = {
  lang: UsLang
  name?: string
  value?: string
  defaultValue?: string
  onChange?: (id: string) => void
  className?: string
}

type Section = { label: string; items: USOffice[] }

export default function UsOfficePicker({
  lang, name = 'officeId', value, defaultValue = '', onChange, className = '',
}: Props) {
  const s = strings(lang)
  const [inner, setInner] = useState(defaultValue)
  const id = value ?? inner
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const rootRef = useRef<HTMLDivElement>(null)
  const btnRef = useRef<HTMLButtonElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const listId = useId()

  const selected = usOfficeById(id)
  const label = selected?.en ?? ''

  const sections: Section[] = useMemo(() => {
    if (query.trim()) {
      const hits = searchUsOffices(query)
      return hits.length ? [{ label: s.form.officeCount(String(hits.length)), items: hits }] : []
    }
    return [
      { label: s.form.officeCommon, items: US_COMMON_OFFICES.map(x => usOfficeById(x)).filter(Boolean) as USOffice[] },
      ...US_BRANCHES.map(b => ({
        label: lang === 'es' ? b.es : b.en,
        items: US_OFFICES.filter(o => o.branch === b.id),
      })),
    ]
  }, [query, lang, s])

  const flat = useMemo(() => sections.flatMap(sec => sec.items), [sections])

  useEffect(() => {
    if (!open) return
    function onDown(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) close()
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  useEffect(() => {
    if (open) inputRef.current?.focus()
  }, [open])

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

  function dismiss() {
    close()
    btnRef.current?.focus()
  }

  function choose(o: USOffice) {
    if (value === undefined) setInner(o.id)
    onChange?.(o.id)
    dismiss()
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Escape') {
      if (!open) return
      e.stopPropagation(); e.preventDefault(); dismiss(); return
    }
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

  let row = -1

  return (
    <div ref={rootRef} className="relative">
      <input type="hidden" name={name} value={id} />

      <button
        ref={btnRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => (open ? close() : open_())}
        onKeyDown={onKeyDown}
        className={`relative w-full cursor-pointer border border-line bg-paper py-2.5 pr-9 pl-3 text-left text-ink outline-none transition focus:border-brand ${className}`}
      >
        <span className={`block truncate ${label ? '' : 'text-ink-mute'}`}>
          {label || s.form.officeSearch}
        </span>
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.6} aria-hidden="true"
             className={`pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-ink-mute transition-transform ${open ? 'rotate-180' : ''}`}>
          <path d="m5 7.5 5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && (
        <div className="absolute top-full left-0 z-30 flex max-h-72 w-full flex-col border border-line border-t-0 bg-paper shadow-lg">
          <div className="relative shrink-0 border-b border-line">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}
                 strokeLinecap="round" aria-hidden="true"
                 className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-mute">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.8-3.8" />
            </svg>
            <input
              ref={inputRef}
              type="text"
              role="combobox"
              aria-expanded
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={flat[active] ? `${listId}-${flat[active].id}` : undefined}
              autoComplete="off"
              spellCheck={false}
              className="w-full bg-transparent py-2.5 pr-3 pl-9 text-sm text-ink outline-none placeholder:text-ink-mute"
              value={query}
              placeholder={s.form.officeSearch}
              onChange={e => { setQuery(e.target.value); setActive(0) }}
              onKeyDown={onKeyDown}
            />
          </div>

          <div ref={listRef} id={listId} role="listbox" className="min-h-0 flex-1 overflow-y-auto">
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
                      <span className="min-w-0 flex-1">{o.en}</span>
                    </button>
                  )
                })}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
