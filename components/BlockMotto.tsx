import { BOX, DEP, Cube, SOLID } from './BlockGrid'

/**
 * সমস্যাই সব সমস্যার সমাধান, as blocks that come apart and settle back together.
 *
 * Two states from the brand reference: a LOOSE staircase where every row floats
 * free with a gap above and below, and a SETTLED wall where the rows touch and
 * read as one solid object.
 *
 * The occlusion change between them is free. Faces are opaque and painted
 * bottom-to-top and left-to-right, so a row that lifts away simply uncovers the
 * top face of the row beneath, and covers it again on landing.
 */

/**
 * Rows of cells. `null` would leave a cell empty, though nothing uses it now.
 *
 * No word break after সব. A gap there was tried twice, as a part-cube space and
 * as a whole vacant cell, and both opened a hole in the wall with a stray edge
 * inside it. The wall reads better unbroken, and the words are still legible
 * because each cube is its own compartment.
 */
const ROWS: (string | null)[][] = [
  ['স', 'ম', 'স্যা', 'ই'],                    // সমস্যাই
  ['স', 'ব', 'স', 'ম', 'স্যা', 'র'],          // সব সমস্যার
  ['স', 'মা', 'ধা', 'ন'],                     // সমাধান
]

/** Settled: rows touching, bottom row stepped in one cube. */
const SETTLED = { x: [0, 0, 1], y: [0, 0, 0] }

/** Loose: staircase across, each row lifted clear of its neighbours. */
const GAP = 0.24
const LOOSE = { x: [0, 1, 0], y: [-GAP, 0, GAP] }

const DUR = 6.3   // seconds, matching the reference loop

const rowWidth = (row: (string | null)[]) => row.length

function keyframes(): string {
  const at = (s: typeof SETTLED, r: number) =>
    `translate(${s.x[r] * BOX}px, ${s.y[r] * BOX}px)`

  const perRow = ROWS.map((_, r) => `@keyframes somossha-row-${r} {
  0%, 40%   { transform: ${at(SETTLED, r)} }
  52%, 88%  { transform: ${at(LOOSE, r)} }
  100%      { transform: ${at(SETTLED, r)} }
}`).join('\n')

  return `${perRow}
.sm-row { animation: ${DUR}s cubic-bezier(.72,0,.22,1) infinite both }
${ROWS.map((_, r) => `.sm-row-${r} { animation-name: somossha-row-${r} }`).join('\n')}
@media (prefers-reduced-motion: reduce) {
  .sm-row { animation: none }
${ROWS.map((_, r) => `  .sm-row-${r} { transform: ${at(SETTLED, r)} }`).join('\n')}
}`
}

export default function BlockMotto({
  className = '',
  animate = true,
  title = 'সমস্যাই সব সমস্যার সমাধান',
}: { className?: string; animate?: boolean; title?: string }) {
  const maxX = Math.max(...SETTLED.x, ...LOOSE.x)
  const w = (Math.max(...ROWS.map(rowWidth)) + maxX) * BOX + DEP
  const padY = GAP * BOX
  const h = ROWS.length * BOX + DEP + padY * 2

  return (
    <svg
      viewBox={`0 ${-padY} ${w} ${h}`}
      className={className}
      role="img"
      aria-label={title}
      fill="none"
      stroke="currentColor"
      // Hairline, as the reference draws it. At 5 the outline competed with the
      // letters and the whole thing read as a toy rather than a drawing.
      strokeWidth={3}
      strokeLinejoin="round"
    >
      {animate && <style>{keyframes()}</style>}
      <g {...SOLID}>
        {/* Bottom row first: a lower row's top face reaches into the row above. */}
        {ROWS.map((row, r) => ({ row, r }))
          .reverse()
          .map(({ row, r }) => (
            <g key={r} className={animate ? `sm-row sm-row-${r}` : undefined}>
              {row.map((ch, i) => ch === null ? null : (
                <Cube
                  key={i}
                  x={i * BOX}
                  y={r * BOX + DEP}
                  ch={ch}
                  // The reference sets its letters at roughly a third of the
                  // face, with the margin doing the work.
                  fontScale={0.34}
                />
              ))}
            </g>
          ))}
      </g>
    </svg>
  )
}
