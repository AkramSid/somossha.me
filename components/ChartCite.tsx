'use client'

import { useRef, useState } from 'react'
import { absolute, citation, csvName, today } from '@/lib/cite'
import { strings, type Lang } from '@/lib/i18n'

/**
 * The source line under a chart: cite it, take the data, take the picture.
 *
 * WHAT PROBLEM THIS SOLVES. A figure on this site is only useful if it can leave
 * it. Somebody writing about a district's fee collection needs the chart in
 * their piece and a sentence saying where it came from and when; without the
 * second thing the figure is unciteable and they will use somebody else's. The
 * three controls here are the three forms a chart actually travels in: a
 * sentence, a spreadsheet, an image.
 *
 * AND THE ATTRIBUTION TRAVELS WITH ALL THREE. The wordmark is drawn inside the
 * SVG (see Watermark in components/Charts.tsx), so it survives a screenshot; the
 * PNG this makes is a render of that same SVG with the citation printed along
 * its bottom edge; the CSV carries the citation in its header lines. There is no
 * way to take a figure out of here that arrives without a source on it, short of
 * deliberately cropping one off.
 *
 * COST. This is the only client JavaScript any chart on the site carries, and it
 * is under three kilobytes: no canvas library, no serializer, no download
 * helper. The CSV control is a plain `<a download>` pointing at a route handler
 * and works with JavaScript off entirely; only the image and the clipboard need
 * a runtime, and both fail quietly and leave the page as it was. For a reader in
 * a village on a metered connection who is never going to export anything, that
 * is the right price: three kilobytes once, shared across every page.
 *
 * THE IMAGE IS RENDERED AT 2x. A chart pasted into a document at 1x on a modern
 * screen looks like a scan of a fax.
 */
export default function ChartCite({
  lang, title, page, set, level, image = false, children,
}: {
  lang: Lang
  /** What the chart is, in the citation sentence and the CSV header. */
  title: string
  /** The path this chart is published at, for the citation URL. */
  page: string
  /** The /data slug behind it. Omit for a chart with no tabular export. */
  set?: string
  /** Passed through to the transparency export, which is per level. */
  level?: string
  /** Whether the chart inside is an SVG and can therefore be rasterised. The
   *  segmented bar and the bar list are HTML and are not; offering them a
   *  button that quietly does nothing is worse than not offering one. */
  image?: boolean
  children: React.ReactNode
}) {
  const s = strings(lang).cite
  const box = useRef<HTMLElement>(null)
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)

  const url = absolute(page)
  const retrieved = today()
  const line = citation({ title, url, lang, retrieved })
  const csvHref = set
    ? `/data/${set}.csv?lang=${lang}${level ? `&level=${level}` : ''}`
    : null

  async function copy() {
    try {
      await navigator.clipboard.writeText(line)
      setCopied(true)
      setTimeout(() => setCopied(false), 2200)
    } catch {
      // No clipboard permission, or an insecure origin. The sentence is on the
      // page and selectable, so there is nothing to recover from.
    }
  }

  async function png() {
    const svg = box.current?.querySelector('svg')
    if (!svg || busy) return
    setBusy(true)
    try {
      const rect = svg.getBoundingClientRect()
      const w = Math.max(1, Math.round(rect.width))
      const h = Math.max(1, Math.round(rect.height))
      const strip = 26

      // A serialised clone, sized explicitly: these charts are laid out by CSS
      // from a viewBox alone, and an SVG with no width/height rasterises to
      // nothing at all in most browsers.
      const clone = svg.cloneNode(true) as SVGSVGElement
      clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
      clone.setAttribute('width', String(w))
      clone.setAttribute('height', String(h))
      const xml = new XMLSerializer().serializeToString(clone)

      const img = new Image()
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`
      await img.decode()

      const scale = 2
      const canvas = document.createElement('canvas')
      canvas.width = w * scale
      canvas.height = (h + strip) * scale
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      ctx.scale(scale, scale)
      // Painted white first: the SVG has no background of its own, and a
      // transparent PNG dropped into a dark slide loses every axis label.
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, w, h + strip)
      ctx.drawImage(img, 0, 0, w, h)

      // The citation along the bottom edge. Not a decoration: this is the strip
      // that makes the exported image self-describing wherever it is pasted.
      ctx.fillStyle = '#71717a'
      ctx.font = '11px sans-serif'
      ctx.fillText(line, 6, h + 16, w - 12)

      await new Promise<void>(done => {
        canvas.toBlob(blob => {
          if (!blob) return done()
          const href = URL.createObjectURL(blob)
          const a = document.createElement('a')
          a.href = href
          a.download = csvName(set ?? 'chart', retrieved).replace(/\.csv$/, '.png')
          a.click()
          URL.revokeObjectURL(href)
          done()
        }, 'image/png')
      })
    } catch {
      // A tainted canvas or a serialiser refusal. The chart is still on screen.
    } finally {
      setBusy(false)
    }
  }

  return (
    <figure ref={box} className="mb-0">
      {children}

      <figcaption className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-3 text-xs text-ink-mute">
        <span className="tracking-tight">
          <span className="font-semibold text-ink">somossha</span>
          <span className="font-semibold text-brand">.me</span>
          <span className="ml-2">{s.retrieved(retrieved)}</span>
        </span>

        <span className="ml-auto flex flex-wrap items-center gap-x-4 gap-y-2">
          <button type="button" onClick={copy} className={LINK}>
            {copied ? s.copied : s.copy}
          </button>
          {csvHref && (
            <a href={csvHref} download className={LINK}>{s.csv}</a>
          )}
          {image && (
            <button type="button" onClick={png} disabled={busy} className={LINK}>
              {s.png}
            </button>
          )}
        </span>

        {/* The sentence itself, on the page, so it can be read and selected by
            anyone whose clipboard the button cannot reach. */}
        <span className="selectable w-full break-words text-ink-mute">{line}</span>
      </figcaption>
    </figure>
  )
}

const LINK = 'underline decoration-line underline-offset-4 transition hover:text-brand hover:decoration-brand disabled:opacity-50'
