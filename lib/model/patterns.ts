/**
 * Finding patterns in the ledger, arithmetically.
 *
 * Three questions, three standard statistics, no model and no judgement:
 *
 *  1. Which office-and-wrongdoing pairs recur more than chance would produce?
 *     Pointwise mutual information. PMI = log2( P(a,b) / (P(a)P(b)) ). Positive
 *     means the two occur together more often than if they were independent.
 *
 *  2. Which districts are reported far more than their share?
 *     A Poisson z-score against an even split. Counts are the sum of many rare
 *     independent events, which is what Poisson describes, and its variance
 *     equals its mean, so the deviation is (obs - exp) / sqrt(exp).
 *
 *  3. Which kinds of wrongdoing travel together?
 *     PMI again, over category pairs inside the same report.
 *
 * THE GUARD THAT MATTERS: PMI is largest when both terms are rare, so on thin
 * data the "strongest" pattern is always a coincidence that happened twice.
 * Every finding carries a minimum support, and anything below it is not reported
 * at all rather than reported weakly. An accountability project that announces a
 * pattern from two rows has published a rumour with a decimal point.
 */

export const MIN_SUPPORT = 3      // occurrences before a pair is considered
export const MIN_CORPUS = 25      // reports before any pattern is published

export type PatternRow = {
  officeId: string
  districtId: string
  divisionId: string
  categories: string[]
}

export type Pattern = {
  kind: 'office_category' | 'district_rate' | 'category_pair'
  a: string
  b?: string
  count: number
  /** PMI in bits, or the z-score for district_rate. */
  score: number
  /** Plain-language basis, rendered next to the finding. */
  detail: { observed: number; expected: number }
}

const log2 = (x: number) => Math.log(x) / Math.LN2

function tally<T>(items: T[]): Map<T, number> {
  const m = new Map<T, number>()
  for (const i of items) m.set(i, (m.get(i) ?? 0) + 1)
  return m
}

/** PMI with a support floor. Returns null when the pair is too rare to trust. */
function pmi(joint: number, a: number, b: number, n: number): number | null {
  if (joint < MIN_SUPPORT || a === 0 || b === 0 || n === 0) return null
  const p = joint / n
  const expected = (a / n) * (b / n)
  if (expected <= 0) return null
  return log2(p / expected)
}

export function detectPatterns(rows: PatternRow[], limit = 8): Pattern[] {
  const n = rows.length
  if (n < MIN_CORPUS) return []

  const out: Pattern[] = []

  // ---- 1. office against category ----
  const offices = tally(rows.map(r => r.officeId))
  const cats = tally(rows.flatMap(r => [...new Set(r.categories)]))
  const pairs = tally(rows.flatMap(r =>
    [...new Set(r.categories)].map(c => `${r.officeId} ${c}`)))

  for (const [key, joint] of pairs) {
    const [office, cat] = key.split(' ')
    const score = pmi(joint, offices.get(office) ?? 0, cats.get(cat) ?? 0, n)
    if (score === null || score <= 0) continue
    out.push({
      kind: 'office_category', a: office, b: cat, count: joint, score,
      detail: {
        observed: joint,
        expected: ((offices.get(office) ?? 0) * (cats.get(cat) ?? 0)) / n,
      },
    })
  }

  // ---- 2. district rate ----
  const districts = tally(rows.map(r => r.districtId))
  // Expected against an even split across the districts that actually appear.
  // Per-capita would be the right denominator, but district populations are not
  // in the registry yet, so this is explicitly a share-of-reports measure and the
  // UI says so rather than implying it is a corruption rate.
  const expected = n / Math.max(1, districts.size)
  for (const [district, observed] of districts) {
    if (observed < MIN_SUPPORT) continue
    const z = (observed - expected) / Math.sqrt(expected)
    if (z < 2) continue                       // about 95 percent, two-sided
    out.push({
      kind: 'district_rate', a: district, count: observed, score: z,
      detail: { observed, expected },
    })
  }

  // ---- 3. category against category ----
  const catPairs = new Map<string, number>()
  for (const r of rows) {
    const uniq = [...new Set(r.categories)].sort()
    for (let i = 0; i < uniq.length; i++) {
      for (let j = i + 1; j < uniq.length; j++) {
        const k = `${uniq[i]} ${uniq[j]}`
        catPairs.set(k, (catPairs.get(k) ?? 0) + 1)
      }
    }
  }
  for (const [key, joint] of catPairs) {
    const [x, y] = key.split(' ')
    const score = pmi(joint, cats.get(x) ?? 0, cats.get(y) ?? 0, n)
    if (score === null || score <= 0) continue
    out.push({
      kind: 'category_pair', a: x, b: y, count: joint, score,
      detail: { observed: joint, expected: ((cats.get(x) ?? 0) * (cats.get(y) ?? 0)) / n },
    })
  }

  // Rank by strength, weighted by how much evidence sits behind it: a PMI of 3
  // across 40 reports is a finding, the same PMI across 3 is an anecdote.
  return out
    .sort((p, q) => q.score * Math.log(1 + q.count) - p.score * Math.log(1 + p.count))
    .slice(0, limit)
}
