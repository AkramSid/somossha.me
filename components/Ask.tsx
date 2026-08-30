'use client'

import { useState } from 'react'
import { ASK } from '@/lib/contact'
import { strings, type Lang } from '@/lib/i18n'

/**
 * The invitation to write in, as a question rather than a contact link.
 *
 * WHY IT IS NOT CALLED CONTACT. "Contact" and "Email us" are furniture: a
 * reader's eye has learned to skip them the way it skips a cookie banner,
 * because on most sites they lead to a form that goes into a queue. The
 * intended reader here is someone who has just read a complaint about their own
 * union parishad and is not sure whether this site is real. What they have is a
 * question. So the label is the question and the address is the answer, with
 * nothing in between: a line promising that a human replies is a promise every
 * support page in the world already makes, so it reassures nobody, and it put a
 * sentence between the question and the thing that answers it.
 *
 * BOTH A LINK AND A COPY. Tapping a mailto is the right move on a phone with
 * mail set up and the wrong one everywhere else: on a shared desktop it opens a
 * client the reader does not use, and someone who does not yet trust this site
 * will not hand it their mail app at all. They want the address itself, to
 * carry to whatever they already write from. So the address is a link for the
 * first reader and a copy for the second, and it is small, because it is an
 * address rather than a heading.
 */
export default function Ask({
  lang, href, className = '',
}: {
  lang: Lang
  href: string
  className?: string
}) {
  const s = strings(lang)
  const [copied, setCopied] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(ASK)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      // No permission, or an insecure origin. The address is on screen and
      // selectable, and the link beside it still works.
    }
  }

  return (
    <section className={className}>
      <p className="mb-2 text-lg font-semibold text-ink">{s.footer.ask}</p>
      <p className="group mb-0 flex items-center gap-2">
        <a href={href} className="hand-off font-mono text-[13px] text-brand no-underline">
          {ASK}
        </a>
        {/* Revealed on hover and focus, always shown where there is no hover.
            The icon is rendered at all times rather than mounted on hover, so a
            keyboard reaches it. Same glyphs as components/CopyId.tsx, so "copy"
            looks like one thing everywhere on the site. */}
        <button
          type="button"
          onClick={copy}
          title={copied ? s.rv.copied : s.footer.askCopy}
          aria-label={`${s.footer.askCopy}: ${ASK}`}
          className="text-ink-mute opacity-0 transition hover:text-brand focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none group-hover:opacity-100 [@media(hover:none)]:opacity-100"
        >
          {copied ? <Tick /> : <Clipboard />}
        </button>
        <span role="status" aria-live="polite" className="sr-only">
          {copied ? s.rv.copied : ''}
        </span>
      </p>
    </section>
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
