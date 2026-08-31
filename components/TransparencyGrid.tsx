'use client'

import { useEffect, useMemo, useState } from 'react'
import ChartCite from '@/components/ChartCite'
import Dropdown, { type DropdownOption } from '@/components/Dropdown'
import { fetchPlaceRows, PLACE_ROW_CAP, type PlaceReportRow } from '@/lib/db'
import { ago, fmt } from '@/lib/format'
import { path, strings, type Lang } from '@/lib/i18n'
import { DISTRICTS, DIVISIONS } from '@/lib/registry/geography'
import {
  cellValue, isLevel, isSort, LEVELS, parentName, placeUnits, rowAverage, sortUnits, viewQuery,
  type Level, type PlaceUnit, type PlaceView, type Sort,
} from '@/lib/model/places'
import { INDEX_ROWS, MIN_REPORTS, band } from '@/lib/model/transparency'

/**
 * The transparency index as a grid: indicators down, places across.
 *
 * Modelled on Stanford CRFM's Foundation Model Transparency Index, which is
 * already the stated source of the scoring method (see lib/model/transparency.ts).
 * The grid is the part of that publication that does the work: a single number
 * per office invites an argument about the number, while fourteen rows invite an
 * argument about a specific claim, which is the argument worth having. It is
 * also the shape that makes a missing measurement visible. A total score hides
 * the fact that nobody has ever audited whether a district publishes its fee
 * list; a row of blank cells cannot.
 *
 * COLOUR. One hue, light to dark, on the accent purple that globals.css already
 * reserves for this index precisely so a low score does not read as a report.
 * Not the source's red-to-blue: green, red and blue are Bangladesh's three party
 * palettes and this file follows components/Charts.tsx in staying out of all
 * three. A single hue is also the correct encoding here on its own merits, the
 * value being a magnitude from 0 to 100 rather than a deviation either side of a
 * midpoint. DARK IS A HIGH SCORE, stated in the legend, because that is the one
 * thing a reader cannot infer and will otherwise assume backwards.
 *
 * UNMEASURED IS NOT ZERO. A place under MIN_REPORTS gets a hatched cell and no
 * number, never a 0% that colours it as the worst in the country. This is the
 * guard from transparency.ts drawn rather than described, and it is why an
 * empty grid on a young ledger is the correct output rather than a broken one.
 *
 * LIVE. First paint is server-rendered so the grid is complete with JavaScript
 * off, then the rows are re-read every POLL_MS the way the feed does it, from
 * the same published projection. Polled and not pushed, for the reason set out
 * in lib/db.ts: Realtime would hold a socket open on a table carrying the
 * sealed reporter contact.
 */

const POLL_MS = 60_000

/**
 * Five steps, validated against the surface before use: steps 1–4 carry the
 * dark ink at 4.66:1 or better, step 5 carries white at 4.96:1. The bands are
 * the quintiles of the score, so a cell's step and the band word under the
 * column footer can never disagree.
 */
const RAMP = ['#f3eefe', '#dccffa', '#bda6f4', '#9b7aea', '#7f56d9'] as const
const RAMP_INK = '#2a1857'
const step = (v: number) => RAMP[Math.min(RAMP.length - 1, Math.floor(v * RAMP.length))]
const inkOn = (hex: string) => (hex === RAMP[4] ? '#ffffff' : RAMP_INK)

/** The hatch behind an unmeasured cell. Not a colour: it must not read as a value. */
const HATCH =
  'repeating-linear-gradient(45deg, var(--color-hatch-a) 0 5px, var(--color-hatch-b) 5px 10px)'

export default function TransparencyGrid({
  initialRows, lang, fetchedAt, view,
}: {
  initialRows: PlaceReportRow[]
  lang: Lang
  /** When the server read the rows. ISO. */
  fetchedAt: string
  /**
   * The filters, parsed from the query string on the server. They arrive as a
   * prop rather than being read from `location` here so that the first paint is
   * already the requested view: reading the URL during render would disagree
   * with the server's HTML, and reading it in an effect would paint the default
   * grid first and correct it afterwards.
   */
  view: PlaceView
}) {
  const s = strings(lang)
  const f = fmt(lang)
  const t = s.grid

  const [rows, setRows] = useState(initialRows)
  const [at, setAt] = useState(fetchedAt)
  const [level, setLevel] = useState<Level>(view.level)
  const [parent, setParent] = useState(view.parent)
  const [sort, setSort] = useState<Sort>(view.sort)
  const [scoredOnly, setScoredOnly] = useState(view.scoredOnly)
  // `ago()` reads the clock, not state, so the freshness line needs a nudge to
  // re-render between polls. A number nobody reads is cheaper than a Date.
  const [, tick] = useState(0)

  useEffect(() => {
    // The server already read the rows for this paint; polling immediately on
    // mount would throw that away and double every visit's query count.
    const id = setInterval(async () => {
      const next = await fetchPlaceRows()
      // Fails closed like every other fetcher here: an error yields [] and the
      // grid keeps the rows it has rather than emptying itself on a blip.
      if (next.length) { setRows(next); setAt(new Date().toISOString()) }
      tick(n => n + 1)
    }, POLL_MS)
    return () => clearInterval(id)
  }, [])

  /**
   * THE VIEW GOES BACK INTO THE URL, because the citation under the grid points
   * at it. A reader who narrows this to the districts of one division and then
   * quotes the figure is quoting that table, and a citation URL that lands the
   * person checking it on all eight divisions is a false citation.
   *
   * `replaceState` and not a router push: a filter is not a page, and twelve of
   * them in the back button is a trap rather than a history. It also keeps this
   * off the server, which would otherwise re-run the page query per dropdown.
   */
  const query = viewQuery({ level, parent, sort, scoredOnly })

  useEffect(() => {
    const { pathname } = window.location
    window.history.replaceState(null, '', query ? `${pathname}?${query}` : pathname)
  }, [query])

  const units = useMemo(() => placeUnits(rows, level), [rows, level])

  const shown = useMemo(() => {
    const inParent = parent ? units.filter(u => u.parent === parent) : units
    const kept = scoredOnly ? inParent.filter(u => u.index.sufficient) : inParent
    return sortUnits(kept, sort, lang)
  }, [units, parent, scoredOnly, sort, lang])

  const scored = shown.filter(u => u.index.sufficient && u.index.score !== null)
  const mean = scored.length
    ? Math.round(scored.reduce((a, u) => a + (u.index.score as number), 0) / scored.length)
    : null

  // ---- the three filter dropdowns -------------------------------------------

  const levelOpts: DropdownOption[] = LEVELS.map(l => ({ value: l, label: t.level[l] }))
  const sortOpts: DropdownOption[] = (['score', 'reports', 'name'] as Sort[])
    .map(v => ({ value: v, label: t.sort[v] }))

  const parentOpts: DropdownOption[] = useMemo(() => {
    if (level === 'district') {
      return DIVISIONS.map(d => ({ value: d.id, label: d[lang], keywords: `${d.bn} ${d.en}` }))
    }
    if (level === 'upazila') {
      return DISTRICTS.map(d => ({
        value: d.id, label: d[lang],
        keywords: `${d.bn} ${d.en} ${DIVISIONS.find(v => v.id === d.division)?.[lang] ?? ''}`,
      }))
    }
    return []
  }, [level, lang])

  const onLevel = (v: string) => {
    if (!isLevel(v)) return
    setLevel(v)
    // The old parent belongs to the old level: a division id is not a district
    // id, and keeping it would filter every column away with no visible cause.
    setParent('')
  }

  /**
   * The same narrowing in words, for the citation sentence. `sort` is left out
   * of it deliberately: it reorders the columns and changes no number, so it
   * belongs in the URL that reproduces the view and not in the sentence that
   * describes the data.
   */
  const scope = [
    t.level[level],
    parent ? parentOpts.find(o => o.value === parent)?.label : null,
    scoredOnly ? t.scoredOnly : null,
  ].filter(Boolean).join(', ')

  return (
    <div>
      <div className="rounded-surface flex flex-wrap items-end gap-3 border border-line bg-paper-dim p-4">
        <Field label={t.levelLabel}>
          <Dropdown value={level} onChange={onLevel} options={levelOpts}
                    label={t.levelLabel} className={FIELD} />
        </Field>

        {parentOpts.length > 0 && (
          <Field label={level === 'district' ? t.inDivision : t.inDistrict}>
            <Dropdown
              value={parent} onChange={setParent} options={parentOpts}
              placeholder={t.allOf}
              label={level === 'district' ? t.inDivision : t.inDistrict}
              searchPlaceholder={t.search}
              noMatchLabel={t.noMatch}
              className={FIELD}
            />
          </Field>
        )}

        <Field label={t.sortLabel}>
          <Dropdown value={sort} onChange={v => { if (isSort(v)) setSort(v) }} options={sortOpts}
                    label={t.sortLabel} className={FIELD} />
        </Field>

        <label className="flex cursor-pointer items-center gap-2 py-2.5 text-sm text-ink-soft">
          <input type="checkbox" checked={scoredOnly} className="accent-brand"
                 onChange={e => setScoredOnly(e.target.checked)} />
          {t.scoredOnly}
        </label>

        <p className="mb-0 ml-auto self-center text-xs text-ink-mute">
          {t.updated} {ago(at, lang)}
        </p>
      </div>

      <Summary lang={lang} shown={shown.length} scored={scored.length} mean={mean}
               capped={rows.length >= PLACE_ROW_CAP} rows={rows.length} />

      {/* Cited at the view being shown: the sentence names the narrowing and
          the URL carries it, so a reader who quotes the districts of one
          division cites that table rather than the national default. */}
      <ChartCite lang={lang} title={t.title} page={path(lang, '/transparency')}
                 set="transparency" scope={scope} query={query}>
        <Grid units={shown} lang={lang} />
        <Legend lang={lang} />
      </ChartCite>

      <h2 className="mt-14 text-2xl">{t.totalsTitle}</h2>
      <p className="mt-2 max-w-3xl text-sm text-ink-soft">{t.totalsLead}</p>
      <ChartCite lang={lang} title={t.totalsTitle} page={path(lang, '/transparency')}
                 set="transparency" scope={scope} query={query}>
        <ScoreBars units={shown} lang={lang} />
      </ChartCite>

      <p className="mt-6 mb-0 text-xs leading-relaxed text-ink-mute">
        {t.guard(f.num(MIN_REPORTS))}
      </p>
    </div>
  )
}

const FIELD = 'w-44 border border-line bg-paper py-2.5 pl-3 text-sm text-ink outline-none focus:border-brand'

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1 text-xs tracking-[0.08em] text-ink-mute uppercase">{label}</p>
      {children}
    </div>
  )
}

function Summary({
  lang, shown, scored, mean, capped, rows,
}: { lang: Lang; shown: number; scored: number; mean: number | null; capped: boolean; rows: number }) {
  const t = strings(lang).grid
  const f = fmt(lang)
  return (
    <div className="rounded-surface mt-4 flex flex-wrap gap-x-8 gap-y-2 border border-line border-t-0 bg-paper px-4 py-3 text-sm">
      <span className="text-ink-soft">{t.placesShown} <strong className="tnum">{f.num(shown)}</strong></span>
      <span className="text-ink-soft">{t.placesScored} <strong className="tnum">{f.num(scored)}</strong></span>
      <span className="text-ink-soft">
        {t.meanScore}{' '}
        {mean === null ? <span className="text-ink-mute">{t.noScore}</span>
                       : <strong className="tnum">{f.num(mean)}</strong>}
      </span>
      {/* Said out loud rather than left for someone to discover: past the cap
          the grid is computed over the newest N reports and is a sample. */}
      {capped && <span className="text-brand">{t.capped(f.num(rows))}</span>}
    </div>
  )
}

// ---------------------------------------------------------------------------

function Grid({ units, lang }: { units: PlaceUnit[]; lang: Lang }) {
  const t = strings(lang).grid
  const f = fmt(lang)

  if (!units.length) {
    return (
      <div className="rounded-surface mt-6 flex h-40 items-center justify-center border border-dashed border-line text-sm text-ink-mute">
        {t.noPlaces}
      </div>
    )
  }

  return (
    // The table scrolls inside its own box. The page body must never scroll
    // sideways, which is the rule globals.css sets with overflow-x: clip.
    <div className="rounded-surface mt-6 overflow-x-auto border border-line">
      {/* `min-w-max` so the columns never squeeze below their content and the
          box scrolls instead; `w-full` so that at eight divisions on a desktop
          the table fills the border it is drawn inside rather than stopping
          two thirds across with the rules running on past it. */}
      <table className="w-full min-w-max border-collapse text-sm">
        <caption className="sr-only">{t.tableCaption}</caption>
        <thead>
          <tr>
            <th scope="col"
                className="sticky left-0 z-10 min-w-52 border-b border-line bg-paper px-3 py-2 text-left text-xs font-medium text-ink-mute">
              {t.indicator}
            </th>
            {units.map(u => (
              <th key={u.id} scope="col"
                  className="min-w-24 border-b border-l border-line bg-paper px-2 py-2 align-bottom text-xs font-semibold">
                <span className="block leading-tight text-ink">{u[lang]}</span>
                {parentName(u, lang) && (
                  <span className="block leading-tight font-normal text-ink-mute">{parentName(u, lang)}</span>
                )}
                {u.thana && <span className="block leading-tight font-normal text-ink-mute">{t.thana}</span>}
              </th>
            ))}
            <th scope="col"
                className="min-w-20 border-b border-l-2 border-line border-l-ink px-2 py-2 align-bottom text-xs font-semibold text-ink">
              {t.average}
            </th>
          </tr>
        </thead>

        <tbody>
          {INDEX_ROWS.map(row => {
            const domain = row.kind === 'domain'
            const avg = rowAverage(units, row.id, row.kind)
            return (
              <tr key={`${row.kind}-${row.id}`} className={domain ? 'border-t border-line' : ''}>
                <th scope="row"
                    className={`sticky left-0 z-10 bg-paper px-3 py-1.5 text-left font-normal whitespace-nowrap ${
                      domain ? 'text-xs font-semibold tracking-wide text-ink uppercase' : 'pl-6 text-ink-soft'
                    }`}>
                  {row[lang]}
                  {domain && (
                    <span className="ml-2 font-normal text-ink-mute">
                      {f.num(Math.round(row.weight * 100))}%
                    </span>
                  )}
                </th>
                {units.map(u => (
                  <Cell key={u.id} value={cellValue(u, row.id, row.kind)} lang={lang}
                        title={`${u[lang]} · ${row[lang]}`} strong={domain} />
                ))}
                <Cell value={avg} lang={lang} title={`${t.average} · ${row[lang]}`} strong={domain} edge />
              </tr>
            )
          })}
        </tbody>

        <tfoot>
          <tr className="border-t-2 border-ink">
            <th scope="row"
                className="sticky left-0 z-10 bg-paper px-3 py-2 text-left text-xs font-semibold tracking-wide text-ink uppercase">
              {t.totalScore}
            </th>
            {units.map(u => (
              <td key={u.id} className="border-l border-line px-2 py-2 text-center">
                {u.index.sufficient && u.index.score !== null ? (
                  <>
                    <span className="tnum block font-semibold text-ink">{f.num(u.index.score)}</span>
                    <span className="block text-[0.65rem] leading-tight text-ink-mute">
                      {band(u.index.score)[lang]}
                    </span>
                  </>
                ) : (
                  <span className="block text-xs text-ink-mute" title={u.index.basis}>—</span>
                )}
              </td>
            ))}
            <td className="border-l-2 border-l-ink px-2 py-2" />
          </tr>
        </tfoot>
      </table>
    </div>
  )
}

function Cell({
  value, lang, title, strong, edge,
}: { value: number | null; lang: Lang; title: string; strong?: boolean; edge?: boolean }) {
  const t = strings(lang).grid
  const f = fmt(lang)
  const border = edge ? 'border-l-2 border-l-ink' : 'border-l border-line'

  if (value === null) {
    return (
      <td className={`${border} px-2 py-1.5 text-center text-xs text-ink-mute`}
          style={{ background: HATCH }} title={`${title}: ${t.unmeasured}`}>
        <span className="sr-only">{t.unmeasured}</span>
        <span aria-hidden="true">·</span>
      </td>
    )
  }

  const bg = step(value)
  const pct = Math.round(value * 100)
  return (
    <td className={`${border} px-2 py-1.5 text-center`}
        style={{ background: bg }}
        title={`${title}: ${f.num(pct)}%`}>
      <span className={`tnum text-xs ${strong ? 'font-semibold' : ''}`} style={{ color: inkOn(bg) }}>
        {f.num(pct)}%
      </span>
    </td>
  )
}

function Legend({ lang }: { lang: Lang }) {
  const t = strings(lang).grid
  const f = fmt(lang)
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3 text-xs text-ink-mute">
      <span className="flex items-center gap-2">
        {t.low}
        <span className="flex" aria-hidden="true">
          {RAMP.map(c => <span key={c} className="h-3.5 w-7" style={{ background: c }} />)}
        </span>
        {t.high}
      </span>
      <span className="flex items-center gap-2">
        <span className="rounded-surface h-3.5 w-7 border border-line" style={{ background: HATCH }} aria-hidden="true" />
        {t.unmeasuredLegend(f.num(MIN_REPORTS))}
      </span>
    </div>
  )
}

// ---------------------------------------------------------------------------

/**
 * Total scores as one bar each, the source publication's headline figure.
 *
 * A bar list and not a column chart: the labels are place names in Bangla, and
 * sixty-four of them under vertical columns is a chart made of rotated text. The
 * track behind each bar is drawn full width so the reader can see what the bar
 * is a share OF, which is the thing a bare bar leaves to be guessed.
 *
 * Unscored places are listed after the scored ones with their report count and
 * no bar. Dropping them would make the list read as a ranking of everywhere,
 * and a reader would take an absent district for a missing row rather than an
 * unmeasured one.
 */
function ScoreBars({ units, lang }: { units: PlaceUnit[]; lang: Lang }) {
  const t = strings(lang).grid
  const f = fmt(lang)
  const ordered = sortUnits(units, 'score', lang)
  const scored = ordered.filter(u => u.index.sufficient && u.index.score !== null)
  const rest = ordered.filter(u => !(u.index.sufficient && u.index.score !== null))

  if (!ordered.length) {
    return (
      <div className="rounded-surface mt-5 flex h-32 items-center justify-center border border-dashed border-line text-sm text-ink-mute">
        {t.noPlaces}
      </div>
    )
  }

  return (
    <div className="rounded-surface mt-5 border border-line">
      <div className="flex items-baseline justify-between border-b border-line px-4 py-2 text-xs tracking-wide text-ink-mute uppercase">
        <span>{t.place}</span>
        <span>{t.score}</span>
      </div>

      <ul className="divide-y divide-line">
        {scored.map(u => {
          const score = u.index.score as number
          return (
            <li key={u.id} className="flex items-center gap-4 px-4 py-2">
              <span className="w-32 shrink-0 truncate text-sm text-ink sm:w-44">{u[lang]}</span>
              <span className="h-3 min-w-0 flex-1 bg-line" aria-hidden="true">
                {/* 4px rounded end on the data end only, anchored to the baseline
                    at the left, so the bar's start is exact and its end is soft. */}
                <span className="block h-full rounded-r-[4px]"
                      style={{ width: `${Math.max(score, 1)}%`, background: RAMP[4] }} />
              </span>
              <span className="tnum w-14 shrink-0 text-right text-sm font-semibold"
                    style={{ color: RAMP[4] }}>
                {f.num(score)}%
              </span>
            </li>
          )
        })}

        {rest.map(u => (
          <li key={u.id} className="flex items-center gap-4 px-4 py-2">
            <span className="w-32 shrink-0 truncate text-sm text-ink-soft sm:w-44">{u[lang]}</span>
            <span className="h-3 min-w-0 flex-1" style={{ background: HATCH }} aria-hidden="true" />
            <span className="w-14 shrink-0 text-right text-xs text-ink-mute">
              {f.num(u.stats.reports)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
