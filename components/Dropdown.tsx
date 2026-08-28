'use client'

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'

export type DropdownOption = { value: string; label: string }

/**
 * A select whose list opens UNDER the field.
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
 * KEYBOARD. Everything a native select does: arrows, Home, End, Enter, Space,
 * Escape, and type-ahead. Focus stays on the trigger and the active option is
 * announced through `aria-activedescendant`, so the whole list does not need
 * to be walked to reach the end of it.
 *
 * The value leaves in a hidden input when `name` is given, so a server action
 * reads it exactly as it read the select. Callers holding several dropdowns
 * behind one field name (WherePicker) omit `name` and write their own.
 */
export default function Dropdown({
  value, onChange, options, placeholder, className = '', name, label, id: idIn,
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
}) {
  const [open, setOpen] = useState(false)
  const [drop, setDrop] = useState<'down' | 'up'>('down')
  const [room, setRoom] = useState(288)
  const [active, setActive] = useState(0)
  const boxRef = useRef<HTMLDivElement>(null)
  const btnRef = useRef<HTMLButtonElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const typed = useRef({ q: '', at: 0 })
  const auto = useId()
  const listId = idIn ?? auto

  const all: DropdownOption[] = placeholder
    ? [{ value: '', label: placeholder }, ...options]
    : options
  const chosen = all.find(o => o.value === value)
  const index = Math.max(0, all.findIndex(o => o.value === value))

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

  useEffect(() => {
    if (!open) return
    listRef.current?.children[active]?.scrollIntoView({ block: 'nearest' })
  }, [open, active])

  const show = (i: number) => { setActive(Math.max(0, Math.min(all.length - 1, i))); setOpen(true) }
  const choose = (i: number) => {
    const o = all[i]
    if (o) onChange(o.value)
    setOpen(false)
    btnRef.current?.focus()
  }

  const onKey = (e: React.KeyboardEvent) => {
    switch (e.key) {
      case 'ArrowDown': e.preventDefault(); return show(open ? active + 1 : index)
      case 'ArrowUp':   e.preventDefault(); return show(open ? active - 1 : index)
      case 'Home':      if (!open) return; e.preventDefault(); return show(0)
      case 'End':       if (!open) return; e.preventDefault(); return show(all.length - 1)
      case 'Enter':     e.preventDefault(); return open ? choose(active) : show(index)
      case ' ':         if (open && typed.current.q) break; e.preventDefault(); return open ? choose(active) : show(index)
      case 'Escape':    if (!open) return; e.stopPropagation(); e.preventDefault(); return setOpen(false)
      case 'Tab':       setOpen(false); return
    }
    // Type-ahead. A twenty-item list is faster to type at than to arrow down.
    if (e.key.length !== 1 || e.metaKey || e.ctrlKey || e.altKey) return
    const now = e.timeStamp
    typed.current.q = now - typed.current.at > 900 ? e.key : typed.current.q + e.key
    typed.current.at = now
    const q = typed.current.q.toLowerCase()
    const from = open ? active : index
    const hit = all.findIndex((o, i) => i > (q.length > 1 ? from - 1 : from) && o.label.toLowerCase().startsWith(q))
    const at = hit >= 0 ? hit : all.findIndex(o => o.label.toLowerCase().startsWith(q))
    if (at >= 0) { e.preventDefault(); show(at) }
  }

  return (
    <div ref={boxRef} className="relative">
      {name && <input type="hidden" name={name} value={value} />}

      <button
        ref={btnRef}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        aria-label={label}
        onClick={() => (open ? setOpen(false) : show(index))}
        onKeyDown={onKey}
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
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label={label}
          style={{ maxHeight: room }}
          // min-w-max so a narrow field (the feed filters are 11rem) does not
          // truncate its own options; capped at the viewport so it cannot.
          // Flush against the field, not floating 6px off it: the list is the
          // field's own list and a gap makes it read as a separate surface
          // hovering over the form. The shared edge is why the border collapses
          // to three sides on the side it meets.
          className={`absolute left-0 z-30 w-full max-w-[calc(100vw-2.5rem)] min-w-max overflow-y-auto border border-line bg-paper py-1 shadow-lg ${
            drop === 'up' ? 'bottom-full border-b-0' : 'top-full border-t-0'
          }`}
        >
          {all.map((o, i) => (
            <li key={o.value || `_${i}`}>
              <button
                type="button"
                id={`${listId}-${i}`}
                role="option"
                aria-selected={o.value === value}
                tabIndex={-1}
                onClick={() => choose(i)}
                onMouseMove={() => setActive(i)}
                // The chosen row is filled, not tinted. A tint is what the
                // keyboard cursor uses as it moves, and when the two were a
                // shade apart the list could not answer "which one is set" at
                // a glance. Solid brand for the answer, tint for the cursor.
                className={`block w-full px-3.5 py-2 text-left text-sm transition ${
                  o.value === value
                    ? 'bg-brand font-medium text-white'
                    : `${o.value ? 'text-ink' : 'text-ink-mute'} ${i === active ? 'bg-brand-tint' : ''}`
                }`}
              >
                {o.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
