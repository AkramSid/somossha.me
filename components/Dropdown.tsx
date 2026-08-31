'use client'

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useParams } from 'next/navigation'
import { isLang, strings, type Lang } from '@/lib/i18n'

export type DropdownOption = {
  value: string
  label: string
  /** Extra text the search matches on but never shows: the other language's
   *  name, an acronym, a district. Matching only the visible label means an
   *  English reader cannot find "নরসিংদী" by typing "Nars". */
  keywords?: string
}

/**
 * A select whose list opens UNDER the field, and which can be typed into.
 *
 * A native `<select>` hands its popup to the operating system, and on macOS
 * that popup is drawn OVER the control, anchored so the current choice sits
 * where the field was. On a form the effect is that the question disappears
 * the moment you go to answer it: the list covers the label, the field, and
 * usually the field above it too. On a twenty-item list, as the upazila one
 * is, it covers most of the form. Nobody can check what they are answering
 * while they answer it.
 *
 * So the list is drawn by the page instead, below the field, the way the
 * complaint picker in ReportPicker already did it. The field stays visible
 * and stays put.
 *
 * It flips above only when the field is close enough to the bottom of the
 * window that a downward list would be a sliver. Even then it opens beside
 * the trigger rather than on top of it.
 *
 * SEARCH. Past `SEARCH_AT` options the panel opens with a search field at the
 * top and the list filters as you type. Type-ahead alone (which this had, and
 * still has when the panel is shut) only jumps to a PREFIX, so on the 495-row
 * upazila list it can reach "Savar" from "sav" and can never reach it from
 * "sadar upo". A list long enough to need scrolling is long enough to need
 * searching, and below the threshold a search box is a control that costs a
 * keystroke and saves none.
 *
 * The threshold is on the count, not on the caller, so every field crosses it
 * on the same rule and no page has to decide. This is the one dropdown on the
 * site: the office picker, the feed filters, the where picker and the report
 * form all render it, so a change here is a change everywhere.
 *
 * KEYBOARD. Everything a native select does: arrows, Home, End, Enter, Space,
 * Escape, and type-ahead. While the search field is open, typing goes to it
 * and the arrows still drive the list, which is the standard combobox-in-a-
 * popup arrangement: the trigger owns `aria-expanded`, the input owns
 * `aria-activedescendant`, and focus is only ever in one of the two.
 *
 * The value leaves in a hidden input when `name` is given, so a server action
 * reads it exactly as it read the select. Callers holding several dropdowns
 * behind one field name (WherePicker) omit `name` and write their own.
 */

/** Options at or above this many get a search field. Below it, type-ahead. */
export const SEARCH_AT = 8

/** Case- and script-insensitive contains, over the label and the keywords. */
const matches = (o: DropdownOption, q: string) =>
  `${o.label} ${o.keywords ?? ''}`.toLowerCase().includes(q)

export default function Dropdown({
  value, onChange, options, placeholder, className = '', name, label, id: idIn,
  searchPlaceholder, noMatchLabel,
}: {
  value: string
  onChange: (v: string) => void
  options: DropdownOption[]
  /** Shown when nothing is chosen, and offered as the empty option. Omit to require a choice. */
  placeholder?: string
  /** The field styling, so a dropdown matches the inputs around it. */
  className?: string
  /** Emits a hidden input under this name. Omit if the caller writes its own. */
  name?: string
  /** For screen readers, when the visible label is a separate element. */
  label?: string
  id?: string
  /** Placeholder for the search field. Falls back to the accessible label. */
  searchPlaceholder?: string
  /** Shown when a query matches nothing. Defaults to the route's own language:
   *  every dropdown but the transparency grid used to leave this unset and fall
   *  back to a bare dash, which reads as a rendering bug rather than an answer. */
  noMatchLabel?: string
}) {
  // Read from the route rather than taken as a prop, so the default is right in
  // both languages without touching a dozen call sites. Dropdowns only ever
  // render under /[lang], and `isLang` falls back to Bengali off it.
  const rawLang = String(useParams()?.lang ?? 'bn')
  const lang: Lang = isLang(rawLang) ? rawLang : 'bn'
  const noMatch = noMatchLabel ?? strings(lang).grid.noMatch

  const [open, setOpen] = useState(false)
  const [drop, setDrop] = useState<'down' | 'up'>('down')
  const [room, setRoom] = useState(288)
  const [active, setActive] = useState(0)
  const [query, setQuery] = useState('')
  const boxRef = useRef<HTMLDivElement>(null)
  const btnRef = useRef<HTMLButtonElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const typed = useRef({ q: '', at: 0 })
  const auto = useId()
  const listId = idIn ?? auto

  const all: DropdownOption[] = useMemo(() => (
    placeholder ? [{ value: '', label: placeholder }, ...options] : options
  ), [options, placeholder])

  const searchable = all.length >= SEARCH_AT
  const q = query.trim().toLowerCase()
  // The placeholder row is an action ("clear this field"), not a candidate, so
  // it drops out of a search rather than matching every query on its own text.
  const shown = useMemo(() => (
    q ? all.filter(o => o.value !== '' && matches(o, q)) : all
  ), [all, q])

  const chosen = all.find(o => o.value === value)
  const index = Math.max(0, shown.findIndex(o => o.value === value))

  // Below unless below is unusable. Measured at open, because the answer
  // depends on where the page happens to be scrolled to.
  useLayoutEffect(() => {
    if (!open) return
    const r = btnRef.current?.getBoundingClientRect()
    if (!r) return
    const below = window.innerHeight - r.bottom - 12
    const above = r.top - 12
    const up = below < 200 && above > below
    setDrop(up ? 'up' : 'down')
    setRoom(Math.max(160, Math.min(288, up ? above : below)))
  }, [open])

  // Close on an outside click. Escape is handled on the trigger, so it cannot
  // close a panel this sits inside on the way past.
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  // Focus the search field on open, so the panel can be typed at immediately.
  // Without a search field focus stays on the trigger, which is what a select
  // does and what the type-ahead below expects.
  useEffect(() => {
    if (open && searchable) searchRef.current?.focus()
  }, [open, searchable])

  useEffect(() => {
    if (!open) return
    listRef.current?.children[active]?.scrollIntoView({ block: 'nearest' })
  }, [open, active])

  const openAt = (i: number) => { setActive(Math.max(0, i)); setOpen(true) }
  const show = (i: number) => setActive(Math.max(0, Math.min(shown.length - 1, i)))
  const shut = () => { setOpen(false); setQuery(''); btnRef.current?.focus() }
  const choose = (i: number) => {
    const o = shown[i]
    if (o) onChange(o.value)
    shut()
  }

  /** Arrows, Enter, Escape. Shared by the trigger and the search field. */
  const move = (e: React.KeyboardEvent): boolean => {
    switch (e.key) {
      case 'ArrowDown': e.preventDefault(); if (open) show(active + 1); else openAt(index); return true
      case 'ArrowUp':   e.preventDefault(); if (open) show(active - 1); else openAt(index); return true
      case 'Home':      if (!open) return false; e.preventDefault(); show(0); return true
      case 'End':       if (!open) return false; e.preventDefault(); show(shown.length - 1); return true
      case 'Enter':     e.preventDefault(); if (open) choose(active); else openAt(index); return true
      // Escape is stopped, not just prevented: a dropdown inside a dialog or a
      // form step must not close the thing around it on the way out.
      case 'Escape':    if (!open) return false; e.stopPropagation(); e.preventDefault(); shut(); return true
      case 'Tab':       setOpen(false); return false
    }
    return false
  }

  const onTriggerKey = (e: React.KeyboardEvent) => {
    if (move(e)) return
    if (e.key === ' ') {
      e.preventDefault()
      if (open) choose(active); else openAt(index)
      return
    }
    // Type-ahead, for the short lists that have no search field. On a long list
    // the first letter opens the panel and the search field takes it from there.
    if (e.key.length !== 1 || e.metaKey || e.ctrlKey || e.altKey) return
    if (searchable) { e.preventDefault(); setQuery(e.key); openAt(0); return }
    const now = e.timeStamp
    typed.current.q = now - typed.current.at > 900 ? e.key : typed.current.q + e.key
    typed.current.at = now
    const t = typed.current.q.toLowerCase()
    const from = open ? active : index
    const hit = shown.findIndex((o, i) => i > (t.length > 1 ? from - 1 : from) && o.label.toLowerCase().startsWith(t))
    const at = hit >= 0 ? hit : shown.findIndex(o => o.label.toLowerCase().startsWith(t))
    if (at >= 0) { e.preventDefault(); openAt(at) }
  }

  return (
    <div ref={boxRef} className="relative">
      {name && <input type="hidden" name={name} value={value} />}

      <button
        ref={btnRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open && !searchable ? `${listId}-${active}` : undefined}
        aria-label={label}
        onClick={() => (open ? shut() : openAt(index))}
        onKeyDown={onTriggerKey}
        className={`${className} relative cursor-pointer pr-9 text-left`}
      >
        <span className={`block truncate ${chosen?.value ? '' : 'text-ink-mute'}`}>
          {chosen?.label ?? placeholder ?? ''}
        </span>
        <svg
          viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.6}
          aria-hidden="true"
          className={`pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-ink-mute transition-transform ${open ? 'rotate-180' : ''}`}
        >
          <path d="m5 7.5 5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && (
        // Flush against the field, not floating 6px off it: the list is the
        // field's own list and a gap makes it read as a separate surface
        // hovering over the form. The shared edge is why the border collapses
        // to three sides on the side it meets.
        // min-w-max so a narrow field (the feed filters are 11rem) does not
        // truncate its own options; capped at the viewport so it cannot.
        <div
          className={`rounded-surface absolute left-0 z-30 flex w-full max-w-[calc(100vw-2.5rem)] min-w-max flex-col border border-line bg-paper shadow-lg ${
            drop === 'up' ? 'bottom-full border-b-0' : 'top-full border-t-0'
          }`}
          style={{ maxHeight: room }}
        >
          {searchable && (
            <div className="relative shrink-0 border-b border-line">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}
                   strokeLinecap="round" aria-hidden="true"
                   className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-mute">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.8-3.8" />
              </svg>
              <input
                ref={searchRef}
                type="text"
                role="combobox"
                aria-expanded
                aria-controls={listId}
                aria-autocomplete="list"
                aria-activedescendant={`${listId}-${active}`}
                aria-label={searchPlaceholder ?? label}
                autoComplete="off"
                spellCheck={false}
                value={query}
                placeholder={searchPlaceholder ?? label ?? ''}
                onChange={e => { setQuery(e.target.value); setActive(0) }}
                onKeyDown={move}
                className="w-full bg-transparent py-2.5 pr-3 pl-9 text-sm text-ink outline-none placeholder:text-ink-mute"
              />
            </div>
          )}

          <ul
            ref={listRef}
            id={listId}
            role="listbox"
            aria-label={label}
            className="min-h-0 flex-1 overflow-y-auto py-1"
          >
            {shown.map((o, i) => (
              <li key={o.value || `_${i}`}>
                <button
                  type="button"
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={o.value === value}
                  tabIndex={-1}
                  onClick={() => choose(i)}
                  onMouseMove={() => setActive(i)}
                  // The chosen row is marked with a tick at its end and its
                  // label in brand, the same way the office picker has always
                  // marked it. It used to be a solid brand fill, which read
                  // correctly on a list you only scroll and badly on one you
                  // search: filtering makes rows appear and disappear under the
                  // cursor, and a full-width block moving around the panel
                  // looks like the selection is changing while you type. The
                  // tick stays where the eye left it.
                  className={`flex w-full items-center gap-2 px-3.5 py-2 text-left text-sm transition ${
                    i === active ? 'bg-brand-tint' : ''
                  } ${o.value === value ? 'font-medium text-brand' : o.value ? 'text-ink' : 'text-ink-mute'}`}
                >
                  <span className="min-w-0 flex-1 truncate">{o.label}</span>
                  <span aria-hidden="true" className={`shrink-0 ${o.value === value ? 'text-brand' : 'text-transparent'}`}>
                    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={2}
                         strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
                      <path d="m4 10.5 4 4 8-9" />
                    </svg>
                  </span>
                </button>
              </li>
            ))}
            {shown.length === 0 && (
              <li className="px-3.5 py-3 text-sm text-ink-mute">{noMatch}</li>
            )}
          </ul>
        </div>
      )}
    </div>
  )
}
