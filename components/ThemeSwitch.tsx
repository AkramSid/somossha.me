'use client'

import { useSyncExternalStore } from 'react'
import { strings, type Lang } from '@/lib/i18n'

/**
 * Light, dark, or whatever the phone says.
 *
 * THREE STATES AND NOT TWO. A two-way toggle has to pick a starting side, and
 * whichever it picks it is wrong for half the readers and it stops following
 * the phone the moment anybody touches it. The third state is the only one that
 * can say "keep doing what you were doing", and it is the default, so a reader
 * who never comes near this control gets their own setting and gets it again
 * when it changes at sunset.
 *
 * SYSTEM IS THE ABSENCE OF AN ATTRIBUTE, not a value of one. `system` removes
 * `data-theme` from <html> and lets the `prefers-color-scheme` block in
 * globals.css decide, which means the page still themes correctly for a reader
 * with JavaScript off. An implementation that resolved `system` here and wrote
 * `data-theme="dark"` would be simpler and would leave those readers on light.
 *
 * READ THROUGH useSyncExternalStore, because localStorage IS an external
 * store and this is the case that API exists for. The server snapshot is
 * `system`, so the first client render matches the server's markup instead of
 * React discarding the tree over it, and the real value arrives on the same
 * commit. It also gets cross-tab sync for one line: a reader who switches to
 * dark in one tab sees the other tab's control agree.
 */
type Choice = 'light' | 'dark' | 'system'

const KEY = 'somossha-theme'

/** Written here and read by the inline script in app/[lang]/layout.tsx. The two
 *  must agree on this string or the page paints one theme and marks another. */
export function apply(choice: Choice) {
  const el = document.documentElement
  if (choice === 'system') el.removeAttribute('data-theme')
  else el.setAttribute('data-theme', choice)
  try {
    if (choice === 'system') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, choice)
  } catch {
    // Private mode, or storage disabled. The choice still applies to this page;
    // it just will not survive a reload, which is the honest degradation.
  }
}

/** Local subscribers, plus the `storage` event for the other tabs. */
const watchers = new Set<() => void>()
const subscribe = (fn: () => void) => {
  watchers.add(fn)
  window.addEventListener('storage', fn)
  return () => { watchers.delete(fn); window.removeEventListener('storage', fn) }
}
const announce = () => { for (const fn of watchers) fn() }

/** A plain string, so React's value comparison is enough and nothing has to be
 *  cached to keep the snapshot stable between renders. */
const read = (): Choice => {
  try {
    const saved = localStorage.getItem(KEY)
    return saved === 'dark' || saved === 'light' ? saved : 'system'
  } catch {
    // Private mode or storage disabled. System is the default and the honest
    // answer: nothing was stored, so nothing was chosen.
    return 'system'
  }
}

// The US surface's own bilingual catalog (English/Spanish) is a sibling of
// this file's `strings()`, not an extension of it — see lib/us-i18n.ts. Rather
// than import a second catalog here and choose between them, the three labels
// this control needs are inlined for 'es', which keeps this file's only
// dependency the one BD already trusted it with.
const ES_THEME = { label: 'Tema', light: 'Claro', dark: 'Oscuro', system: 'Sistema' } as const

export default function ThemeSwitch({ lang }: { lang: Lang | 'es' }) {
  const s = lang === 'es' ? ES_THEME : strings(lang).theme
  const choice = useSyncExternalStore(subscribe, read, () => 'system' as Choice)

  const options: [Choice, string, React.ReactNode][] = [
    ['light', s.light, <Sun key="l" />],
    ['dark', s.dark, <Moon key="d" />],
    ['system', s.system, <Screen key="s" />],
  ]

  return (
    <div
      role="radiogroup"
      aria-label={s.label}
      className="inline-flex shrink-0 items-center border border-line"
    >
      {options.map(([value, label, icon]) => {
        const on = choice === value
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={on}
            title={label}
            aria-label={label}
            onClick={() => { apply(value); announce() }}
            className={`inline-flex h-8 w-8 items-center justify-center transition focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none ${
              on ? 'bg-ink text-paper' : 'text-ink-mute hover:text-brand'
            }`}
          >
            {icon}
          </button>
        )
      })}
    </div>
  )
}

const ICON = 'h-4 w-4'
const STROKE = {
  fill: 'none', stroke: 'currentColor', strokeWidth: 1.6,
  strokeLinecap: 'round', strokeLinejoin: 'round',
} as const

function Sun() {
  return (
    <svg viewBox="0 0 20 20" {...STROKE} className={ICON} aria-hidden="true">
      <circle cx="10" cy="10" r="3.4" />
      <path d="M10 2.2v1.8M10 16v1.8M17.8 10H16M4 10H2.2M15.5 4.5l-1.3 1.3M5.8 14.2l-1.3 1.3M15.5 15.5l-1.3-1.3M5.8 5.8L4.5 4.5" />
    </svg>
  )
}

/** A crescent, not a circle with a bite: the bite reads as a loading spinner at
 *  16px. This is the shape every phone's own dark-mode control uses. */
function Moon() {
  return (
    <svg viewBox="0 0 20 20" {...STROKE} className={ICON} aria-hidden="true">
      <path d="M16.2 12.4A6.8 6.8 0 017.6 3.8a6.8 6.8 0 108.6 8.6z" />
    </svg>
  )
}

/** A monitor, because "system" is a setting that lives on the device and the
 *  device is the thing to draw. */
function Screen() {
  return (
    <svg viewBox="0 0 20 20" {...STROKE} className={ICON} aria-hidden="true">
      <rect x="2.5" y="4" width="15" height="10" rx="1.5" />
      <path d="M7.5 17h5" />
    </svg>
  )
}
