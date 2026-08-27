'use client'

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { evidenceThumbs } from '@/app/[lang]/r/[id]/actions'
import { fetchRecentReports, type FeedRow } from '@/lib/db'
import { ago, duration, fmt, stamp } from '@/lib/format'
import { path, pick, strings, type Lang } from '@/lib/i18n'
import { categoryById } from '@/lib/registry/categories'
import { districtById } from '@/lib/registry/geography'
import { officeById } from '@/lib/registry/offices'
import ReportPeek from '@/components/ReportPeek'
import { AbuseChip, CostChip, ResultChip } from '@/components/ServiceChip'
import { wasAbused } from '@/lib/model/service'
import FeedFilters, { applyFilters, EMPTY_FILTERS, hasAnyFilter, type Filters } from '@/components/FeedFilters'

/**
 * Reports as they arrive, in two shapes.
 *
 * Polled, not pushed. Realtime's postgres_changes would mean putting whole
 * `reports` rows on a socket held open by anonymous clients, and that table
 * carries the sealed reporter contact; `lib/db.ts` reads the published view
 * instead, and this asks it again every 30 seconds. On a ledger that gains a
 * report every few minutes, a poll is indistinguishable from a push, and it
 * cannot leak a column the view does not select.
 *
 * The first page is server-rendered, so the list is complete before any script
 * runs and a reader with JavaScript off still sees the newest reports.
 *
 * CARDS versus TABLE. Both, chosen by the reader, because they answer different
 * questions. A card is for reading one report; a table is for comparing twenty.
 * Cards are the default: most arrivals are on a phone, and a table on a 390px
 * screen is a horizontal scroll pretending to be a layout. The table is still
 * offered there and scrolls inside its own container rather than pushing the
 * page sideways.
 */
const POLL_MS = 30_000
/** Signed thumbnail URLs last 30 minutes. Re-minted well before that, because a
 *  reader who leaves the tab open should not come back to broken images. */
const SHOTS_TTL_MS = 20 * 60_000
const VIEW_KEY = 'somossha.feed.view'

/** Photographs already signed for this page, keyed by complaint id. */
export type Shots = Record<string, { id: string; thumb: string; kind: string }[]>

type View = 'cards' | 'table'

/**
 * The chosen view, remembered per browser.
 *
 * Held in a tiny external store and read through useSyncExternalStore rather
 * than hydrated in an effect. Reading localStorage during render would make the
 * client's first paint disagree with the server's HTML; setting it from an
 * effect fixes that but costs a second render on every mount and trips the
 * cascading-render rule. useSyncExternalStore is the case this API exists for:
 * the server snapshot is the default, the client snapshot is what was saved,
 * and React reconciles the two itself.
 *
 * The value is cached after the first read so the snapshot is referentially
 * stable, which useSyncExternalStore requires: recomputing it on every call
 * would loop.
 */
let cached: View | null = null
const listeners = new Set<() => void>()

function viewSnapshot(): View {
  if (cached === null) {
    try {
      const saved = localStorage.getItem(VIEW_KEY)
      cached = saved === 'table' || saved === 'cards' ? saved : 'cards'
    } catch {
      // Private mode, or site data blocked. The default is correct anyway.
      cached = 'cards'
    }
  }
  return cached
}

/** The server has no storage, so it always renders the default. */
const serverSnapshot = (): View => 'cards'

function subscribeView(fn: () => void): () => void {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}

function saveView(v: View): void {
  cached = v
  try { localStorage.setItem(VIEW_KEY, v) } catch { /* nothing to recover */ }
  listeners.forEach(fn => fn())
}

export default function LiveFeed({
  initial, lang,
}: { initial: FeedRow[]; lang: Lang }) {
  const s = strings(lang)
  const [rows, setRows] = useState<FeedRow[]>(initial)
  const [fresh, setFresh] = useState<Set<string>>(new Set())
  const [peek, setPeek] = useState<FeedRow | null>(null)
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS)
  const view = useSyncExternalStore(subscribeView, viewSnapshot, serverSnapshot)
  const seen = useRef(new Set(initial.map(r => r.id)))

  // Narrowed in the browser over what is already loaded. See FeedFilters for
  // why this is not a server round trip.
  const visible = useMemo(() => applyFilters(rows, filters, lang), [rows, filters, lang])

  const poll = useCallback(async () => {
    // No point asking while the tab is in the background.
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
    const next = await fetchRecentReports(48)
    if (!next.length) return
    const added = next.filter(r => !seen.current.has(r.id)).map(r => r.id)
    next.forEach(r => seen.current.add(r.id))
    setRows(next)
    if (!added.length) return
    setFresh(new Set(added))
    // The highlight is a signal that something moved, not a permanent state.
    setTimeout(() => setFresh(new Set()), 6000)
  }, [])

  useEffect(() => {
    const t = setInterval(() => { void poll() }, POLL_MS)
    const onVisible = () => { if (document.visibilityState === 'visible') void poll() }
    document.addEventListener('visibilitychange', onVisible)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onVisible) }
  }, [poll])

  const open = useCallback((r: FeedRow) => setPeek(r), [])

  /**
   * Photographs for the cards on screen.
   *
   * Asked for in one batch per page of rows rather than per card, and only for
   * ids not already held. `has_evidence` on the row is the reporter's own
   * declaration ("I have a receipt"), not a count of approved files, so it
   * cannot be used to reserve space: a card that draws a skeleton and then
   * collapses is worse than one that grows. Nothing is reserved, and the tile
   * appears when the picture does.
   */
  const [shots, setShots] = useState<Shots>({})
  const shotsAt = useRef(0)

  useEffect(() => {
    const ids = visible.slice(0, 48).map(r => r.id)
    const stale = Date.now() - shotsAt.current > SHOTS_TTL_MS
    const missing = stale ? ids : ids.filter(id => !(id in shots))
    if (!missing.length) return
    let live = true
    evidenceThumbs(missing).then(got => {
      if (!live) return
      shotsAt.current = Date.now()
      // Ids that came back with nothing are recorded as empty, or every poll
      // would ask again for the same reports that have no photographs.
      const blanks: Shots = {}
      for (const id of missing) blanks[id] = got[id] ?? []
      setShots(prev => (stale ? blanks : { ...prev, ...blanks }))
    }).catch(() => {
      // A failed signing round leaves the cards as they are. The peek still
      // mints its own URLs when a card is opened.
    })
    return () => { live = false }
  }, [visible, shots])

  return (
    <section className="mt-24">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h2 className="mb-0">{s.home.liveTitle}</h2>
          {/* The ping runs only while nothing is layered over it. A looping
              animation behind a backdrop-filter forces the blurred panel to
              re-sample every frame, which reads as the overlay vibrating. */}
          <span className="inline-flex items-center gap-1.5 rounded-full border border-brand/30 bg-brand-tint px-2.5 py-1 text-xs font-medium text-brand">
            <span className="relative flex h-1.5 w-1.5">
              {!peek && (
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand opacity-70" />
              )}
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-brand" />
            </span>
            {s.home.liveTag}
          </span>
        </div>

        {rows.length > 0 && (
          <div
            role="group"
            aria-label={s.home.feedView}
            className="glass-soft inline-flex shrink-0 rounded-full p-1"
          >
            {(['cards', 'table'] as const).map(v => (
              <button
                key={v}
                type="button"
                onClick={() => saveView(v)}
                aria-pressed={view === v}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                  view === v
                    ? 'bg-brand text-white shadow-sm'
                    : 'text-ink-soft hover:text-brand'
                }`}
              >
                {v === 'cards' ? s.home.feedCards : s.home.feedTable}
              </button>
            ))}
          </div>
        )}
      </div>

      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-ink-mute">{s.home.liveNote}</p>

      {rows.length > 0 && (
        <FeedFilters rows={rows} shown={visible.length} filters={filters} onChange={setFilters} lang={lang} />
      )}

      {rows.length === 0 ? (
        <div className="mt-8 flex flex-col items-center gap-3 rounded-2xl border border-dashed border-line px-6 py-12 text-center">
          <p className="mb-0 text-sm text-ink-mute">{s.home.liveEmpty}</p>
          <Link
            href={path(lang, '/report')}
            className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-deep"
          >
            {s.home.ctaReport}
          </Link>
        </div>
      ) : visible.length === 0 ? (
        <div className="mt-6 flex flex-col items-center gap-3 rounded-2xl border border-dashed border-line px-6 py-12 text-center">
          <p className="mb-0 text-sm text-ink-mute">{s.home.filterNone}</p>
          {hasAnyFilter(filters) && (
            <button
              type="button"
              onClick={() => setFilters(EMPTY_FILTERS)}
              className="rounded-lg border border-line px-4 py-2 text-sm font-medium text-ink-soft transition hover:border-brand hover:text-brand"
            >
              {s.home.filterClear}
            </button>
          )}
        </div>
      ) : view === 'cards' ? (
        <Cards rows={visible} fresh={fresh} lang={lang} onOpen={open} shots={shots} />
      ) : (
        <Table rows={visible} fresh={fresh} lang={lang} onOpen={open} />
      )}

      {peek && <ReportPeek key={peek.id} row={peek} lang={lang} onClose={() => setPeek(null)} />}

      <style>{`
        @keyframes feed-in {
          from { opacity: 0; transform: translateY(-8px) }
          to   { opacity: 1; transform: translateY(0) }
        }
        @media (prefers-reduced-motion: reduce) {
          [style*="feed-in"] { animation: none !important }
        }
      `}</style>
    </section>
  )
}

/**
 * The photographs on a card, laid out the way a timeline lays them out.
 *
 * One picture gets the full width and a landscape frame; two split it; three put
 * the first one tall beside a stacked pair; four make a square of it. The frame
 * is a fixed 16/10 whatever the count, so a row of cards keeps its rhythm and a
 * portrait photograph cannot stretch one card to twice the height of its
 * neighbours. Cropping to fill is the cost, and it is the right one here: this
 * is a thumbnail whose job is to say what kind of thing was filed. The full,
 * uncropped, watermarked image is one click away in the peek.
 *
 * Thumbnails are the 480px copies, so four of them cost less than one full
 * image would.
 */
function CardShots({ shots, lang }: { shots: { id: string; thumb: string }[]; lang: Lang }) {
  const s = strings(lang)
  const f = fmt(lang)
  if (!shots.length) return null
  const list = shots.slice(0, 4)
  const n = list.length

  return (
    <div className="mt-3 overflow-hidden rounded-xl border border-line bg-paper-dim">
      <div className={`grid aspect-[16/10] gap-px ${n > 1 ? 'grid-cols-2' : ''} ${n > 2 ? 'grid-rows-2' : ''}`}>
        {list.map((sh, i) => (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            key={sh.id}
            src={sh.thumb}
            alt={`${s.rv.evidence} ${f.num(i + 1)}`}
            loading="lazy"
            draggable={false}
            onContextMenu={e => e.preventDefault()}
            className={`h-full w-full bg-paper-dim object-cover select-none ${
              n === 3 && i === 0 ? 'row-span-2' : ''
            }`}
          />
        ))}
      </div>
    </div>
  )
}

type ListProps = {
  rows: FeedRow[]
  fresh: Set<string>
  lang: Lang
  onOpen: (r: FeedRow) => void
}

/**
 * The card view.
 *
 * Every card shows enough to decide whether to open it and nothing more: what
 * happened, where, what it cost, and whether the service ever arrived. The
 * narrative is deliberately not here. It is fetched when the card is opened,
 * which keeps the front page's payload flat as the ledger grows.
 */
function Cards({ rows, fresh, lang, onOpen, shots }: ListProps & { shots: Shots }) {
  const s = strings(lang)
  const f = fmt(lang)
  return (
    /**
     * Columns are counted by the grid, not by breakpoints.
     *
     * `auto-fill` with a 19rem floor means the row holds as many cards as the
     * screen has room for and every one of them keeps a readable width: one on
     * a phone, two on a tablet, three or four on a laptop, four on the widest
     * shell. The rejected alternative was sm/lg/xl column classes, which fix the
     * count at four arbitrary widths and get it wrong at every width in between.
     */
    <ul className="mt-8 grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(min(19rem,100%),1fr))]">
      {rows.map(r => {
        const isNew = fresh.has(r.id)
        const office = pick(officeById(r.officeId), lang)
        const district = pick(districtById(r.districtId), lang)
        return (
          <li key={r.id}>
            <button
              type="button"
              onClick={() => onOpen(r)}
              /* The brand edge down the left is the card's spine: it is what
                 makes a wall of four columns read as a column of filed
                 complaints rather than a grid of tiles. Solid on a new arrival,
                 softened otherwise, so "new" still has somewhere to go. */
              className={`group relative flex h-full w-full flex-col overflow-hidden rounded-2xl rounded-l-md border border-l-[3px] p-5 pl-4 text-left transition ${
                isNew
                  ? 'border-brand/40 border-l-brand bg-brand-tint'
                  : 'border-line border-l-brand/55 bg-paper hover:-translate-y-0.5 hover:border-brand/40 hover:border-l-brand hover:shadow-[0_12px_30px_-12px_rgba(17,17,17,0.18)]'
              }`}
              style={isNew ? { animation: 'feed-in 520ms cubic-bezier(0.16, 1, 0.3, 1)' } : undefined}
            >
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-mute">
                {/* An id can outlive its registry entry, so join only what
                    resolved and a retired office leaves no stray separator. */}
                <span className="font-medium text-ink-soft">
                  {[office, district].filter(Boolean).join(' · ')}
                </span>
                {r.hasEvidence && (
                  <span className="rounded-full border border-brand/30 bg-brand-tint px-2 py-0.5 font-medium text-brand">
                    {s.rv.evidence}
                  </span>
                )}
              </div>

              {/* Same size and weight as the title inside the peek, so opening
                  a card does not change the size of the thing you clicked. */}
              <h3 className="mt-3 mb-0 line-clamp-3 text-lg leading-snug font-bold tracking-tight text-ink transition group-hover:text-brand">
                {r.subject}
              </h3>

              <CardShots shots={shots[r.id] ?? []} lang={lang} />

              {r.categories.length > 0 && (
                <ul className="mt-3 flex flex-wrap gap-1.5">
                  {r.categories.slice(0, 3).map(c => (
                    <li key={c} className="rounded-full border border-line bg-paper-dim px-2 py-0.5 text-[11px] text-ink-mute">
                      {pick(categoryById(c), lang) || c}
                    </li>
                  ))}
                </ul>
              )}

              {(r.serviceResult || r.serviceCost || wasAbused(r.abuse)) && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <ResultChip id={r.serviceResult} lang={lang} size="xs" />
                  <CostChip id={r.serviceCost} lang={lang} size="xs" />
                  <AbuseChip id={r.abuse} lang={lang} size="xs" />
                </div>
              )}

              {/* Pushed to the bottom so cards of different heights still line
                  their figures up across a row. */}
              {/* Pushed to the bottom so cards of different heights still line
                  their figures up across a row. */}
              <div className="mt-auto flex flex-wrap gap-x-6 gap-y-2 pt-5">
                {r.takaLost > 0 && (
                  <Figure label={s.rv.citizenLoss} value={`${f.cur}${f.taka(r.takaLost)}`} />
                )}
                {/* Hours, not days: a morning at a counter is not a lost day,
                    and rounding it up to one is how the দিন figure inflates. */}
                {r.hoursCounted > 0 && (
                  <Figure label={s.rv.timeLost} value={duration(r.hoursCounted, lang)} />
                )}
                {r.publicAmount > 0 && (
                  <Figure label={s.rv.publicEstimate} value={`${f.cur}${f.taka(r.publicAmount)}`} />
                )}
              </div>

              {/* Both times. The relative one is what the eye wants; the exact
                  one is what a ledger entry has to carry to be citable. */}
              <div className="mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-line/70 pt-3">
                <span className="tnum text-xs text-ink-mute">
                  {stamp(r.createdAt, lang)}
                  <span className="mx-1.5 opacity-50">·</span>
                  {ago(r.createdAt, lang)}
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-brand opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100">
                  {s.home.seeDetails}
                  <Arrow />
                </span>
              </div>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <span className="block">
      <span className="block text-[11px] text-ink-mute">{label}</span>
      <span className="tnum block text-sm font-semibold text-brand">{value}</span>
    </span>
  )
}

/**
 * The table view.
 *
 * Wrapped in its own overflow container: wide content scrolls inside itself and
 * the page body never scrolls sideways, which is the rule that the missing
 * overflow-x on html/body broke once already.
 */
function Table({ rows, fresh, lang, onOpen }: ListProps) {
  const s = strings(lang)
  const f = fmt(lang)
  return (
    <div className="mt-8 overflow-x-auto rounded-2xl border border-line">
      <table className="w-full min-w-[46rem] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-line bg-paper-dim">
            <Th className="w-[38%]">{s.home.colSubject}</Th>
            <Th>{s.home.colOffice}</Th>
            <Th>{s.home.colResult}</Th>
            <Th className="text-right">{s.home.colLoss}</Th>
            <Th className="text-right whitespace-nowrap">{s.home.colWhen}</Th>
          </tr>
        </thead>
        <tbody>
          {rows.map(r => {
            const isNew = fresh.has(r.id)
            return (
              <tr
                key={r.id}
                onClick={() => onOpen(r)}
                tabIndex={0}
                role="button"
                onKeyDown={e => {
                  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(r) }
                }}
                className={`cursor-pointer border-b border-line/70 transition last:border-0 focus:outline-none focus-visible:bg-brand-tint ${
                  isNew ? 'bg-brand-tint' : 'hover:bg-brand-tint/40'
                }`}
                style={isNew ? { animation: 'feed-in 520ms cubic-bezier(0.16, 1, 0.3, 1)' } : undefined}
              >
                <Td>
                  <span className="flex items-start gap-2">
                    <span className="font-medium text-ink">{r.subject}</span>
                    {r.hasEvidence && (
                      <span className="mt-0.5 shrink-0 rounded-full border border-brand/30 bg-brand-tint px-1.5 py-0.5 text-[10px] font-medium text-brand">
                        {s.rv.evidence}
                      </span>
                    )}
                  </span>
                </Td>
                <Td className="text-ink-soft">
                  {pick(officeById(r.officeId), lang)}
                  <span className="block text-xs text-ink-mute">{pick(districtById(r.districtId), lang)}</span>
                </Td>
                <Td>
                  <span className="flex flex-wrap gap-1">
                    <ResultChip id={r.serviceResult} lang={lang} size="xs" />
                    <AbuseChip id={r.abuse} lang={lang} size="xs" />
                  </span>
                </Td>
                <Td className="tnum text-right whitespace-nowrap">
                  {r.takaLost > 0 && <span className="font-semibold text-brand">{f.cur}{f.taka(r.takaLost)}</span>}
                  {r.hoursCounted > 0 && (
                    <span className="block text-xs text-ink-mute">{duration(r.hoursCounted, lang)}</span>
                  )}
                </Td>
                <Td className="tnum text-right whitespace-nowrap text-ink-mute">
                  {stamp(r.createdAt, lang)}
                  <span className="block text-[11px] opacity-70">{ago(r.createdAt, lang)}</span>
                </Td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function Th({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <th scope="col" className={`px-4 py-3 text-xs font-semibold tracking-wide text-ink-mute uppercase ${className}`}>
      {children}
    </th>
  )
}

function Td({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <td className={`px-4 py-3.5 align-top ${className}`}>{children}</td>
}

function Arrow() {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5" aria-hidden="true">
      <path d="M7.22 4.22a.75.75 0 011.06 0l5 5a.75.75 0 010 1.06l-5 5a.75.75 0 11-1.06-1.06L11.69 10 7.22 5.28a.75.75 0 010-1.06z" />
    </svg>
  )
}
