/**
 * Per-office transparency index, 0–100.
 *
 * Method borrowed from Stanford CRFM's Foundation Model Transparency Index: many
 * small, individually checkable indicators, grouped into domains, aggregated by a
 * published formula, and, the part that actually matters, reported WITH the
 * per-indicator breakdown rather than as a bare number. An index nobody can audit
 * is just an opinion with a decimal point, which would be a strange thing for a
 * transparency project to publish.
 *
 * THE FAILURE MODE THIS GUARDS AGAINST: an office nobody has reported scores
 * zero on every "bad" indicator and therefore looks perfect. That is exactly
 * backwards, and it is the bug every naive version of this index ships with. An
 * office below MIN_REPORTS is returned as `sufficient: false` and must be
 * rendered as "অপর্যাপ্ত তথ্য", never as a score, never sorted into a league
 * table, never coloured green.
 */

export const MIN_REPORTS = 5

export type OfficeStats = {
  officeId: string
  reports: number
  /** right of reply */
  repliesRequested: number
  repliesReceived: number
  medianReplyDays: number | null
  /** outcomes */
  resolved: number
  /** conduct signals drawn from the reports themselves */
  withReceipt: number
  overcharged: number
  /** audited disclosure flags, 0 or 1, set by a reviewer, not by reporters */
  publishesFeeList: 0 | 1 | null
  publishesCharter: 0 | 1 | null
  publishesTenders: 0 | 1 | null
  /** RTI */
  rtiRequests: number
  rtiAnswered: number
}

export type Indicator = { id: string; bn: string; score: number | null; note?: string }
export type Domain = { id: string; bn: string; weight: number; score: number | null; indicators: Indicator[] }
export type IndexResult = {
  officeId: string
  sufficient: boolean
  score: number | null
  domains: Domain[]
  basis: string
}

/** Safe ratio: null when there is no denominator, so "unmeasured" never becomes 0. */
const ratio = (num: number, den: number): number | null => (den > 0 ? num / den : null)

/** Average of the indicators that actually have a value. */
function domainScore(indicators: Indicator[]): number | null {
  const vals = indicators.map(i => i.score).filter((v): v is number => v !== null)
  if (!vals.length) return null
  return vals.reduce((a, b) => a + b, 0) / vals.length
}

export function transparencyIndex(s: OfficeStats): IndexResult {
  const domains: Domain[] = [
    {
      id: 'accountability', bn: 'জবাবদিহি', weight: 0.30, score: null,
      indicators: [
        { id: 'reply_rate', bn: 'জবাবের হার',
          score: ratio(s.repliesReceived, s.repliesRequested),
          note: `${s.repliesReceived}/${s.repliesRequested}` },
        { id: 'reply_speed', bn: 'জবাবের গতি',
          // 14 days → 1.0, 60+ days → 0. Linear between.
          score: s.medianReplyDays === null ? null
               : Math.max(0, Math.min(1, (60 - s.medianReplyDays) / 46)),
          note: s.medianReplyDays === null ? 'জবাব আসেনি' : `${s.medianReplyDays} দিন` },
      ],
    },
    {
      id: 'resolution', bn: 'নিষ্পত্তি', weight: 0.25, score: null,
      indicators: [
        { id: 'resolved_rate', bn: 'সমাধানের হার',
          score: ratio(s.resolved, s.reports), note: `${s.resolved}/${s.reports}` },
      ],
    },
    {
      id: 'money', bn: 'আর্থিক স্বচ্ছতা', weight: 0.25, score: null,
      indicators: [
        { id: 'receipt_rate', bn: 'রসিদ দেওয়ার হার',
          score: ratio(s.withReceipt, s.reports), note: `${s.withReceipt}/${s.reports}` },
        { id: 'fee_adherence', bn: 'নির্ধারিত ফি মানার হার',
          score: s.reports > 0 ? 1 - s.overcharged / s.reports : null,
          note: `${s.overcharged} টি অভিযোগে অতিরিক্ত আদায়` },
      ],
    },
    {
      id: 'disclosure', bn: 'তথ্য প্রকাশ', weight: 0.20, score: null,
      indicators: [
        { id: 'fee_list', bn: 'ফি তালিকা প্রকাশ্য', score: s.publishesFeeList },
        { id: 'charter',  bn: 'সিটিজেন চার্টার প্রকাশ্য', score: s.publishesCharter },
        { id: 'tenders',  bn: 'দরপত্র ফল প্রকাশ্য', score: s.publishesTenders },
        { id: 'rti',      bn: 'তথ্য অধিকারে জবাব',
          score: ratio(s.rtiAnswered, s.rtiRequests),
          note: `${s.rtiAnswered}/${s.rtiRequests}` },
      ],
    },
  ]

  for (const d of domains) d.score = domainScore(d.indicators)

  if (s.reports < MIN_REPORTS) {
    return {
      officeId: s.officeId, sufficient: false, score: null, domains,
      basis: `স্কোর দিতে অন্তত ${MIN_REPORTS} টি যাচাই করা রিপোর্ট প্রয়োজন, এখানে ${s.reports} টি।`,
    }
  }

  // Re-weight across the domains that have data, so a missing domain neither
  // helps nor hurts. Dropping it to zero would punish an office for our own
  // missing audit, which is the second-most-common bug in indices like this.
  const scored = domains.filter(d => d.score !== null)
  const totalWeight = scored.reduce((a, d) => a + d.weight, 0)
  const score = totalWeight > 0
    ? Math.round((scored.reduce((a, d) => a + d.weight * (d.score as number), 0) / totalWeight) * 100)
    : null

  return {
    officeId: s.officeId, sufficient: true, score, domains,
    basis: `${s.reports} টি যাচাই করা রিপোর্ট, ${scored.length}/${domains.length} টি ক্ষেত্রে তথ্য পাওয়া গেছে।`,
  }
}

/** Band for colouring and labelling. Never call this when `sufficient` is false. */
export function band(score: number): { bn: string; en: string; tone: 'good' | 'mid' | 'bad' } {
  if (score >= 70) return { bn: 'তুলনামূলক স্বচ্ছ', en: 'Relatively open', tone: 'good' }
  if (score >= 40) return { bn: 'মিশ্র', en: 'Mixed', tone: 'mid' }
  return { bn: 'উদ্বেগজনক', en: 'Concerning', tone: 'bad' }
}
