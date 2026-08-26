/**
 * Text normalisation for a bilingual corpus (Bangla + English + digits).
 *
 * Every quirk handled here is one that silently splits a term into two index
 * entries, which shows up as "search finds nothing" long after anyone remembers
 * why. Written once, used by both the indexer and the query parser, they must
 * never diverge, or a document is filed under a key no query can produce.
 */

const BN_DIGIT = /[০-৯]/g            // ০–৯
const ZERO_WIDTH = /[​-‍﻿]/g    // ZWSP, ZWNJ, ZWJ, BOM

/**
 * ZWJ/ZWNJ are the big one: Bangla keyboards insert them inconsistently around
 * conjuncts, so "সমস্যা" typed on two phones can be two different byte strings
 * that look identical. NFC first (composes ড়/ঢ়/য় from their nukta pairs), then
 * strip the invisibles.
 */
export function normalise(s: string): string {
  return s
    .normalize('NFC')
    .replace(ZERO_WIDTH, '')
    .replace(BN_DIGIT, d => String(d.charCodeAt(0) - 0x09e6))
    .toLowerCase()
    .trim()
}

// Letters (any script), marks (Bangla vowel signs and hasanta are Mn/Mc), digits.
// Marks must be kept: dropping the hasanta turns স্যা into স য া, three tokens
// that mean nothing.
const TOKEN = /[\p{L}\p{M}\p{N}]+/gu

export function tokenise(s: string): string[] {
  return normalise(s).match(TOKEN) ?? []
}

/** Character trigrams, padded, for fuzzy matching. "ঢাকা" → ["  ঢ", " ঢা", "ঢাক", …] */
export function trigrams(s: string): string[] {
  const t = `  ${normalise(s)} `
  const out: string[] = []
  for (let i = 0; i < t.length - 2; i++) out.push(t.slice(i, i + 3))
  return out
}

/**
 * Jaccard similarity over trigram sets, 0–1.
 * Catches transposition and a missing letter, which is what typing a district
 * name on a phone keyboard actually produces.
 */
export function trigramSimilarity(a: string, b: string): number {
  const A = new Set(trigrams(a))
  const B = new Set(trigrams(b))
  if (A.size === 0 || B.size === 0) return 0
  let shared = 0
  for (const g of A) if (B.has(g)) shared++
  return shared / (A.size + B.size - shared)
}

/**
 * Damerau-Levenshtein distance, bounded. Returns `max + 1` as soon as it is
 * certain the distance exceeds `max`, so the common "not close at all" case
 * costs almost nothing.
 *
 * Needed alongside trigrams because Bangla words are short and their vowel signs
 * are separate code points: ভুমি vs ভূমি is one substitution, but it destroys
 * three of five trigrams and scores 0.25 on Jaccard. Edit distance sees it for
 * what it is, one keystroke.
 */
export function editDistance(a: string, b: string, max = 3): number {
  a = normalise(a); b = normalise(b)
  if (a === b) return 0
  if (Math.abs(a.length - b.length) > max) return max + 1

  const A = [...a], B = [...b]           // code points, not UTF-16 units
  let prev2: number[] = []
  let prev = Array.from({ length: B.length + 1 }, (_, j) => j)
  let cur: number[] = []

  for (let i = 1; i <= A.length; i++) {
    cur = new Array(B.length + 1)
    cur[0] = i
    let rowMin = cur[0]
    for (let j = 1; j <= B.length; j++) {
      const cost = A[i - 1] === B[j - 1] ? 0 : 1
      let v = Math.min(cur[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost)
      // transposition
      if (i > 1 && j > 1 && A[i - 1] === B[j - 2] && A[i - 2] === B[j - 1])
        v = Math.min(v, prev2[j - 2] + 1)
      cur[j] = v
      if (v < rowMin) rowMin = v
    }
    if (rowMin > max) return max + 1
    prev2 = prev; prev = cur
  }
  return prev[B.length]
}

/** Edits tolerated for a term of this length. One for short words, never more
 *  than two, beyond that "ভূমি" starts matching unrelated words. */
export const maxEditsFor = (len: number): number => (len <= 3 ? 0 : len <= 6 ? 1 : 2)
