/**
 * Deterministic ranking. No model, no hand-tuned editorial thumb on the scale.
 *
 * Two things this must never become. It must not be a popularity contest, the
 * loudest district would then own the front page and a single well-evidenced
 * ৳৪০ কোটি tender report would sink. And it must not be a raw money sort, a
 * handful of large public-funds estimates would then occupy every slot forever,
 * and the counter-level reports that make the ledger unique would never surface.
 *
 * So the score is a weighted sum of LOGS. Logs are the whole trick: they let a
 * ৳৫০০ overcharge and a ৳৫০ কোটি tender sit on one axis without the second
 * erasing the first, and they make the ranking insensitive to the exact figure,
 * which matters because public-funds figures are estimates.
 *
 * The scalar produced here orders the list. It is never shown as a quantity and
 * never summed, see LEDGERS in ledger.ts.
 */

export type Scorable = {
  gravity: number            // 1–3, from the categories
  takaLost: number
  daysCounted: number
  publicAmount: number
  basisConfidence: number    // 0–3, how the public figure is known
  peopleAffected: number
  evidenceScore: number      // 0–3, strongest artefact held
  confirms: number
  disputes: number
  ageDays: number
}

const log10 = (n: number) => Math.log10(1 + Math.max(0, n))

/**
 * Wilson score lower bound at 95%. Used so corroboration cannot be gamed by a
 * single confirmation: 1-of-1 yields ~0.21, 40-of-50 yields ~0.68. A plain ratio
 * would rank them identically at 1.0 and 0.8 respectively, backwards.
 */
export function wilsonLowerBound(pos: number, total: number): number {
  if (total <= 0) return 0
  const z = 1.96
  const p = pos / total
  const d = 1 + (z * z) / total
  const centre = p + (z * z) / (2 * total)
  const margin = z * Math.sqrt((p * (1 - p) + (z * z) / (4 * total)) / total)
  return Math.max(0, (centre - margin) / d)
}

/** Intrinsic weight, before corroboration and age. */
export function severity(r: Scorable): number {
  return (
    0.90 * r.gravity +
    1.00 * log10(r.takaLost) +
    0.80 * log10(r.daysCounted) +
    // Discounted by how the figure is known. An unsourced ৳১০০ কোটি claim
    // contributes nothing; the same figure off a published tender contributes
    // fully. This is what keeps the public ledger from being a rumour amplifier.
    0.70 * log10(r.publicAmount) * (r.basisConfidence / 3) +
    0.90 * log10(r.peopleAffected) +
    0.60 * r.evidenceScore
  )
}

/**
 * Age decay, deliberately gentle and floored.
 *
 * Hacker News-style decay is wrong here. A road that failed in 2024 is still a
 * failed road, and a ledger that quietly forgets last year's corruption is doing
 * the offender's work. Half-weight at roughly four years, never below 0.35.
 */
export function recency(ageDays: number): number {
  const years = Math.max(0, ageDays) / 365
  return Math.max(0.35, 1 / Math.pow(1 + years, 0.5))
}

/** Final ordering value. Higher sorts first. */
export function rank(r: Scorable): number {
  const corroboration = 1 + 0.6 * wilsonLowerBound(r.confirms, r.confirms + r.disputes)
  // A disputed report is pushed down but never hidden, suppression by brigading
  // is the obvious attack, so the floor is generous.
  const disputed = r.disputes > r.confirms ? 0.7 : 1
  return severity(r) * corroboration * recency(r.ageDays) * disputed
}

/**
 * A plain-language breakdown of why an item ranks where it does, rendered on the
 * report page. If the ranking cannot be explained on the page it should not be
 * used, an accountability project that ranks by an unexplainable score has the
 * same transparency problem it is complaining about.
 *
 * Returns KEYS, not labels. This module is language-free on purpose: it is the
 * published formula, and a formula that carries Bangla strings renders Bangla on
 * the English page, which is exactly what it did. The words live in i18n under
 * `rv.rankParts`.
 */
export type RankPart = 'gravity' | 'money' | 'days' | 'publicFunds' | 'people' | 'evidence'

export function explain(r: Scorable): { key: RankPart; value: number }[] {
  const parts: { key: RankPart; value: number }[] = [
    { key: 'gravity',     value: 0.90 * r.gravity },
    { key: 'money',       value: 1.00 * log10(r.takaLost) },
    { key: 'days',        value: 0.80 * log10(r.daysCounted) },
    { key: 'publicFunds', value: 0.70 * log10(r.publicAmount) * (r.basisConfidence / 3) },
    { key: 'people',      value: 0.90 * log10(r.peopleAffected) },
    { key: 'evidence',    value: 0.60 * r.evidenceScore },
  ]
  return parts.filter(x => x.value > 0)
}

/**
 * The two factors the published SQL view leaves out.
 *
 * `ranked_reports.rank_score` is `severity_base * decay`, so ordering by it
 * ignores corroboration entirely: a report forty people have confirmed sorts
 * exactly where it would with none, and one that is mostly disputed sorts above
 * one that is not. `rank()` above has always multiplied by both. The view does
 * not, and adding them there would mean a Wilson bound written a second time in
 * SQL, drifting against this one.
 *
 * So the ordering is finished here, over `severity_base` and the report's own
 * age, which is every input `rank()` takes. Callers that hold a row from the
 * view can reach the same number by passing `rank_score` with `ageDays: 0`,
 * the decay already being in it.
 */
export function rankFromBase(
  base: number,
  r: { confirms: number; disputes: number; ageDays: number },
): number {
  const corroboration = 1 + 0.6 * wilsonLowerBound(r.confirms, r.confirms + r.disputes)
  // A disputed report is pushed down but never hidden: suppression by
  // brigading is the obvious attack, so the floor is generous.
  const disputed = r.disputes > r.confirms ? 0.7 : 1
  return base * corroboration * recency(r.ageDays) * disputed
}
