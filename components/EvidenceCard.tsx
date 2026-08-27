'use client'

import { useState } from 'react'
import { strings, type Lang } from '@/lib/i18n'

export type Shot = {
  id: string
  kind: string
  caption: string | null
  sha256: string
  width: number | null
  height: number | null
  url: string | null
  thumb: string | null
}

/**
 * One piece of evidence.
 *
 * THE HASH IS NOT THE HEADLINE. It used to be printed across the face of every
 * card, which put 32 characters of hexadecimal where the caption should be and
 * made a page of photographs look like a debugging view. It is a verification
 * tool for the one reader in a thousand who wants to check a circulating copy,
 * so it lives behind a disclosure: still there, still complete, still copyable,
 * just not shouted at everybody else.
 *
 * The watermark burned into the pixels already carries the provenance for
 * everyone else, which is what that control is actually for.
 *
 * ---------------------------------------------------------------------------
 * ON "PEOPLE SHOULD NOT BE ABLE TO DOWNLOAD THIS"
 * ---------------------------------------------------------------------------
 * The drag block, the context menu block and the removal of the direct link
 * take away every ONE-GESTURE way to walk off with an evidence photograph.
 * They do not make it impossible and nothing in a browser can: the file has to
 * reach the reader's machine to be shown to them, so devtools, the network tab
 * and the screenshot key all still work.
 *
 * What actually protects the evidence is elsewhere and is unaffected by any of
 * this: the storage bucket is private, every URL is signed and dies in thirty
 * minutes, the SHA-256 of the original is published so a doctored copy can be
 * shown to be doctored, and the watermark is burned into the pixels so a lifted
 * copy still says where it came from.
 */
export default function EvidenceCard({
  shot, lang, onOpen,
}: { shot: Shot; lang: Lang; onOpen?: () => void }) {
  const s = strings(lang)
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(shot.sha256)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // No clipboard permission. The hash is on screen and can be selected.
    }
  }

  return (
    <figure className="group overflow-hidden rounded-2xl border border-line bg-paper transition hover:border-brand/40 hover:shadow-[0_14px_36px_-16px_rgba(17,17,17,0.22)]">
      {shot.kind === 'image' && shot.url ? (
        <button
          type="button"
          onClick={onOpen}
          aria-label={shot.caption ?? s.rv.evidence}
          className="block w-full cursor-zoom-in"
        >
          {/* A plain img, not next/image: the src is a signed URL that expires
              within the hour, and the optimiser would cache a link that is dead
              by the time the next reader arrives. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={shot.url}
            alt={shot.caption ?? s.rv.evidence}
            loading="lazy"
            draggable={false}
            onContextMenu={e => e.preventDefault()}
            className="block w-full bg-paper-dim object-contain select-none"
          />
        </button>
      ) : (
        <a
          href={shot.url ?? '#'}
          target="_blank"
          rel="noopener noreferrer"
          className="flex h-36 items-center justify-center gap-2 bg-paper-dim text-sm font-medium text-brand"
        >
          <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4" aria-hidden="true">
            <path d="M4 3a2 2 0 012-2h5.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V17a2 2 0 01-2 2H6a2 2 0 01-2-2V3z" />
          </svg>
          {s.rv.viewPdf}
        </a>
      )}

      <figcaption className="border-t border-line px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-paper-dim px-2 py-0.5 text-[11px] font-medium text-ink-mute">
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-3 w-3" aria-hidden="true">
              <path fillRule="evenodd" d="M10 1.5l7 3v5c0 4.2-2.8 7.6-7 9-4.2-1.4-7-4.8-7-9v-5l7-3zm3.2 5.7a.75.75 0 10-1.15-.96l-3.1 3.7-1.25-1.25a.75.75 0 10-1.06 1.06l1.83 1.83a.75.75 0 001.14-.08l3.6-4.3z" clipRule="evenodd" />
            </svg>
            {s.rv.evidenceVerified}
          </span>
          <button
            type="button"
            onClick={() => setOpen(v => !v)}
            aria-expanded={open}
            className="text-[11px] text-ink-mute underline-offset-2 transition hover:text-brand hover:underline"
          >
            {open ? s.rv.hideHash : s.rv.showHash}
          </button>
        </div>

        {shot.caption && <p className="mt-2 mb-0 text-sm text-ink-soft">{shot.caption}</p>}

        {open && (
          <div className="mt-3 rounded-lg bg-paper-dim px-3 py-2.5">
            <p className="mb-1.5 text-[11px] leading-relaxed text-ink-mute">{s.rv.hashNote}</p>
            <p className="mb-0 font-mono text-[10px] leading-relaxed break-all text-ink-soft">{shot.sha256}</p>
            <button
              type="button"
              onClick={copy}
              className="mt-2 text-[11px] font-medium text-brand underline-offset-2 hover:underline"
            >
              {copied ? s.rv.copied : s.rv.copyHash}
            </button>
          </div>
        )}
      </figcaption>
    </figure>
  )
}
