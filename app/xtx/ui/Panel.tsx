'use client'

/**
 * One breakdown card: a title, optional tabs, a metric label, and a list of
 * rows drawn as proportional bars you can click to filter the dashboard.
 *
 * THE BAR IS THE ROW, not a bar beside it. A separate chart column next to a
 * label column wastes half the card's width on a card that is three to a row,
 * and it breaks the moment a label is long, which office names always are.
 * Filling the row itself keeps the label readable over the fill and lets a
 * 360px phone draw the same component.
 *
 * A CLICK FILTERS, and a filtered panel collapses to the row you picked with a
 * chip to undo it. Showing the other rows greyed would imply they are still
 * being counted somewhere on the page; they are not, and every other panel has
 * already narrowed to the intersection.
 */

export type Slice = { id: string; label: string; value: number; hint?: string }

export function EmptyState({ children }: { children: React.ReactNode }) {
  return (
    <div className="xtx-empty">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"
        stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 4.5h18l-7 8v6.5l-4 2v-8.5z" />
      </svg>
      <span>{children}</span>
    </div>
  )
}

export function Panel({
  title, tabs, tab, onTab, metrics, metric, onMetric, filter, onClearFilter,
  rows, total, format, empty, note, onPick,
}: {
  title?: string
  /** Two or more views of the same card, e.g. Categories / Outcomes. */
  tabs?: { id: string; label: string }[]
  tab?: string
  onTab?: (id: string) => void
  /** The right-hand toggle, e.g. VISITORS / PAGEVIEWS. Drawn even when there
   *  is only one, because the label is what says what the numbers mean. */
  metrics?: { id: string; label: string }[]
  metric?: string
  onMetric?: (id: string) => void
  /** The value this panel is currently narrowed to, if any. */
  filter?: string | null
  onClearFilter?: () => void
  rows: Slice[]
  /** Denominator for the share bars. Defaults to the largest row. */
  total?: number
  format?: (n: number) => string
  empty?: React.ReactNode
  note?: React.ReactNode
  onPick?: (id: string) => void
}) {
  const denom = Math.max(1, total ?? Math.max(...rows.map(r => r.value), 0))
  const fmt = format ?? ((n: number) => n.toLocaleString())

  return (
    <section className="xtx-panel">
      <header className="xtx-panel-head">
        <div className="xtx-tabs">
          {tabs
            ? tabs.map(t => (
                <button key={t.id} type="button"
                  className={t.id === tab ? 'xtx-tab is-on' : 'xtx-tab'}
                  aria-pressed={t.id === tab}
                  onClick={() => onTab?.(t.id)}>
                  {t.label}
                </button>
              ))
            : <span className="xtx-tab is-on" aria-hidden="true">{title}</span>}
        </div>
        {metrics ? (
          <div className="xtx-metrics">
            {/* A lone metric is a caption saying what the numbers are, not a
                choice. Drawing it as a button would offer a click that does
                nothing and put it in the keyboard's tab order for no reason. */}
            {metrics.map(m => (metrics.length === 1 ? (
              <span key={m.id} className="xtx-metric is-on">{m.label}</span>
            ) : (
              <button key={m.id} type="button"
                className={m.id === metric ? 'xtx-metric is-on' : 'xtx-metric'}
                aria-pressed={m.id === metric}
                onClick={() => onMetric?.(m.id)}>
                {m.label}
              </button>
            )))}
          </div>
        ) : null}
      </header>

      {filter ? (
        <button type="button" className="xtx-chip-x" onClick={onClearFilter}>
          Remove filter <span aria-hidden="true">×</span>
        </button>
      ) : null}

      <div className="xtx-rows">
        {rows.length === 0 ? (
          <EmptyState>{empty ?? 'No data for active filter'}</EmptyState>
        ) : (
          rows.map(r => (
            <button key={r.id} type="button" className="xtx-row"
              title={r.hint ?? `${r.label}: ${fmt(r.value)}`}
              onClick={() => onPick?.(r.id)}>
              <span className="xtx-row-fill" style={{ width: `${(r.value / denom) * 100}%` }} />
              <span className="xtx-row-label">{r.label}</span>
              <span className="xtx-row-value">{fmt(r.value)}</span>
            </button>
          ))
        )}
      </div>

      {note ? <p className="xtx-panel-note">{note}</p> : null}
    </section>
  )
}
