/**
 * Somossha logo: drawn blocks, not an image file.
 *
 *   <Wordmark/>  সমস্যা as three separate extruded cubes, brand orange
 *   <Mark/>      the isometric block cluster, used away from the masthead
 *   <Lockup/>    wordmark + motto, the masthead
 *
 * Inline SVG on purpose. A logo that is an .svg/.png file costs a request,
 * cannot inherit currentColor, and goes fuzzy on a print stylesheet, and the
 * evidence PDF is printed, so the logo has to stay vector all the way to paper.
 *
 * Projection: the wordmark is *cabinet* projection, a flat square face with
 * depth going up-right, because Bangla conjuncts like স্যা become unreadable
 * when sheared onto an isometric plane. Letters stay upright; only the box has
 * depth. The mark is true isometric. Same family, different jobs.
 */

import { BOX, DEP } from './BlockGrid'

/**
 * The logotype: সমস্যা as three solid blocks.
 *
 * Filled, not outlined, and that is a legibility decision rather than a stylistic
 * one. A masthead logo is read at roughly forty pixels tall, where a hairline
 * outline and an orange letter on white simply dissolve. White on solid orange is
 * the highest contrast available in this palette and survives all the way down to
 * a favicon.
 *
 * It also makes the brand cohere: the icon is one solid cube, the logotype is
 * three of them carrying the word.
 *
 * The white SEAMS are the load-bearing detail. Without a stroke between them the
 * three cubes merge into a single orange bar at small sizes and the word stops
 * being three compartments.
 *
 * Deliberately static. Earlier versions animated, and every one of them traded
 * legibility for movement in the one place on the site that can least afford it.
 */

const CLUSTERS = ['স', 'ম', 'স্যা']

/** Three faces, three tones. The shading is what reads as depth once the
 *  outline is gone. */
const FACE = { top: '#ff8354', front: '#ff3d00', right: '#bd2c00' } as const

function SolidCube({ x, ch }: { x: number; ch: string }) {
  const y = DEP
  return (
    <g>
      <path d={`M${x} ${y} L${x + DEP} ${y - DEP} L${x + BOX + DEP} ${y - DEP} L${x + BOX} ${y} Z`} fill={FACE.top} />
      <path d={`M${x + BOX} ${y} L${x + BOX + DEP} ${y - DEP} L${x + BOX + DEP} ${y + BOX - DEP} L${x + BOX} ${y + BOX} Z`} fill={FACE.right} />
      <rect x={x} y={y} width={BOX} height={BOX} fill={FACE.front} />
      <text
        x={x + BOX / 2} y={y + BOX / 2}
        textAnchor="middle" dominantBaseline="central"
        fontSize={BOX * 0.46} fontWeight={500}
        fill="#ffffff" stroke="none"
      >
        {ch}
      </text>
    </g>
  )
}

export function Wordmark({
  className = '',
  title = 'সমস্যা',
}: { className?: string; title?: string }) {
  const w = CLUSTERS.length * BOX + DEP
  const h = BOX + DEP

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className={className}
      role="img"
      aria-label={title}
      // The seam colour, applied to every face edge. Letters opt out via
      // stroke="none" so they stay crisp.
      stroke="#ffffff"
      strokeWidth={5}
      strokeLinejoin="round"
    >
      {CLUSTERS.map((c, i) => <SolidCube key={i} x={i * BOX} ch={c} />)}
    </svg>
  )
}

// ---------------------------------------------------------------------------

/**
 * The mark: four blocks in a pinwheel on an isometric grid.
 *
 * Four equal blocks, none of them on top, arranged so no single one leads. That
 * is the ledger's claim in a glyph: many small entries, none of them the
 * headline. It also tiles, so it survives being cut down to a favicon.
 *
 * Deliberately NOT in the masthead. Sitting next to the wordmark it read as a
 * second logo competing with the first; it earns its place where it can be
 * large and quiet instead.
 */
const ISO_W = 46
const ISO_H = ISO_W / 2
const ISO_D = 34

const cell = (i: number, j: number) => ({ x: (i - j) * ISO_W, y: (i + j) * ISO_H })

function IsoBlock({ i, j, faceFill }: { i: number; j: number; faceFill: string }) {
  const { x, y } = cell(i, j)
  const top = `M${x} ${y - ISO_H} L${x + ISO_W} ${y} L${x} ${y + ISO_H} L${x - ISO_W} ${y} Z`
  const left = `M${x - ISO_W} ${y} L${x} ${y + ISO_H} L${x} ${y + ISO_H + ISO_D} L${x - ISO_W} ${y + ISO_D} Z`
  const right = `M${x + ISO_W} ${y} L${x} ${y + ISO_H} L${x} ${y + ISO_H + ISO_D} L${x + ISO_W} ${y + ISO_D} Z`
  // Opaque, far face to near face. With fill="none" every hidden edge shows
  // through and four blocks read as a wireframe tangle.
  return (
    <g fill={faceFill}>
      <path d={left} />
      <path d={right} />
      <path d={top} />
    </g>
  )
}

const PINWHEEL: [number, number][] = [[0, 0], [1, 0], [1, 1], [2, 1]]

export function Mark({
  className = '',
  /**
   * Face fill. Defaults to the page background so nearer blocks occlude farther
   * ones. Pass "none" when the mark is used as a translucent watermark: an
   * opaque fill would punch a solid rectangle through whatever sits behind it.
   */
  faceFill = 'var(--color-paper, #fff)',
  ...rest
}: { className?: string; faceFill?: string } & React.SVGProps<SVGSVGElement>) {
  const pts = PINWHEEL.map(([i, j]) => cell(i, j))
  const minX = Math.min(...pts.map(p => p.x)) - ISO_W - 2
  const maxX = Math.max(...pts.map(p => p.x)) + ISO_W + 2
  const minY = Math.min(...pts.map(p => p.y)) - ISO_H - 2
  const maxY = Math.max(...pts.map(p => p.y)) + ISO_H + ISO_D + 2
  return (
    <svg
      viewBox={`${minX} ${minY} ${maxX - minX} ${maxY - minY}`}
      className={className}
      role="presentation"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth={4}
      strokeLinejoin="round"
      {...rest}
    >
      {[...PINWHEEL].sort((a, b) => (a[0] + a[1]) - (b[0] + b[1]))
        .map(([i, j], k) => <IsoBlock key={k} i={i} j={j} faceFill={faceFill} />)}
    </svg>
  )
}

/** Masthead: the wordmark alone, in brand orange, with the motto beneath. */
export function Lockup({ motto = true }: { motto?: boolean }) {
  return (
    <div>
      <Wordmark className="h-9 w-auto" />
      {motto && (
        <p className="mt-1.5 mb-0 text-[13px] leading-none text-ink-mute">
          <span className="text-brand">সমস্যা</span>ই সব সমস্যার সমাধান।
        </p>
      )}
    </div>
  )
}
