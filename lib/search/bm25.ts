import { editDistance, maxEditsFor, tokenise, trigramSimilarity } from './text'

/**
 * BM25 over an in-memory inverted index.
 *
 * Chosen over a vector store or a hosted search service for three reasons that
 * all matter here: it is deterministic (the same query ranks the same way today
 * and in a year, which a ledger can be challenged on), it needs no network call
 * on the request path, and the whole ranking can be explained to a journalist in
 * two sentences. Okapi BM25 with the standard k1=1.2, b=0.75.
 */

const K1 = 1.2
const B = 0.75
/** Ceiling on fuzzy/prefix candidates per query term. */
const MAX_EXPANSIONS = 12

export type Doc = {
  id: string
  /** Field name → text. Weights below decide how much each field counts. */
  fields: Record<string, string>
}

export type FieldWeights = Record<string, number>

type Posting = { docIdx: number; tf: number }

export class SearchIndex {
  private docIds: string[] = []
  private lengths: number[] = []
  private avgLen = 0
  private postings = new Map<string, Posting[]>()
  /** term → doc frequency */
  private df = new Map<string, number>()
  private vocab: string[] = []
  // A plain field, not a constructor parameter property: parameter properties
  // cannot be type-stripped, which breaks `node --experimental-strip-types` and
  // every test runner that relies on it.
  private weights: FieldWeights

  constructor(docs: readonly Doc[], weights: FieldWeights = {}) {
    this.weights = weights
    docs.forEach((doc, i) => {
      this.docIds.push(doc.id)
      const counts = new Map<string, number>()
      let len = 0
      for (const [field, text] of Object.entries(doc.fields)) {
        // Field weighting by term repetition: a term in a field weighted 3
        // contributes three occurrences. Keeps a single scoring path instead of
        // per-field scores that then have to be combined by another guess.
        const w = Math.max(1, Math.round(this.weights[field] ?? 1))
        for (const t of tokenise(text ?? '')) {
          counts.set(t, (counts.get(t) ?? 0) + w)
          len += w
        }
      }
      this.lengths.push(len)
      for (const [term, tf] of counts) {
        let p = this.postings.get(term)
        if (!p) { p = []; this.postings.set(term, p) }
        p.push({ docIdx: i, tf })
        this.df.set(term, (this.df.get(term) ?? 0) + 1)
      }
    })
    const total = this.lengths.reduce((a, b) => a + b, 0)
    this.avgLen = this.lengths.length ? total / this.lengths.length : 0
    this.vocab = [...this.postings.keys()]
  }

  get size(): number { return this.docIds.length }

  /** Robertson/Sparck-Jones IDF with the +0.5 smoothing, floored at zero so a
   *  term present in more than half the corpus cannot score negatively. */
  private idf(term: string): number {
    const n = this.df.get(term) ?? 0
    if (n === 0) return 0
    const N = this.docIds.length
    return Math.max(0, Math.log(1 + (N - n + 0.5) / (n + 0.5)))
  }

  /**
   * Map a query term onto vocabulary terms, with a confidence factor each.
   *
   * Four passes, most-trusted first. An exact hit short-circuits; otherwise the
   * term is treated as either incomplete or mistyped, which are different
   * problems and need different tools:
   *
   *   prefix , the user is still typing. "সিরাজ" must reach সিরাজগঞ্জ, and no
   *             amount of fuzzy scoring does that: a prefix of a long word is
   *             genuinely distant from it.
   *   edits  , one keystroke wrong. Reliable on short Bangla words where a
   *             single vowel sign wrecks the trigram profile.
   *   trigram, transpositions and longer words, where edit distance gets
   *             expensive and Jaccard is the cheaper signal.
   *
   * Multiple candidates are returned, not just the best, so a prefix query
   * retrieves every office that shares it. Capped at MAX_EXPANSIONS so one
   * two-letter token cannot pull in the whole vocabulary.
   */
  private expand(term: string): { term: string; factor: number }[] {
    if (this.postings.has(term)) return [{ term, factor: 1 }]
    if (term.length < 2) return []

    const out: { term: string; factor: number }[] = []
    const maxEdits = maxEditsFor(term.length)

    for (const v of this.vocab) {
      if (term.length >= 3 && v.startsWith(term)) {
        // Discount by how much of the candidate the user actually typed, so
        // "সিরাজ" prefers সিরাজগঞ্জ over a far longer word starting the same way.
        out.push({ term: v, factor: 0.9 * (term.length / v.length) ** 0.35 })
        continue
      }
      if (Math.abs(v.length - term.length) > 3) continue
      if (maxEdits > 0) {
        const d = editDistance(term, v, maxEdits)
        if (d <= maxEdits) { out.push({ term: v, factor: 0.85 * (1 - d / (term.length + 1)) }); continue }
      }
      if (term.length >= 4) {
        const s = trigramSimilarity(term, v)
        if (s >= 0.45) out.push({ term: v, factor: 0.7 * s })
      }
    }

    return out.sort((a, b) => b.factor - a.factor).slice(0, MAX_EXPANSIONS)
  }

  search(query: string, limit = 20): { id: string; score: number }[] {
    const terms = tokenise(query)
    if (!terms.length) return []
    const scores = new Map<number, number>()

    for (const raw of terms) {
      for (const { term, factor } of this.expand(raw)) {
        const idf = this.idf(term)
        if (idf === 0) continue
        for (const { docIdx, tf } of this.postings.get(term) ?? []) {
          const norm = this.avgLen > 0 ? this.lengths[docIdx] / this.avgLen : 1
          const score = idf * ((tf * (K1 + 1)) / (tf + K1 * (1 - B + B * norm)))
          scores.set(docIdx, (scores.get(docIdx) ?? 0) + score * factor)
        }
      }
    }

    return [...scores.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([idx, score]) => ({ id: this.docIds[idx], score }))
  }
}
