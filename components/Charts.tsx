import { fmt } from '@/lib/format'
import { strings, type Lang } from '@/lib/i18n'

/**
 * LANGUAGE. These used to format every number through toBn() and carry Bangla
 * string defaults, so the English page rendered "১" under the word "রিপোর্ট"
 * inside an otherwise English chart. Every component here now takes `lang` and
 * routes its numbers through fmt(lang).num.
 */

/**
 * Charts as server-rendered SVG. No charting library and no client JavaScript:
 * the pages ship zero KB of chart code, work with JS disabled, and print into
 * the evidence PDF as vector.
 *
 * Hover labels use SVG's native <title>, which the browser renders as a tooltip
 * for free. That is the whole reason this is achievable without a runtime.
 */

/**
 * ONE RAMP, BRAND FIRST, and both facts are the fix for the same bug.
 *
 * It used to run pale to dark, and every chart here orders its parts largest
 * first, so the biggest share of every figure on the site took the faintest
 * tone in the ramp. On a young ledger, where most charts are one category, that
 * meant the donut on the front page drew a nearly white ring and the segmented
 * bar drew a nearly white slab: charts that look broken, or empty, at exactly
 * the moment they are trying to say "this is all of it".
 *
 * It also used to be two ramps, this one and a desaturated set for the
 * segmented bar, on the theory that a bar of bright oranges reads as an
 * accusation louder than the evidence. The theory was sound and the result was
 * a page carrying a brick-red bar above a brand-orange one, which reads as a
 * stale chart or a different site's. Consistency is worth more here: this is a
 * ledger, and the whole argument is that the numbers on it are the same numbers
 * everywhere. The restraint is bought by the steps instead: only the largest
 * share is the full brand and everything after it is paler.
 *
 * Sequential, one hue, light-ward from #ff3d00. Green, red and blue stay out of
 * this file entirely: all three are Bangladeshi party palettes.
 */
const RAMP = ['#ff3d00', '#ff6a3d', '#ff9270', '#ffb69f', '#ffdccd']

/**
 * THE WORDMARK IS INSIDE THE SVG, not beside it.
 *
 * Charts travel. The way a figure from a site like this actually reaches an
 * argument is that somebody screenshots it and puts it in a slide, a WhatsApp
 * thread or a newspaper, and everything outside the chart's own box, the
 * heading, the caption, the source line, is cropped away in that act. A
 * wordmark drawn as part of the drawing survives the crop, and it survives the
 * PNG export in components/ChartCite.tsx for free, because that export is a
 * canvas render of this same SVG.
 *
 * IT IS THE BRANDED WORDMARK, in the two tones the masthead and every figure
 * caption use: the name in ink, the domain in brand orange. It was flat grey,
 * which is what an attribution looks like when nobody has to recognise it. The
 * whole reason to draw it inside the chart is that this is the copy of the mark
 * a stranger sees, on a screenshot, with no page around it, so it should be the
 * mark rather than a monochrome trace of it.
 *
 * WITH A MARGIN. It sat four pixels off the edge, and on the donut the baseline
 * was the last row of the viewBox, so the descender in the "somossha" was
 * clipped by the frame. The inset is the caller's, because only the caller
 * knows where its own data is drawn.
 *
 * It is `aria-hidden` because the chart's own aria-label already names what it
 * is, and a screen reader reading "somossha.me" at the end of every chart is
 * noise. It carries no font-family, so it renders in the page's font in the
 * browser and in the canvas export alike.
 *
 * HIDDEN ON SCREEN, VISIBLE IN THE EXPORT. On the page the mark is redundant:
 * the reader is already on somossha.me, the masthead is above the chart and the
 * source line is directly under it, so a third statement of the domain is just
 * ink in the corner of a figure. It earns its place only once the chart has
 * left, which is exactly what the export is.
 *
 * The hiding is a `visibility` ATTRIBUTE and not a CSS class, deliberately.
 * `render()` in ChartCite serialises a clone of this SVG to a standalone
 * document with no stylesheet attached, so a class would vanish from the export
 * by accident, which is the right result reached by luck and lost the first
 * time somebody inlines the styles. An attribute survives serialisation and is
 * flipped explicitly on the clone. See `revealMarks` there.
 */
export function Watermark({ x, y }: { x: number; y: number }) {
  return (
    // 8px, not 11. It is a mark of origin on somebody else's slide, not a
    // headline: big enough to read at 3x, small enough that the eye goes to the
    // data first. See ChartCite's TITLE_F for the same reasoning on the caption.
    <text x={x} y={y} textAnchor="end" fontSize={8} fontWeight={600}
          letterSpacing="0.02em" aria-hidden="true"
          data-mark="1" visibility="hidden">
      <tspan fill="#111111" className="chart-ink">somossha</tspan>
      <tspan fill="#ff3d00">.me</tspan>
    </text>
  )
}

function Empty({ label }: { label: string }) {
  return (
    <div className="flex h-56 items-center justify-center border border-dashed border-line text-sm text-ink-mute">
      {label}
    </div>
  )
}

// ---------------------------------------------------------------------------

export type ScatterPoint = { id: string; label: string; x: number; y: number; r: number }

/**
 * Log-log scatter. Both axes are log because the data spans orders of magnitude
 *, one district with 4000 reports and forty with 12 renders as a single dot in
 * the corner on a linear axis, which is a chart that hides its own data.
 *
 * log1p keeps zero at the origin instead of at negative infinity.
 */
export function Scatter({
  points, xLabel, yLabel, lang = 'bn', height = 320, emptyLabel,
}: { points: ScatterPoint[]; xLabel: string; yLabel: string; lang?: Lang; height?: number; emptyLabel?: string }) {
  const f = fmt(lang)
  if (!points.length) return <Empty label={emptyLabel ?? strings(lang).home.noReports} />

  const W = 720, H = height, P = { t: 16, r: 16, b: 42, l: 56 }
  const lx = (v: number) => Math.log10(1 + Math.max(0, v))
  const maxX = Math.max(...points.map(p => lx(p.x)), 1)
  const maxY = Math.max(...points.map(p => lx(p.y)), 1)
  const maxR = Math.max(...points.map(p => p.r), 1)

  const px = (v: number) => P.l + (lx(v) / maxX) * (W - P.l - P.r)
  const py = (v: number) => H - P.b - (lx(v) / maxY) * (H - P.t - P.b)
  const pr = (v: number) => 3 + Math.sqrt(Math.max(0, v) / maxR) * 13

  const ticks = (max: number) => Array.from({ length: Math.min(6, Math.ceil(max) + 1) }, (_, i) => i)

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img"
         aria-label={`${xLabel} / ${yLabel}`}>
      {ticks(maxY).map(t => {
        const y = H - P.b - (t / maxY) * (H - P.t - P.b)
        return (
          <g key={`y${t}`}>
            <line x1={P.l} x2={W - P.r} y1={y} y2={y} stroke="#e4e4e7" strokeWidth={1} className="chart-grid" />
            <text x={P.l - 8} y={y + 4} textAnchor="end" fontSize={11} fill="#71717a" className="chart-mute">
              {f.num(Math.round(10 ** t - 1))}
            </text>
          </g>
        )
      })}
      {ticks(maxX).map(t => {
        const x = P.l + (t / maxX) * (W - P.l - P.r)
        return (
          <text key={`x${t}`} x={x} y={H - P.b + 18} textAnchor="middle" fontSize={11} fill="#71717a" className="chart-mute">
            {f.num(Math.round(10 ** t - 1))}
          </text>
        )
      })}
      <line x1={P.l} x2={W - P.r} y1={H - P.b} y2={H - P.b} stroke="#111" strokeWidth={1} className="chart-axis-line" />
      <line x1={P.l} x2={P.l} y1={P.t} y2={H - P.b} stroke="#111" strokeWidth={1} className="chart-axis-line" />

      {points.map(p => (
        <circle key={p.id} cx={px(p.x)} cy={py(p.y)} r={pr(p.r)}
                fill="#ff3d00" fillOpacity={0.28} stroke="#ff3d00" strokeWidth={1.5}>
          <title>{`${p.label}\n${xLabel}: ${f.num(p.x)}\n${yLabel}: ${f.num(p.y)}`}</title>
        </circle>
      ))}

      <text x={(W + P.l) / 2} y={H - 6} textAnchor="middle" fontSize={12} fill="#3d3d40" className="chart-soft">{xLabel}</text>
      <text x={14} y={H / 2} textAnchor="middle" fontSize={12} fill="#3d3d40" className="chart-soft"
            transform={`rotate(-90 14 ${H / 2})`}>{yLabel}</text>
      <Watermark x={W - 14} y={P.t + 8} />
    </svg>
  )
}

// ---------------------------------------------------------------------------

export type Slice = { id: string; label: string; value: number }

/** Donut. Slices below 2% are folded into "অন্যান্য", a pie with forty
 *  hairline wedges communicates nothing and cannot be labelled. */
export function Donut({
  slices, lang = 'bn', height = 260, emptyLabel, centreLabel,
}: { slices: Slice[]; lang?: Lang; height?: number; emptyLabel?: string; centreLabel?: string }) {
  const t = strings(lang)
  const f = fmt(lang)
  const total = slices.reduce((a, s) => a + s.value, 0)
  if (total <= 0) return <Empty label={emptyLabel ?? t.home.noReports} />

  const sorted = [...slices].sort((a, b) => b.value - a.value)
  const big = sorted.filter(s => s.value / total >= 0.02)
  const restVal = total - big.reduce((a, s) => a + s.value, 0)
  const shown = restVal > 0 ? [...big, { id: '_rest', label: t.home.chartOther, value: restVal }] : big

  const R = 100, r = 58, C = 130
  // Sweeps first, then each slice's start as the sum of the ones before it.
  // A running `let` accumulator was simpler to read and is a lint error under
  // react-hooks/immutability; `shown` is folded to at most a handful of slices,
  // so the quadratic scan costs nothing.
  const sweeps = shown.map(x => (x.value / total) * Math.PI * 2)
  const starts = sweeps.map((_, i) =>
    -Math.PI / 2 + sweeps.slice(0, i).reduce((a, b) => a + b, 0))

  const arcs = shown.map((s, i) => {
    const sweep = sweeps[i]
    const a0 = starts[i], a1 = a0 + sweep
    const large = sweep > Math.PI ? 1 : 0
    const p = (rad: number, ang: number) => `${C + rad * Math.cos(ang)} ${C + rad * Math.sin(ang)}`
    // A LONE SLICE IS A FULL CIRCLE, and an SVG arc from a point back to the
    // same point draws nothing at all: start and end coincide, so the renderer
    // has no arc to make and skips it. The donut therefore vanished entirely at
    // N=1, leaving the centre figure floating in white space, which is exactly
    // the state a young ledger spends its first weeks in. Two half sweeps close
    // the ring instead.
    const whole = sweep >= Math.PI * 2 - 1e-6
    const mid = a0 + Math.PI
    const d = whole
      ? `M${p(R, a0)}A${R} ${R} 0 1 1 ${p(R, mid)}A${R} ${R} 0 1 1 ${p(R, a0)}` +
        `M${p(r, a0)}A${r} ${r} 0 1 0 ${p(r, mid)}A${r} ${r} 0 1 0 ${p(r, a0)}Z`
      : `M${p(R, a0)}A${R} ${R} 0 ${large} 1 ${p(R, a1)}L${p(r, a1)}A${r} ${r} 0 ${large} 0 ${p(r, a0)}Z`
    return { ...s, fill: RAMP[i % RAMP.length], d }
  })

  return (
    // Stacked until there is room to sit beside the ring. The legend was a flex
    // sibling of a fixed 260px chart with `flex-1`, so on a phone it was handed
    // whatever was left, which is not enough for a Bangla category name: the
    // labels wrapped a word per line and the counts were pushed off the edge.
    <div className="flex flex-col items-center gap-6 sm:flex-row sm:flex-wrap">
      <svg viewBox="0 0 260 260" style={{ height }} className="max-w-full shrink-0"
           role="img" aria-label={t.home.chartDistribution}>
        {arcs.map(a => (
          <path key={a.id} d={a.d} fill={a.fill} fillRule="evenodd" stroke="#fff" strokeWidth={1.5} className="chart-gap">
            <title>{`${a.label}: ${f.num(a.value)} (${f.num(Math.round((a.value / total) * 100))}%)`}</title>
          </path>
        ))}
        <text x={C} y={C - 4} textAnchor="middle" fontSize={26} fontWeight={800} fill="#111" className="chart-ink">{f.num(total)}</text>
        <text x={C} y={C + 16} textAnchor="middle" fontSize={11} fill="#71717a" className="chart-mute">{centreLabel ?? t.common.reports}</text>
        <Watermark x={250} y={252} />
      </svg>
      {/* `data-legend` and the per-row data attributes are what the PNG export
          reads to redraw this key inside the image. The slices are an SVG and
          this key is HTML beside them, so without it an exported donut is a ring
          of colours with nothing anywhere saying which colour is which. Declared
          rather than scraped, so restyling this list cannot silently empty the
          legend in the file. See colourKey() in components/ChartCite.tsx. */}
      <ul data-legend className="w-full min-w-0 space-y-1.5 text-sm sm:w-auto sm:flex-1">
        {arcs.map(a => (
          <li key={a.id} data-key={a.label} data-fill={a.fill} data-value={f.num(a.value)}
              className="flex items-center gap-2">
            <span className="h-3 w-3 shrink-0" style={{ background: a.fill }} />
            <span className="flex-1 text-ink-soft">{a.label}</span>
            <span className="tnum text-ink-mute">{f.num(a.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

// ---------------------------------------------------------------------------

export type BarItem = { id: string; label: string; value: number; sub?: string; href?: string }

export function BarList({
  items, lang = 'bn', unit = '', emptyLabel,
}: { items: BarItem[]; lang?: Lang; unit?: string; emptyLabel?: string }) {
  const f = fmt(lang)
  if (!items.length) return <Empty label={emptyLabel ?? strings(lang).home.noReports} />
  const max = Math.max(...items.map(i => i.value), 1)
  return (
    <ul className="space-y-2.5">
      {items.map(i => (
        <li key={i.id}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate text-ink-soft">{i.label}</span>
            <span className="tnum shrink-0 text-ink">{f.num(i.value)}{unit}</span>
          </div>
          <div className="h-2 w-full overflow-hidden bg-line">
            <div className="h-full bg-brand" style={{ width: `${(i.value / max) * 100}%` }} />
          </div>
          {i.sub && <p className="mt-1 mb-0 text-xs text-ink-mute">{i.sub}</p>}
        </li>
      ))}
    </ul>
  )
}

// ---------------------------------------------------------------------------

export type Segment = {
  id: string
  label: string
  value: number
  /** Rendered under the legend row. Say what the segment MEANS, not its size. */
  note?: string
  /** Left unmarked. A good outcome is the baseline, not an achievement. */
  neutral?: boolean
}

/**
 * One denominator, split into named parts, drawn as a single bar.
 *
 * A donut answers "what is the mix" and answers it badly at small N, where two
 * slices and a hairline look like a finding. A segmented bar answers "how much
 * of the whole is this part", which is the question that actually gets asked of
 * this data, and it degrades honestly: at N=1 it is one full-width block that
 * obviously says nothing, rather than a pie chart implying a distribution.
 *
 * THE DENOMINATOR IS PART OF THE CHART. `denominatorLabel` prints beside the
 * headline, not under a heading where a screenshot can crop it off, and below
 * `minForRate` observations **no percentage is drawn at all**: the bar still
 * renders, labelled in counts. Same rule as ServiceOutcomes and for the same
 * reason: a share over three reports is noise wearing a number's clothes. See
 * lib/model/service.ts, MIN_FOR_RATE.
 *
 * COLOUR. The shared RAMP above, darkest first because the segments are
 * ordered largest first. A segment marked `neutral` takes no colour at all,
 * which is how "served cleanly" is rendered: receiving what you are entitled to
 * is the baseline, and only the shortfall is marked.
 *
 * Server-rendered HTML, no client JS, prints as vector like the rest.
 */
const MUTED_NEUTRAL = 'var(--color-nodata)'

/** The marked segments, darkest first, matching the order they are drawn in. */
const MUTED = RAMP

/**
 * Ink for a segment label, matched to the segment rather than to the palette, so
 * a recoloured ramp cannot silently lose its labels.
 *
 * Darker than it was, and it had to be: #ff3d00 is light enough to reject white
 * text (3.5:1) and dark enough that the old #40170a cleared only 4.4:1 on it,
 * which is under the floor. #2b0d04 reads at 5.1:1 on the brand and 14:1 on the
 * palest step, so every tone in the ramp carries its number legibly.
 */
const INK_ON_LIGHT = '#2b0d04'
const labelOn = (hex: string): string => {
  const v = (i: number) => {
    const c = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  const L = 0.2126 * v(0) + 0.7152 * v(1) + 0.0722 * v(2)
  return L < 0.2 ? '#ffffff' : INK_ON_LIGHT
}

export function SegmentBar({
  segments, denominator, denominatorLabel, lang = 'bn',
  headlineId, minForRate = 0, caption, emptyLabel,
}: {
  segments: Segment[]
  denominator: number
  /** What the N counts, already pluralised by the caller. */
  denominatorLabel: string
  lang?: Lang
  /** Which segment gets the large treatment. Defaults to the first. */
  headlineId?: string
  minForRate?: number
  caption?: string
  emptyLabel?: string
}) {
  const t = strings(lang)
  const f = fmt(lang)

  if (denominator <= 0) return <Empty label={emptyLabel ?? t.home.noReports} />

  const shown = segments.filter(s => s.value > 0)
  // Percentages are withheld below the threshold; the counts never are.
  const showPct = denominator >= minForRate
  const pct = (v: number) => (v / denominator) * 100
  const head = shown.find(s => s.id === headlineId) ?? shown[0]

  // Each marked segment takes the next ramp tone; neutral ones take none and
  // do not advance it. A running `let` accumulator reads better and is a lint
  // error under react-hooks/immutability, so the index is the count of marked
  // segments before this one. Same shape as the Donut's sweep offsets above,
  // and the list is a handful long, so the quadratic scan costs nothing.
  const filled = shown.map((s, i) => ({
    ...s,
    share: pct(s.value),
    colour: s.neutral
      ? MUTED_NEUTRAL
      : MUTED[shown.slice(0, i).filter(x => !x.neutral).length % MUTED.length],
  }))

  return (
    <div className="border border-line bg-paper-dim p-5 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div className="min-w-0">
          <p className="mb-1.5 text-xs tracking-[0.12em] text-ink-mute uppercase">{head?.label}</p>
          <p className="tnum mb-0 text-4xl leading-none font-semibold text-ink">
            {showPct
              ? `${f.num(Math.round(pct(head?.value ?? 0)))}%`
              : f.num(head?.value ?? 0)}
          </p>
        </div>
        <p className="tnum mb-0 text-sm text-ink-mute">
          {f.num(denominator)} {denominatorLabel}
        </p>
      </div>

      <div className="mt-5 flex h-11 w-full overflow-hidden" role="img"
           aria-label={filled.map(s => `${s.label}: ${f.num(s.value)}`).join(', ')}>
        {filled.map((s, i) => (
          <div
            key={s.id}
            className="flex items-center justify-center"
            style={{
              width: `${s.share}%`,
              background: s.colour,
              // A hairline, not a gap: a gap would make the segments stop
              // summing to the whole, which is the one thing this chart claims.
              boxShadow: i === 0 ? undefined : 'inset 1px 0 0 rgba(255,255,255,0.55)',
            }}
            title={`${s.label}: ${f.num(s.value)}`}
          >
            {s.share >= 12 && (
              <span className="tnum text-xs font-medium" style={{ color: labelOn(s.colour) }}>
                {showPct ? `${f.num(Math.round(s.share))}%` : f.num(s.value)}
              </span>
            )}
          </div>
        ))}
      </div>

      <ul className="mt-4 space-y-2">
        {filled.map(s => (
          <li key={s.id} className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 text-sm">
            <span className="mt-1.5 h-2.5 w-2.5 shrink-0 self-start"
                  style={{ background: s.colour }} />
            <span className="text-ink-soft">{s.label}</span>
            <span className="tnum text-ink-mute">
              {f.num(s.value)}{showPct && ` (${f.num(Math.round(s.share))}%)`}
            </span>
            {s.note && <span className="w-full pl-5 text-xs text-ink-mute">{s.note}</span>}
          </li>
        ))}
      </ul>

      {!showPct && (
        <p className="mt-4 mb-0 text-xs text-ink-mute">{t.svc.tooFew}</p>
      )}
      {caption && <p className="mt-4 mb-0 text-xs leading-relaxed text-ink-mute">{caption}</p>}
    </div>
  )
}
