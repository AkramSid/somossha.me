import type { PlaceReportRow } from '../db'
import { DISTRICTS, DIVISIONS, districtById, divisionById } from '../registry/geography'
import { UPAZILAS, upazilaById } from '../registry/upazilas'
import { EMPTY_STATS, type IndexResult, type UnitStats, transparencyIndex } from './transparency'

/**
 * The transparency index, rolled up to a place instead of an office.
 *
 * `lib/model/transparency.ts` scores a unit; this decides which units there are
 * and which reports belong to each. Three levels, because a reader arrives with
 * one of three questions and they are not the same question:
 *
 *   division  8 units, "which part of the country"
 *   district  64 units, "is my district worse than the one next door"
 *   upazila   509 units including the metropolitan thanas, "my own office"
 *
 * MUNICIPALITIES ARE NOT A LEVEL, and that is a data gap rather than a design
 * choice. A report carries a division, a district and an upazila, and there is
 * no vetted registry of the 330-odd pourashavas in the repo. Adding one by
 * transcribing names out of a PDF is the exact failure `lib/registry/upazilas.ts`
 * was written to end. City dwellers are not missing from the grid: Dhaka's
 * fifteen thana election offices are upazila-level rows already.
 *
 * EVERY UNIT IS LISTED, including the ones with no reports. A grid that drops
 * its empty columns answers "where has anyone reported" while appearing to
 * answer "where is it bad", and those two are almost opposites at this stage of
 * the ledger. An unmeasured place is drawn as unmeasured.
 */

export type Level = 'division' | 'district' | 'upazila'
export const LEVELS: readonly Level[] = ['division', 'district', 'upazila']
export const isLevel = (v: string): v is Level => (LEVELS as readonly string[]).includes(v)

export type PlaceUnit = {
  id: string
  bn: string
  en: string
  level: Level
  /** Division id for a district, district id for an upazila. Empty for a division. */
  parent: string
  /** A metropolitan thana rather than a rural upazila. Labelled, never filtered on. */
  thana?: boolean
  stats: UnitStats
  index: IndexResult
}

/** The registry side: every unit at a level, before any report is counted. */
function skeleton(level: Level): Omit<PlaceUnit, 'stats' | 'index'>[] {
  if (level === 'division') {
    return DIVISIONS.map(d => ({ id: d.id, bn: d.bn, en: d.en, level, parent: '' }))
  }
  if (level === 'district') {
    return DISTRICTS.map(d => ({ id: d.id, bn: d.bn, en: d.en, level, parent: d.division }))
  }
  return UPAZILAS.map(u => ({
    id: u.id, bn: u.bn, en: u.en, level, parent: u.district, thana: u.kind === 'thana',
  }))
}

/** Which unit at this level a report belongs to, or null if it names none. */
function keyOf(row: PlaceReportRow, level: Level): string | null {
  if (level === 'division') return row.divisionId || null
  if (level === 'district') return row.districtId || null
  // A report with no upazila is not silently folded into its district: it is
  // counted at the two levels it actually names and dropped at the one it does
  // not. Folding it up would put reports from unknown parts of a district into
  // whichever upazila happened to be first.
  return row.upazila && upazilaById(row.upazila) ? row.upazila : null
}

/**
 * Fold one report into a unit's tally.
 *
 * WHAT MAPS TO WHAT, and what deliberately does not:
 *
 *   repliesRequested  reports a notice was ACTUALLY SENT for, and nothing else.
 *                     This used to be every published report, on the reasoning
 *                     that the right of reply is open on all of them. The
 *                     reasoning was fine and the arithmetic was a libel: no
 *                     notice had ever been sent by any code path, so every
 *                     office in the country scored a hard zero on Reply rate,
 *                     weighted 0.30, for ignoring a letter that did not exist.
 *                     An office that was never asked is UNMEASURED, and `ratio`
 *                     already returns null for an empty denominator so the
 *                     indicator drops and the domain re-weights around it.
 *   repliesReceived   `replied_at`, not state 'replied'. The flag circuit
 *                     breaker in migration 0010 owns `state` and rewrites it
 *                     when a flag trips or is withdrawn; the timestamp is the
 *                     fact and the state is a label.
 *   withReceipt       has_evidence. The receipt indicator is really "was this
 *                     documented", and evidence_kinds is the only signal for it.
 *   overcharged       taka_lost > 0, the generated column: money paid above the
 *                     printed fee, never the gross payment.
 *   medianReplyDays   notice sent to answer received, in whole days, median
 *                     across the unit. Still never `reviewed_at`: that is when a
 *                     moderator looked, and publishing it as reply speed would
 *                     be scoring an office on the length of our own queue.
 *   the three disclosure flags  left null. They are audited by a reviewer per
 *                     office, and no such audit exists per place. Null drops
 *                     the domain and re-weights the rest, which is the whole
 *                     reason transparencyIndex re-weights.
 */
function fold(into: UnitStats, row: PlaceReportRow): void {
  into.reports += 1
  if (row.replyRequestedAt) into.repliesRequested += 1
  if (row.repliedAt) into.repliesReceived += 1
  if (row.resolved) into.resolved += 1
  if (row.hasEvidence) into.withReceipt += 1
  if (row.takaLost > 0) into.overcharged += 1
}

/** Whole days from notice to answer, or null if this report has neither. */
function replyDays(row: PlaceReportRow): number | null {
  if (!row.replyRequestedAt || !row.repliedAt) return null
  const sent = Date.parse(row.replyRequestedAt)
  const back = Date.parse(row.repliedAt)
  if (!Number.isFinite(sent) || !Number.isFinite(back)) return null
  // Clamped at zero. A clock skew that produces a negative turnaround must not
  // flatter an office into a sub-zero reply speed.
  return Math.max(0, (back - sent) / 86_400_000)
}

/** Median of a non-empty list, the mean of the middle two when even. */
function median(xs: number[]): number | null {
  if (!xs.length) return null
  const a = [...xs].sort((x, y) => x - y)
  const mid = a.length >> 1
  return a.length % 2 ? a[mid] : (a[mid - 1] + a[mid]) / 2
}

/** Every unit at one level, scored, in registry order. */
export function placeUnits(rows: PlaceReportRow[], level: Level): PlaceUnit[] {
  const tally = new Map<string, UnitStats>()
  // Turnarounds are collected rather than accumulated, because a median cannot
  // be folded one row at a time the way a count can.
  const turnarounds = new Map<string, number[]>()
  for (const row of rows) {
    const key = keyOf(row, level)
    if (!key) continue
    const at = tally.get(key) ?? EMPTY_STATS(key)
    fold(at, row)
    tally.set(key, at)
    const days = replyDays(row)
    if (days !== null) turnarounds.set(key, [...(turnarounds.get(key) ?? []), days])
  }
  for (const [key, days] of turnarounds) {
    const at = tally.get(key)
    if (at) at.medianReplyDays = median(days)
  }
  return skeleton(level).map(u => {
    const stats = tally.get(u.id) ?? EMPTY_STATS(u.id)
    return { ...u, stats, index: transparencyIndex(stats) }
  })
}

/** Label for a unit's parent, for the "Dhaka · Savar" line under a column. */
export function parentName(unit: PlaceUnit, lang: 'bn' | 'en'): string {
  if (unit.level === 'district') return divisionById(unit.parent)?.[lang] ?? ''
  if (unit.level === 'upazila') return districtById(unit.parent)?.[lang] ?? ''
  return ''
}

export type Sort = 'score' | 'reports' | 'name'
export const SORTS: readonly Sort[] = ['score', 'reports', 'name']
export const isSort = (v: string): v is Sort => (SORTS as readonly string[]).includes(v)

// ---------------------------------------------------------------------------

/**
 * How the reader has narrowed the grid.
 *
 * THIS LIVES IN THE URL, and therefore in the model rather than in the
 * component, because two places have to agree on it: the page reads it out of
 * the query string on the server so the first paint is already the requested
 * view, and the grid writes it back as the reader changes the dropdowns. A
 * parser and a serialiser that disagree produce a link that does not reopen the
 * thing it was copied from, which is the one failure this exists to prevent.
 *
 * It is also what the citation under the grid points at. A figure quoted from
 * the districts of one division has to cite that table and not the national
 * default, or the person checking the citation finds different numbers.
 */
export type PlaceView = { level: Level; parent: string; sort: Sort; scoredOnly: boolean }

export const DEFAULT_VIEW: PlaceView = {
  level: 'division', parent: '', sort: 'score', scoredOnly: false,
}

export function parseView(q: Record<string, string | string[] | undefined>): PlaceView {
  const one = (k: string): string => {
    const v = q[k]
    return (Array.isArray(v) ? v[0] : v) ?? ''
  }
  const level = one('level')
  const lv: Level = isLevel(level) ? level : DEFAULT_VIEW.level
  const sort = one('sort')
  return {
    level: lv,
    // A parent id is only honoured at a level that offers the dropdown. Under
    // `level=division` there is no such control on screen, so an id from the URL
    // would filter every column away with nothing to explain why or undo it.
    parent: lv === 'division' ? '' : one('in'),
    sort: isSort(sort) ? sort : DEFAULT_VIEW.sort,
    scoredOnly: one('scored') === '1',
  }
}

/** Only what differs from the default, so an untouched grid keeps a clean URL. */
export function viewQuery(v: PlaceView): string {
  const q = new URLSearchParams()
  if (v.level !== DEFAULT_VIEW.level) q.set('level', v.level)
  if (v.parent) q.set('in', v.parent)
  if (v.sort !== DEFAULT_VIEW.sort) q.set('sort', v.sort)
  if (v.scoredOnly) q.set('scored', '1')
  return q.toString()
}

/**
 * Ordering for the grid's columns and the league table.
 *
 * Unscored units always sort last, whichever key is chosen. They have no score
 * to compare and putting them at the top of a "by score" list would read as a
 * result. Within them the order is by report count, so the ones closest to
 * being scoreable are nearest the scored ones.
 */
export function sortUnits(units: PlaceUnit[], sort: Sort, lang: 'bn' | 'en'): PlaceUnit[] {
  const scored = (u: PlaceUnit) => u.index.sufficient && u.index.score !== null
  return [...units].sort((a, b) => {
    if (sort === 'name') return a[lang].localeCompare(b[lang], lang === 'bn' ? 'bn' : 'en')
    if (scored(a) !== scored(b)) return scored(a) ? -1 : 1
    if (sort === 'score' && scored(a) && scored(b)) {
      const d = (b.index.score as number) - (a.index.score as number)
      if (d !== 0) return d
    }
    return b.stats.reports - a.stats.reports || a[lang].localeCompare(b[lang])
  })
}

/**
 * One indicator's value for one unit, 0–1, or null when it is unmeasured.
 *
 * The grid asks this per cell. It reads the already-computed domains rather
 * than recomputing, so a cell can never disagree with the score in its own
 * column footer.
 */
export function cellValue(unit: PlaceUnit, rowId: string, kind: 'domain' | 'indicator'): number | null {
  if (!unit.index.sufficient) return null
  if (kind === 'domain') return unit.index.domains.find(d => d.id === rowId)?.score ?? null
  for (const d of unit.index.domains) {
    const hit = d.indicators.find(i => i.id === rowId)
    if (hit) return hit.score
  }
  return null
}

/** Mean of an indicator across the units that have a value for it. */
export function rowAverage(units: PlaceUnit[], rowId: string, kind: 'domain' | 'indicator'): number | null {
  const vals = units.map(u => cellValue(u, rowId, kind)).filter((v): v is number => v !== null)
  if (!vals.length) return null
  return vals.reduce((a, b) => a + b, 0) / vals.length
}
