import { COUNTING_STATES, daysLost, takaLost, type PostState, type ReportInput } from './report'

export type StoredReport = ReportInput & { id: string; state: PostState }

export type Totals = { taka: number; days: number; reports: number; refused: number }

/**
 * The homepage number. Only reviewed reports count — see COUNTING_STATES.
 * Both currencies are summed in one pass so they can never drift apart,
 * which is the failure mode if দিন is bolted on later.
 */
export function totals(reports: StoredReport[]): Totals {
  const counted = reports.filter(r => COUNTING_STATES.includes(r.state))
  return {
    reports: counted.length,
    taka:    counted.reduce((s, r) => s + takaLost(r), 0),
    days:    counted.reduce((s, r) => s + daysLost(r), 0),
    refused: counted.filter(r => r.outcome === 'refused').length,
  }
}
