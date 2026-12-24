'use client'

import { useState, useSyncExternalStore } from 'react'
import { strings, type Lang } from '@/lib/i18n'

/**
 * One icon that shares one thing.
 *
 * WHY THIS AND NOT A CITATION. A list of petitions used to carry a source line:
 * the wordmark, the retrieval date and a control that copied an academic
 * sentence. That is the right furniture under a CHART, which is a figure someone
 * quotes in an argument. It is the wrong furniture under a petition, which is a
 * thing someone wants their neighbour to sign. Nobody cites a petition; they
 * send it. So the citation came off and this went on.
 *
 * ONE PETITION, NOT THE PAGE. The old control cited the whole list at its
 * default ordering, so what reached the recipient was "here is a page of
 * petitions" rather than the one the sender cared about. This shares the item.
 *
 * NATIVE SHEET WHEN THERE IS ONE, clipboard otherwise. `navigator.share` opens
 * WhatsApp, Messenger and SMS with the contacts already in them, which is how a
 * link actually travels in Bangladesh. On a desktop browser without it, copying
 * is the honest fallback and says so.
 *
 * `useSyncExternalStore` with a server snapshot of `false`, because reading
 * `navigator` during render disagrees with the server's HTML and React will
 * discard the whole tree over it. Same construction as SharePetition.
 */
export default function ShareLink({
  url, title, text, label, lang, className = '',
}: {
  /** Absolute or root-relative. Resolved against the page before sharing. */
  url: string
  title: string
  /** The sentence that travels with the link. Falls back to the title. */
  text?: string
  /** Words beside the icon. Without it the button is the icon alone. */
  label?: string
  lang: Lang
  className?: string
}) {
  const s = strings(lang).common
  const canShare = useSyncExternalStore(NEVER, hasShare, () => false)
  const [copied, setCopied] = useState(false)

  async function go(e: React.MouseEvent) {
    // The card behind this is a link. Without both of these the browser
    // navigates to the petition and the share sheet never opens.
    e.preventDefault()
    e.stopPropagation()

    const full = new URL(url, window.location.origin).toString()
    if (navigator.share) {
      try {
        await navigator.share({ title, text: text ?? title, url: full })
        return
      } catch {
        // Dismissed, or refused. Fall through to copying rather than leaving
        // the tap with nothing to show for it.
      }
    }
    try {
      await navigator.clipboard.writeText(full)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Insecure origin or a locked-down browser. The card is still a link and
      // the address bar still works.
    }
  }

  return (
    <button
      type="button"
      onClick={go}
      title={copied ? s.shareCopied : s.share}
      aria-label={copied ? s.shareCopied : (label ?? s.share)}
      className={`inline-flex shrink-0 items-center justify-center border transition hover:text-brand focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none ${
        label ? 'gap-2.5 border-line px-5 py-3 text-sm font-medium text-ink-soft hover:border-brand'
              : 'h-8 w-8 border-transparent text-ink-mute hover:border-line'
      } ${className}`}
    >
      {copied ? <Tick /> : canShare ? <Share /> : <LinkIcon />}
      {label && <span>{copied ? s.shareCopied : label}</span>}
    </button>
  )
}

const NEVER = () => () => {}
const hasShare = () => typeof navigator !== 'undefined' && !!navigator.share

const ICON = 'h-4 w-4'

/** The share glyph: a node with two branches. Reads as "send onward". */
function Share() {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.6}
         strokeLinecap="round" strokeLinejoin="round" className={ICON} aria-hidden="true">
      <circle cx="15" cy="4.5" r="2" />
      <circle cx="5" cy="10" r="2" />
      <circle cx="15" cy="15.5" r="2" />
      <path d="M13.2 5.6L6.8 8.9M6.8 11.1l6.4 3.3" />
    </svg>
  )
}

/** Shown where there is no share sheet, because what the tap does there is copy
 *  a link, and a share glyph would promise a sheet that never opens. */
function LinkIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.6}
         strokeLinecap="round" strokeLinejoin="round" className={ICON} aria-hidden="true">
      <path d="M8.5 11.5a3 3 0 004.2 0l2.6-2.6a3 3 0 10-4.2-4.2l-1 1" />
      <path d="M11.5 8.5a3 3 0 00-4.2 0l-2.6 2.6a3 3 0 104.2 4.2l1-1" />
    </svg>
  )
}

function Tick() {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={2}
         strokeLinecap="round" strokeLinejoin="round" className={`${ICON} text-brand`} aria-hidden="true">
      <path d="M4.5 10.5l3.5 3.5 7.5-7.5" />
    </svg>
  )
}
