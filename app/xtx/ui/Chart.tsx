'use client'

import { useState } from 'react'
import type { DailyPoint } from '@/lib/model/admin-stats'
import { EmptyState } from './Panel'

/**
 * A hovered bar series. Days on the overview, hours in the last-24 strip,
 * sends per day on Mail: one component, because three chart grammars on a
 * dashboard two people read is two grammars too many.
 *
 * A ZERO IS DRAWN, not skipped. A missing bar and a bar of height zero are
 * different claims and only one of them is true here, so a zero day gets a
 * hairline in the no-data grey rather than a gap that reads as "no chart".
 */
export function Chart({ points, unit }: { points: DailyPoint[]; unit: string }) {
  const [at, setAt] = useState<number | null>(null)
  const max = Math.max(1, ...points.map(p => p.count))

  if (points.length === 0) {
    return <div className="xtx-chart"><EmptyState>Nothing in this range</EmptyState></div>
  }

  const hovered = at === null ? null : points[at]
  return (
    <div className="xtx-chart" onMouseLeave={() => setAt(null)}>
      <div className="xtx-chart-bars">
        {points.map((p, i) => (
          <div key={p.date} className={i === at ? 'xtx-slot is-on' : 'xtx-slot'}
            onMouseEnter={() => setAt(i)} onFocus={() => setAt(i)} tabIndex={-1}>
            <span className={p.count === 0 ? 'xtx-cbar is-zero' : 'xtx-cbar'}
              style={{ height: `${Math.max(p.count === 0 ? 1.5 : 4, (p.count / max) * 100)}%` }} />
          </div>
        ))}
      </div>
      {hovered ? (
        <div className="xtx-tip" style={{ left: `${((at! + 0.5) / points.length) * 100}%` }}>
          <strong>{hovered.count.toLocaleString()}</strong> {unit}
          <span>{hovered.date}</span>
        </div>
      ) : null}
      <div className="xtx-chart-axis">
        <span>{points[0].date}</span>
        <span>{points[points.length - 1].date}</span>
      </div>
    </div>
  )
}
