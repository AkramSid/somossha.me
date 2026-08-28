'use client'

import { useState } from 'react'
import { strings, type Lang } from '@/lib/i18n'

/**
 * The complaint number, with a copy control that appears on hover.
 *
 * This is the string someone quotes to find their complaint again, reads down a
 * phone line, or pastes into a petition, so selecting six characters of
 * monospace by hand is the wrong amount of work for how often it is needed.
 *
 * The control is revealed on hover and focus, never hidden from keyboards or
 * touch: `opacity-0` alone would leave an invisible but tabbable button, so the
 * icon is always rendered and only its opacity changes, and on a touch screen
 * (no hover) it simply shows. The whole thing is one button, so the target is
 * the number itself rather than a 12px icon beside it.
 *
 * `label` switches it to an explicit button that reads "copy" instead of
 * showing the number, and keeps the icon visible at all times. Hover-to-reveal
 * is right beside a number the reader has already seen and can come back to; it
 * is wrong on the confirmation screen, where this is the first and only time
 * the number is shown and an affordance nobody notices is an affordance nobody
 * has. Same clipboard call, same live region, one component.
 */
export default function CopyId({
  id, lang, className = '', mono = true, label, what,
}: {
  id: string; lang: Lang; className?: string; mono?: boolean; label?: string
  /** The accessible name. Defaults to the complaint number, which is what this
   *  copies almost everywhere; the privacy page copies an address. */
  what?: string
}) {
  const s = strings(lang)
  const name = what ?? s.rv.copyId
  const [copied, setCopied] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(id)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      // No clipboard permission, or an insecure origin. The id is still on
      // screen and selectable, so there is nothing to recover from.
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      title={name}
      aria-label={`${name}: ${id}`}
      className={`group inline-flex items-center gap-1.5 transition hover:text-brand focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none ${className}`}
    >
      <span className={label ? undefined : mono ? 'font-mono' : undefined}>
        {label ? (copied ? s.rv.copied : label) : id}
      </span>
      <span
        aria-hidden="true"
        className={label
          ? undefined
          : 'opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100 [@media(hover:none)]:opacity-100'}
      >
        {copied ? <Tick /> : <Clipboard />}
      </span>
      {/* Announced to a screen reader without moving anything on screen. */}
      <span role="status" aria-live="polite" className="sr-only">
        {copied ? s.rv.copied : ''}
      </span>
    </button>
  )
}

function Clipboard() {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5">
      <rect x="7" y="7" width="9" height="9" rx="1.5" />
      <path d="M13 7V5.5A1.5 1.5 0 0011.5 4h-6A1.5 1.5 0 004 5.5v6A1.5 1.5 0 005.5 13H7" />
    </svg>
  )
}

function Tick() {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5 text-brand">
      <path d="M4.5 10.5l3.5 3.5 7.5-7.5" />
    </svg>
  )
}
