/**
 * A wall of lettered cubes, cabinet projection.
 *
 * Occlusion is done by PAINT ORDER with opaque faces, not by working out which
 * neighbours are touching. Each cube is drawn solid, and the order guarantees
 * the right thing covers the right thing:
 *
 *   - a cube's RIGHT face is covered by the front of the cube to its right,
 *     so rows are painted left to right;
 *   - a cube's TOP face is covered by the front of the cube above it,
 *     so rows are painted bottom to top.
 *
 * The earlier version computed adjacency and skipped hidden faces instead. That
 * renders a static wall correctly and cannot animate: the moment a row slides
 * half a cube, "is there a neighbour here" has no answer, and faces flicker in
 * and out. Painting solid in order is correct while settled AND while moving,
 * which is what lets the blocks actually travel instead of cross-fading.
 */

export const BOX = 100   // front face edge
export const DEP = 26    // extrusion depth

export type GridRow = { indent: number; cells: string[] }

export function Cube({ x, y, ch, fontScale = 0.44 }: {
  x: number; y: number; ch: string; fontScale?: number
}) {
  return (
    <g>
      <path d={`M${x} ${y} L${x + DEP} ${y - DEP} L${x + BOX + DEP} ${y - DEP} L${x + BOX} ${y} Z`} />
      <path d={`M${x + BOX} ${y} L${x + BOX + DEP} ${y - DEP} L${x + BOX + DEP} ${y + BOX - DEP} L${x + BOX} ${y + BOX} Z`} />
      <rect x={x} y={y} width={BOX} height={BOX} />
      {/* An empty string is a deliberate blank cube: structure without a letter. */}
      {ch !== '' && <text
        x={x + BOX / 2} y={y + BOX / 2}
        textAnchor="middle" dominantBaseline="central"
        fontSize={BOX * fontScale} fontWeight={400}
        fill="currentColor" stroke="none"
      >
        {ch}
      </text>}
    </g>
  )
}

/**
 * Rows as animatable groups, bottom-first. `rowClass` lets the caller attach a
 * per-row animation without this component knowing anything about motion.
 */
export function GridBody({
  rows, fontScale = 0.44, rowClass,
}: { rows: GridRow[]; fontScale?: number; rowClass?: (r: number) => string | undefined }) {
  return (
    <>
      {rows.map((row, r) => ({ row, r }))
        .reverse()
        .map(({ row, r }) => (
          <g key={r} className={rowClass?.(r)}>
            {row.cells.map((ch, i) => (
              <Cube
                key={i}
                x={(row.indent + i) * BOX}
                y={r * BOX + DEP}
                ch={ch}
                fontScale={fontScale}
              />
            ))}
          </g>
        ))}
    </>
  )
}

/** Opaque faces are what make paint-order occlusion work. */
export const SOLID = { fill: 'var(--color-paper, #fff)' } as const
