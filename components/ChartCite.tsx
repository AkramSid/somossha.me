'use client'

import { useRef, useState } from 'react'
import { absolute, citation, csvName, today } from '@/lib/cite'
import { strings, type Lang } from '@/lib/i18n'

/**
 * The source line under a chart: cite it, take the picture.
 *
 * WHAT PROBLEM THIS SOLVES. A figure on this site is only useful if it can leave
 * it. Somebody writing about a district's fee collection needs the chart in
 * their piece and a sentence saying where it came from and when; without the
 * second thing the figure is unciteable and they will use somebody else's.
 *
 * THE CITATION IS BEHIND THE BUTTON, NOT UNDER THE CHART. It used to be printed
 * in full on every page, three lines of machine-shaped prose under a figure that
 * had just finished making its point, on a site whose readers are on phones and
 * paying for the pixels. Almost nobody quoting a chart wants to read the
 * sentence; they want it on their clipboard. So the control is one small icon,
 * it copies, and it reveals the sentence at the same time, because the reveal is
 * the fallback for exactly the readers the clipboard call fails for: an insecure
 * origin, a locked-down browser, a WebView with no permission. They get the text
 * on screen to select by hand rather than a button that silently did nothing.
 *
 * AND IT CITES THE VIEW, NOT THE PAGE. `scope` and `query` come from whatever
 * filtering the reader did before they quoted it. The sentence names the
 * narrowing and the URL reproduces it, so the person checking the citation lands
 * on the table that was actually quoted rather than the default one.
 *
 * NO CSV BUTTON. The spreadsheet export is not published: /data is for the
 * operator now and is gated behind a key. The reasoning is in that route.
 *
 * COST. This is the only client JavaScript any chart on the site carries, and it
 * is a few kilobytes: no canvas library, no serialiser, no download helper. Both
 * the image and the clipboard fail quietly and leave the page as it was. For a
 * reader in a village on a metered connection who is never going to export
 * anything, that is the right price: paid once, shared across every page.
 *
 * THE EXPORTED IMAGE IS A DOCUMENT, NOT A SCREENSHOT. It carries its own title,
 * the narrowing the reader applied, the wordmark and the full citation, because
 * an exported chart lands in a slide or a WhatsApp thread with no page around
 * it and a bare donut with no caption tells nobody what it counts. The page
 * itself needs none of that: the heading is above the chart and the source line
 * is under it, which is why the wordmark is hidden on screen and revealed only
 * here. See `Watermark` in components/Charts.tsx.
 *
 * RENDERED AT 3x. A chart pasted into a document at 1x on a modern screen looks
 * like a scan of a fax, and at 2x it still softens once anyone zooms. This is
 * paid only by the reader who asked for the file.
 */
export default function ChartCite({
  lang, title, page, set, scope, query, image = false, children,
}: {
  lang: Lang
  /** What the chart is, in the citation sentence. */
  title: string
  /** The path this chart is published at, for the citation URL. */
  page: string
  /** The /data slug behind it. Used for the exported image's filename. */
  set?: string
  /** How the reader narrowed the chart, in words, for the citation sentence. */
  scope?: string
  /** The same narrowing as query parameters, so the cited URL reproduces it. */
  query?: string
  /** Whether the chart inside is an SVG and can therefore be rasterised. The
   *  segmented bar and the bar list are HTML and are not; offering them a
   *  button that quietly does nothing is worse than not offering one. */
  image?: boolean
  children: React.ReactNode
}) {
  const s = strings(lang).cite
  const box = useRef<HTMLElement>(null)
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const [shot, setShot] = useState(false)
  // Two locks, not one. `saving` must never be held by a failed copy: the
  // download button is the documented fallback for every browser the clipboard
  // call cannot reach, and a fallback that shares a lock with the thing it is a
  // fallback for is not one.
  const [shooting, setShooting] = useState(false)
  const [saving, setSaving] = useState(false)

  const url = absolute(page) + (query ? `?${query}` : '')
  const retrieved = today()
  const line = citation({ title, url, lang, retrieved, scope })

  async function copy() {
    // Opens whether or not the clipboard call lands. The reveal is the fallback,
    // so it must not be conditional on the thing it is a fallback for.
    setOpen(o => !o)
    try {
      await navigator.clipboard.writeText(line)
      setCopied(true)
      setTimeout(() => setCopied(false), 2200)
    } catch {
      // No clipboard permission, or an insecure origin. The sentence is now on
      // the page and selectable, which is the whole point of opening it first.
    }
  }

  /**
   * The chart as a PNG blob, laid out as a small document:
   *
   *     title                     bold, the chart's own heading
   *     scope                     how the reader narrowed it, when they did
   *     ---------------------
   *     the chart                 with its wordmark revealed
   *     ---------------------
   *     citation                  source, date and the URL that reproduces it
   *
   * Null when there is nothing to draw.
   */
  async function render(): Promise<Blob | null> {
    const svg = box.current?.querySelector('svg')
    if (!svg) return null

    const rect = svg.getBoundingClientRect()
    const w = Math.max(1, Math.round(rect.width))
    const h = Math.max(1, Math.round(rect.height))

    const pad = 14
    const titleH = 26
    const scopeH = scope ? 18 : 0
    const head = pad + titleH + scopeH
    const foot = 34
    const totalH = head + h + foot

    // A serialised clone, sized explicitly: these charts are laid out by CSS
    // from a viewBox alone, and an SVG with no width/height rasterises to
    // nothing at all in most browsers.
    const clone = svg.cloneNode(true) as SVGSVGElement
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    clone.setAttribute('width', String(w))
    clone.setAttribute('height', String(h))
    // The wordmark is `visibility="hidden"` on the page and belongs only to the
    // copy that leaves. Flipped on the CLONE, so nothing on screen changes even
    // for the frame this takes.
    clone.querySelectorAll('[data-mark]').forEach(el => el.setAttribute('visibility', 'visible'))
    const xml = new XMLSerializer().serializeToString(clone)

    const img = new Image()
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`
    await img.decode()

    const scale = 3
    const canvas = document.createElement('canvas')
    canvas.width = w * scale
    canvas.height = totalH * scale
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    ctx.scale(scale, scale)

    // Painted white first: the SVG has no background of its own, and a
    // transparent PNG dropped into a dark slide loses every axis label.
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, w, totalH)

    // The title. This is the line that tells a stranger what they are looking
    // at, and it is the reason the export is worth more than a screenshot.
    ctx.fillStyle = '#111111'
    ctx.font = '600 17px sans-serif'
    ctx.fillText(title, pad, pad + 17, w - pad * 2)

    if (scope) {
      ctx.fillStyle = '#3d3d40'
      ctx.font = '12px sans-serif'
      ctx.fillText(scope, pad, pad + titleH + 10, w - pad * 2)
    }

    ctx.drawImage(img, 0, head, w, h)

    // A hairline above the citation, so the source reads as an attribution
    // rather than as another data label.
    ctx.fillStyle = '#e4e4e7'
    ctx.fillRect(pad, head + h + 8, w - pad * 2, 1)

    ctx.fillStyle = '#71717a'
    ctx.font = '11px sans-serif'
    ctx.fillText(line, pad, head + h + 24, w - pad * 2)

    return new Promise(done => canvas.toBlob(done, 'image/png'))
  }

  async function download() {
    if (saving) return
    setSaving(true)
    try {
      const blob = await render()
      if (!blob) return
      const href = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = href
      a.download = csvName(set ?? 'chart', retrieved).replace(/\.csv$/, '.png')
      a.click()
      URL.revokeObjectURL(href)
    } catch {
      // A tainted canvas or a serialiser refusal. The chart is still on screen.
    } finally {
      setSaving(false)
    }
  }

  async function copyImage() {
    if (shooting) return
    setShooting(true)
    try {
      // WRITE FIRST, RASTERISE INSIDE IT. `render()` is handed over still
      // pending, which is the entire reason ClipboardItem accepts a promise.
      // Awaiting it first was the bug: rasterising costs about a second on a
      // desktop and far more on the phones this site is built for, and it was
      // being spent out of the ~5s transient user activation the write needs.
      // Once that expired, a focused document made `clipboard.write` hang
      // forever rather than reject, so the `finally` below never ran and both
      // image buttons stayed disabled until the reader reloaded the page.
      // (Unfocused it rejects promptly, which is why this hid for so long.)
      const png = render().then(b => b ?? Promise.reject(new Error('no chart')))
      // Raced, because a hung write must not outlive the lock. Chrome settles
      // this promptly whenever activation is live, so the timer is a backstop
      // and not a deadline: if it ever fires, the button comes back and the
      // write is simply left to land or not.
      await Promise.race([
        navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]),
        new Promise((_, no) => setTimeout(() => no(new Error('clipboard stalled')), 10_000)),
      ])
      setShot(true)
      setTimeout(() => setShot(false), 2200)
    } catch {
      // No ClipboardItem, no permission, or an insecure origin. The download
      // button beside this one does the same job without any of that, and is on
      // its own lock so this failure cannot take it down too.
    } finally {
      setShooting(false)
    }
  }

  return (
    <figure ref={box} className="mb-0">
      {children}

      <figcaption className="mt-3 border-t border-line pt-3 text-xs text-ink-mute">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <span className="tracking-tight">
            <span className="font-semibold text-ink">somossha</span>
            <span className="font-semibold text-brand">.me</span>
            <span className="ml-2">{s.retrieved(retrieved)}</span>
          </span>

          <span className="ml-auto flex items-center gap-1">
            <IconButton onClick={copy} label={copied ? s.copied : s.copy} expanded={open}>
              {copied ? <Tick /> : <Clipboard />}
            </IconButton>
            {image && (
              <>
                <IconButton onClick={copyImage} label={shot ? s.pngCopied : s.pngCopy} disabled={shooting}>
                  {shot ? <Tick /> : <Picture />}
                </IconButton>
                <IconButton onClick={download} label={s.png} disabled={saving}>
                  <Download />
                </IconButton>
              </>
            )}
          </span>
        </div>

        {/* The sentence itself, revealed by the button above, so it can be read
            and selected by anyone whose clipboard that button cannot reach. */}
        {open && <p className="selectable mt-2 mb-0 break-words text-ink-mute">{line}</p>}

        {/* Announced without moving anything on screen. */}
        <span role="status" aria-live="polite" className="sr-only">
          {copied ? s.copied : shot ? s.pngCopied : ''}
        </span>
      </figcaption>
    </figure>
  )
}

/**
 * One icon, one job, and the job said out loud in `title` and to a screen
 * reader. A 14px glyph is not self-explanatory and must never be the only
 * statement of what a control does.
 */
function IconButton({
  onClick, label, expanded, disabled, children,
}: {
  onClick: () => void; label: string; expanded?: boolean; disabled?: boolean
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-expanded={expanded}
      disabled={disabled}
      className="inline-flex h-7 w-7 items-center justify-center border border-transparent text-ink-mute transition hover:border-line hover:text-brand focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none disabled:opacity-50"
    >
      {children}
    </button>
  )
}

const ICON = 'h-3.5 w-3.5'

/** The same glyph components/CopyId.tsx uses, so "copy" looks like one thing. */
function Clipboard() {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" className={ICON}>
      <rect x="7" y="7" width="9" height="9" rx="1.5" />
      <path d="M13 7V5.5A1.5 1.5 0 0011.5 4h-6A1.5 1.5 0 004 5.5v6A1.5 1.5 0 005.5 13H7" />
    </svg>
  )
}

function Tick() {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={`${ICON} text-brand`}>
      <path d="M4.5 10.5l3.5 3.5 7.5-7.5" />
    </svg>
  )
}

function Picture() {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" className={ICON}>
      <rect x="3" y="4.5" width="14" height="11" rx="1.5" />
      <circle cx="7.5" cy="8.5" r="1.2" />
      <path d="M4 13.5l3.5-3.5 3 3 2.5-2.5 3 3" />
    </svg>
  )
}

function Download() {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" className={ICON}>
      <path d="M10 3.5v8.5" />
      <path d="M6.5 8.5L10 12l3.5-3.5" />
      <path d="M4 15.5h12" />
    </svg>
  )
}
