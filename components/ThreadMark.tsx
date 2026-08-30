/**
 * Three points, and the threads that run between them.
 *
 * WHAT IT MEANS, because a mark that means nothing is decoration and this page
 * cannot afford decoration. The three nodes are the only three parties this
 * ledger has: the person who was made to wait, the office that made them wait,
 * and the public record between them. Nothing here is a party to it, which is
 * the whole argument of the page it sits on. The threads are drawn one at a
 * time and never all at once, because that is also true.
 *
 * PURE CSS AND PURE SVG. No canvas, no animation library, no JavaScript at all:
 * this file adds about a kilobyte to a page and nothing to the runtime. The
 * readers this site is built for are on metered connections, and an animated
 * hero is exactly the kind of thing that is normally paid for with 90KB of
 * somebody's tweening library.
 *
 * The motion is `stroke-dashoffset` on paths given `pathLength="1"`, so every
 * thread draws and retracts over the same normalised length whatever its actual
 * arc, and the stagger is a negative delay: the loop is already in progress on
 * the first frame rather than starting from an empty triangle.
 *
 * It stops completely under prefers-reduced-motion, leaving the full fan drawn.
 * The static state is the finished picture, not an empty one, which is the test
 * of whether an animation was decoration.
 */
export default function ThreadMark({ className = '' }: { className?: string }) {
  // A deliberately uneven triangle. An equilateral one reads as a logo for a
  // consultancy; this one reads as three actual places.
  const nodes: [number, number][] = [[100, 40], [40, 152], [162, 138]]

  const edges: [number, number][] = [[0, 1], [1, 2], [2, 0]]
  // How far the outermost point of each thread stands off the straight line
  // between two nodes. Evenly spaced, and tight: at a third of the edge length
  // the fan stops reading as a bundle of threads and starts reading as three
  // separate petals, which is a flower and not a network.
  const bows = [3, 8, 13, 18, 23]

  const threads = edges.flatMap(([a, b], e) =>
    bows.map((bow, i) => {
      const [x1, y1] = nodes[a]
      const [x2, y2] = nodes[b]
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2
      const dx = x2 - x1, dy = y2 - y1
      const len = Math.hypot(dx, dy)
      // The left-hand normal. For these three nodes traversed in this order it
      // points away from the centroid on all three edges, so every fan opens
      // outward and none of them cross in the middle. Move a node and check
      // that again before trusting it.
      const nx = -dy / len, ny = dx / len
      // A quadratic's furthest point from the chord is HALF the control point's
      // offset, so the control point goes out twice as far as the bow asked for.
      const px = mx + nx * bow * 2
      const py = my + ny * bow * 2
      return {
        key: `${e}-${i}`,
        d: `M${x1} ${y1}Q${px.toFixed(1)} ${py.toFixed(1)} ${x2} ${y2}`,
        // Spread across the fan and across the three edges, so the eye follows
        // one thread round rather than watching three fans pulse together.
        delay: -(e * 1.1 + i * 0.42),
      }
    }),
  )

  return (
    <svg viewBox="0 0 200 200" className={className} role="img" aria-label="somossha">
      <defs>
        <linearGradient id="thread-ink" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ff3d00" />
          <stop offset="55%" stopColor="#b32b00" />
          {/* The far end of every thread is the page's own ink, so the fan
              resolves into the text below it on paper and into the text below
              it on a dark screen. A literal near-black here simply vanished
              against the dark ground, which took the third node with it. This
              mark is never exported, so unlike the charts it can read tokens
              directly. */}
          <stop offset="100%" stopColor="var(--color-line-firm)" />
        </linearGradient>
      </defs>

      <g fill="none" stroke="url(#thread-ink)" strokeWidth={1.35} strokeLinecap="round">
        {threads.map(t => (
          <path
            key={t.key}
            d={t.d}
            pathLength={1}
            className="thread"
            style={{ animationDelay: `${t.delay}s` }}
          />
        ))}
      </g>

      {nodes.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={4.2} fill="var(--color-line-firm)" />
      ))}
    </svg>
  )
}
