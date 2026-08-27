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

const RAMP = ['#ffe0d6', '#ffb499', '#ff855c', '#ff3d00', '#b32b00']

function Empty({ label }: { label: string }) {
  return (
    <div className="flex h-56 items-center justify-center rounded-lg border border-dashed border-line text-sm text-ink-mute">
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
            <line x1={P.l} x2={W - P.r} y1={y} y2={y} stroke="#e4e4e7" strokeWidth={1} />
            <text x={P.l - 8} y={y + 4} textAnchor="end" fontSize={11} fill="#71717a">
              {f.num(Math.round(10 ** t - 1))}
            </text>
          </g>
        )
      })}
      {ticks(maxX).map(t => {
        const x = P.l + (t / maxX) * (W - P.l - P.r)
        return (
          <text key={`x${t}`} x={x} y={H - P.b + 18} textAnchor="middle" fontSize={11} fill="#71717a">
            {f.num(Math.round(10 ** t - 1))}
          </text>
        )
      })}
      <line x1={P.l} x2={W - P.r} y1={H - P.b} y2={H - P.b} stroke="#111" strokeWidth={1} />
      <line x1={P.l} x2={P.l} y1={P.t} y2={H - P.b} stroke="#111" strokeWidth={1} />

      {points.map(p => (
        <circle key={p.id} cx={px(p.x)} cy={py(p.y)} r={pr(p.r)}
                fill="#ff3d00" fillOpacity={0.28} stroke="#ff3d00" strokeWidth={1.5}>
          <title>{`${p.label}\n${xLabel}: ${f.num(p.x)}\n${yLabel}: ${f.num(p.y)}`}</title>
        </circle>
      ))}

      <text x={(W + P.l) / 2} y={H - 6} textAnchor="middle" fontSize={12} fill="#3d3d40">{xLabel}</text>
      <text x={14} y={H / 2} textAnchor="middle" fontSize={12} fill="#3d3d40"
            transform={`rotate(-90 14 ${H / 2})`}>{yLabel}</text>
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
    return {
      ...s,
      fill: RAMP[i % RAMP.length],
      d: `M${p(R, a0)}A${R} ${R} 0 ${large} 1 ${p(R, a1)}L${p(r, a1)}A${r} ${r} 0 ${large} 0 ${p(r, a0)}Z`,
    }
  })

  return (
    <div className="flex flex-wrap items-center gap-6">
      <svg viewBox="0 0 260 260" style={{ height }} role="img" aria-label={t.home.chartDistribution}>
        {arcs.map(a => (
          <path key={a.id} d={a.d} fill={a.fill} stroke="#fff" strokeWidth={1.5}>
            <title>{`${a.label}: ${f.num(a.value)} (${f.num(Math.round((a.value / total) * 100))}%)`}</title>
          </path>
        ))}
        <text x={C} y={C - 4} textAnchor="middle" fontSize={26} fontWeight={800} fill="#111">{f.num(total)}</text>
        <text x={C} y={C + 16} textAnchor="middle" fontSize={11} fill="#71717a">{centreLabel ?? t.common.reports}</text>
      </svg>
      <ul className="min-w-0 flex-1 space-y-1.5 text-sm">
        {arcs.map(a => (
          <li key={a.id} className="flex items-center gap-2">
            <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: a.fill }} />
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
          <div className="h-2 w-full overflow-hidden rounded-full bg-line">
            <div className="h-full rounded-full bg-brand" style={{ width: `${(i.value / max) * 100}%` }} />
          </div>
          {i.sub && <p className="mt-1 mb-0 text-xs text-ink-mute">{i.sub}</p>}
        </li>
      ))}
    </ul>
  )
}
