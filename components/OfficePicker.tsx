'use client'

import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { fmt } from '@/lib/format'
import { pick, strings, type Lang } from '@/lib/i18n'
import { BRANCHES, COMMON_OFFICES, OFFICES, officeById, searchOffices, type Office } from '@/lib/registry/offices'

/**
 * The office field: browse the grouped list, or search it.
 *
 * A native <select> holding 190 offices is browsable in theory and unusable in
 * practice, so this keeps the grouping for anyone who wants to scroll and adds
 * the far faster path of typing a few letters. Matching runs over the Bangla
 * name, the English name and the `alias` acronyms, so দুদক and ACC both reach
 * the Anti-Corruption Commission.
 *
 * SHAPED LIKE components/Dropdown. The trigger is a button showing the current
 * office, the search field lives inside the open panel, and the chosen row is
 * ticked. It used to be one input that showed the office at rest and the query
 * while open, which made the field the only one on the form whose text vanished
 * when you clicked it, and left the answer unreadable for as long as you were
 * choosing. Two controls, each doing one thing.
 *
 * It is not Dropdown itself, and the difference is the grouping: this list
 * arrives in sections (the common offices, then a section per branch of the
 * state) and Dropdown takes a flat list. Flattening 190 offices to make one
 * component out of two would cost the reader the only structure the registry
 * has. The look is shared; the list is not.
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
  /** Empty by default, and it should stay that way on any form that files a
   *  report. This used to pre-select the union land office, so a reporter who
   *  never opened the field filed against an office they had not named and may
   *  never have visited. See COMMON_OFFICES for why land in particular was the
   *  wrong thing to guess. */
  defaultValue?: string
  onChange?: (id: string) => void
  className?: string
}

type Section = { label: string; items: Office[] }

export default function OfficePicker({
  lang, name = 'officeId', value, defaultValue = '', onChange, className = '',
}: Props) {
  const s = strings(lang)
  const f = fmt(lang)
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

  // Focus follows the panel: into the search field on open, back to the trigger
  // on close. Anything else strands the keyboard on a control that is gone.
  useEffect(() => {
    if (open) inputRef.current?.focus()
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

  /** Shut the panel. Focus is left where it is: an outside click has already
   *  moved it somewhere the reader chose, and dragging it back to this field
   *  would fight them for it. */
  function close() {
    setOpen(false)
    setQuery('')
  }

  /** Shut it and take focus back to the trigger. For Escape and for choosing,
   *  where the focused element is about to stop existing. */
  function dismiss() {
    close()
    btnRef.current?.focus()
  }

  function choose(o: Office) {
    if (value === undefined) setInner(o.id)
    onChange?.(o.id)
    dismiss()
  }

  function onKeyDown(e: React.KeyboardEvent) {
    // Escape is stopped, not just handled: this field sits inside a stepped
    // form, and the panel must not close the step around it on the way out.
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

  let row = -1 // running index across sections, matched against `active`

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

        <div
          ref={listRef}
          id={listId}
          role="listbox"
          className="min-h-0 flex-1 overflow-y-auto"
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
        </div>
      )}
    </div>
  )
}
