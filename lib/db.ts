import { createClient } from '@supabase/supabase-js'
import type { Totals } from './counter'

const url  = process.env.NEXT_PUBLIC_SUPABASE_URL
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

/** Anonymous client. RLS lets it insert unreviewed rows and read reviewed ones — nothing else. */
export const db = url && anon ? createClient(url, anon, { auth: { persistSession: false } }) : null

const ZERO: Totals = { taka: 0, days: 0, reports: 0, refused: 0 }

/**
 * Reads the counter from the database view, which applies the review-state rule
 * in SQL. Fails closed: a database error yields zeros, never a stale or invented
 * figure. A ledger that shows a number it cannot substantiate is worth nothing.
 */
export async function fetchTotals(): Promise<{ totals: Totals; ok: boolean }> {
  if (!db) return { totals: ZERO, ok: false }
  const { data, error } = await db.from('public_totals').select('*').single()
  if (error || !data) return { totals: ZERO, ok: false }
  return {
    totals: {
      reports: Number(data.reports) || 0,
      taka:    Number(data.taka)    || 0,
      days:    Number(data.days)    || 0,
      refused: Number(data.refused) || 0,
    },
    ok: true,
  }
}
