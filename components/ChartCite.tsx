'use client'

import { useRef, useState } from 'react'
import { absolute, citation, csvName, today } from '@/lib/cite'
import { strings, type Lang } from '@/lib/i18n'

/**
 * The type in the exported figure, in one place because the layout measures
 * with these before it draws with them.
 *
 * SMALL AND BLACK. The legend was 17px semibold on an image only 260px wide,
 * which is a poster headline sitting on top of a chart, and the footer under it
 * was grey. A figure caption is meant to be quiet: the picture argues, the
 * caption says what the picture is.
 */
const TITLE_F = '600 13px sans-serif'
const SCOPE_F = '11px sans-serif'
const KEY_F = '10px sans-serif'
const STAMP_F = '8px sans-serif'
/** The signature in the corner. Bold and a size up from the date beside it,
 *  because one of them is a source and the other is a timestamp. */
const MARK_F = '700 10px sans-serif'
/** Drawn in two pieces so the TLD can take the brand colour, which is how the
 *  wordmark is set everywhere else on the site. */
const MARK_NAME = 'somossha'
const MARK_TLD = '.me'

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
 * THE EXPORTED IMAGE IS A FIGURE, NOT A SCREENSHOT. It carries its own legend,
 * its colour key, the narrowing the reader applied, the date and the wordmark,
 * because an exported chart lands in a slide or a WhatsApp thread with no page
 * around it and a bare donut with no caption tells nobody what it counts. The
 * page itself needs none of that: the heading is above the chart and the source
 * line is under it.
 *
 * THE WORDMARK IS DRAWN ON THE DOCUMENT, not inside the chart. It used to live
 * in the SVG, hidden on screen and revealed for the export, so that it survived
 * somebody cropping the caption away. It signs the foot now, opposite the date,
 * which is where a colophon goes and what was asked for. The cost is real and
 * worth naming: a reader who crops this image down to the ring alone gets an
 * unattributed figure, where before they could not.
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
   * The chart's colour key, read off the page rather than passed in.
   *
   * A donut's slices are an SVG and its key is an HTML list beside them, so the
   * key was simply absent from every exported donut: a ring of five colours and
   * nothing anywhere saying which colour is which. Fine at one slice, useless at
   * five, and it is five that gets quoted.
   *
   * The chart declares its own key with data attributes rather than this
   * scraping text out of the markup, so a styling change to the list cannot
   * quietly empty the legend in the file.
   */
  function colourKey(): { label: string; value: string; fill: string }[] {
    const ul = box.current?.querySelector('[data-legend]')
    if (!ul) return []
    return Array.from(ul.querySelectorAll<HTMLElement>('[data-key]')).map(li => ({
      label: li.dataset.key ?? '',
      value: li.dataset.value ?? '',
      fill: li.dataset.fill ?? '#111111',
    }))
  }

  /**
   * The chart as a PNG blob, laid out the way a figure is laid out in print:
   *
   *     the chart                          centred
   *                            colour key  right, small
   *          Title                         the figure legend: centred, black
   *          scope                         how the reader narrowed it
   *     -----------------------------------
   *     2026-08-29        somossha.me      date left, signature right
   *
   * THE LEGEND SITS UNDER THE FIGURE, not over it, because that is where a
   * reader who has just looked at a chart expects to find out what it was.
   *
   * THE KEY IS RIGHT-ALIGNED so the counts stack into a column against the
   * document's edge and the labels ragged out from them. Justified across the
   * full width it read as a table with two empty columns in the middle, which
   * at one or two rows is most of the width of the file.
   *
   * THE FOOT IS A COLOPHON: when on the left, who on the right. They are the
   * two things a stranger holding this image needs and they are different
   * kinds of fact, so they sit at opposite ends of one line rather than
   * stacked in the middle.
   *
   * NO URL. The wordmark says somossha.me, and a second copy of the domain
   * spelled out as a link adds nothing to an image nobody can click. What the
   * pair does carry is WHEN, and every figure here is live and returns a bigger
   * number tomorrow, so the date is what makes the image checkable. The full
   * citation, with the URL that reproduces the exact view, is one tap away on
   * the page.
   *
   * WIDTH IS MEASURED, NOT ASSUMED. `fillText` with a `maxWidth` does not wrap,
   * it CONDENSES, so a caption longer than the chart came out horizontally
   * squashed and looked broken. The document is widened to whatever the type
   * actually needs, floored so a narrow donut still has room to be captioned.
   *
   * Null when there is nothing to draw.
   */
  async function render(): Promise<Blob | null> {
    const svg = box.current?.querySelector('svg')
    if (!svg) return null

    const rect = svg.getBoundingClientRect()
    const cw = Math.max(1, Math.round(rect.width))
    const ch = Math.max(1, Math.round(rect.height))

    // A serialised clone, sized explicitly: these charts are laid out by CSS
    // from a viewBox alone, and an SVG with no width/height rasterises to
    // nothing at all in most browsers.
    const clone = svg.cloneNode(true) as SVGSVGElement
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    clone.setAttribute('width', String(cw))
    clone.setAttribute('height', String(ch))
    const xml = new XMLSerializer().serializeToString(clone)

    const img = new Image()
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`
    await img.decode()

    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    if (!ctx) return null

    const keys = colourKey()
    const stamp = s.retrieved(retrieved)

    // Measured before the canvas is sized, because setting width/height resets
    // every context property, fonts included. Everything below is re-set after.
    ctx.font = TITLE_F
    const need = [ctx.measureText(title).width]
    if (scope) {
      ctx.font = SCOPE_F
      need.push(ctx.measureText(scope).width)
    }
    ctx.font = KEY_F
    const keyRows = keys.map(k => ({
      ...k,
      labelW: ctx.measureText(k.label).width,
      valueW: ctx.measureText(k.value).width,
    }))
    // swatch 9 + 6 gap + label + 14 gap + value
    const rowW = (r: { labelW: number; valueW: number }) => 9 + 6 + r.labelW + 14 + r.valueW
    for (const r of keyRows) need.push(rowW(r))
    ctx.font = MARK_F
    const nameW = ctx.measureText(MARK_NAME).width
    const tldW = ctx.measureText(MARK_TLD).width
    ctx.font = STAMP_F
    need.push(ctx.measureText(stamp).width + 24 + nameW + tldW)

    const pad = 24
    // Floored so the caption is never cramped, capped so one long Bangla title
    // cannot turn a 260px donut into a billboard.
    const inner = Math.min(880, Math.max(cw, 380, Math.ceil(Math.max(...need))))
    const docW = inner + pad * 2

    const rowH = 14
    const chartY = pad
    const keyY = chartY + ch + 18            // baseline of the first key row
    const keyEnd = keyRows.length ? keyY + (keyRows.length - 1) * rowH : chartY + ch
    const titleY = keyEnd + 26               // baseline of the figure legend
    const scopeY = titleY + 15
    const ruleY = Math.round((scope ? scopeY : titleY) + 16)
    const footY = ruleY + 14                 // the date and the signature share it
    const docH = footY + pad

    const scale = 3
    canvas.width = docW * scale
    canvas.height = docH * scale
    ctx.scale(scale, scale)

    // Painted white first: the SVG has no background of its own, and a
    // transparent PNG dropped into a dark slide loses every axis label.
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, docW, docH)

    ctx.drawImage(img, pad + (inner - cw) / 2, chartY, cw, ch)

    // Each row is right-aligned as a unit, so the counts land in one column
    // against the document's edge whatever length the labels are.
    ctx.textAlign = 'left'
    ctx.font = KEY_F
    keyRows.forEach((k, i) => {
      const y = keyY + i * rowH
      const x = pad + inner - rowW(k)
      ctx.fillStyle = k.fill
      ctx.fillRect(x, y - 7, 8, 8)
      ctx.fillStyle = '#111111'
      ctx.fillText(k.label, x + 15, y)
      ctx.fillStyle = '#71717a'
      ctx.textAlign = 'right'
      ctx.fillText(k.value, pad + inner, y)
      ctx.textAlign = 'left'
    })

    // The figure legend. This is the line that tells a stranger what they are
    // looking at, and it is the reason the export is worth more than a
    // screenshot. Black, because it is text and not a label on the data.
    ctx.textAlign = 'center'
    ctx.fillStyle = '#000000'
    ctx.font = TITLE_F
    ctx.fillText(title, docW / 2, titleY, inner)

    if (scope) {
      ctx.fillStyle = '#52525b'
      ctx.font = SCOPE_F
      ctx.fillText(scope, docW / 2, scopeY, inner)
    }

    // A hairline above the timestamp, so the date reads as a footnote rather
    // than as another data label.
    ctx.fillStyle = '#e4e4e7'
    ctx.fillRect(pad, ruleY, inner, 1)

    // The colophon. Date at the left margin, signature at the right, both on
    // the same baseline under the rule.
    ctx.textAlign = 'left'
    ctx.fillStyle = '#71717a'
    ctx.font = STAMP_F
    ctx.fillText(stamp, pad, footY)

    // Two draws, because the wordmark is two colours. Measured above, so the
    // pair ends exactly on the right margin however wide the font renders it.
    ctx.font = MARK_F
    const markX = pad + inner - nameW - tldW
    ctx.fillStyle = '#111111'
    ctx.fillText(MARK_NAME, markX, footY)
    ctx.fillStyle = '#ff3d00'
    ctx.fillText(MARK_TLD, markX + nameW, footY)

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
      className="rounded-surface inline-flex h-7 w-7 items-center justify-center border border-transparent text-ink-mute transition hover:border-line hover:text-brand focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none disabled:opacity-50"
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
