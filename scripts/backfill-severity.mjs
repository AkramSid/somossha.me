/**
 * Backfill `severity_base` for reports written before it was ever computed.
 *
 * Every report inserted up to now carries severity_base = 0, because the
 * "review pipeline" that 0003 named as its writer was never built and 0010
 * established that there is nobody to run one. The ranked view multiplies that
 * zero by its decay, so every report ranks zero and every list that sorts by
 * rank is ordering by nothing. The submit path now writes it; this fixes the
 * rows that predate that.
 *
 * IT CALLS THE REAL FORMULA. `lib/model/severity.ts` and the registries are
 * imported directly rather than reimplemented here, for the same reason the
 * submit path does not use a SQL trigger: a second copy of the weights is a
 * second definition of "serious", and the copy nobody looks at is the one that
 * drifts. There is one.
 *
 * IDEMPOTENT AND SAFE TO RE-RUN. It recomputes from immutable fields, so a
 * second run writes the same numbers. `--check` computes and prints without
 * writing anything, which is how to see what it would do first.
 *
 *   npm run backfill:severity -- --check
 *   npm run backfill:severity
 *
 * Needs SUPABASE_SERVICE_ROLE_KEY: severity_base is exactly the column anon is
 * forbidden to set, which is why it needs a key that bypasses RLS and why this
 * is a script you run rather than anything the site can do to itself.
 */
import { createClient } from '@supabase/supabase-js'
import { readFileSync } from 'node:fs'
import { severity } from '../lib/model/severity.ts'
import { gravityOf } from '../lib/registry/categories.ts'
import { basisConfidence, daysLost, evidenceScore, takaLost } from '../lib/model/report.ts'

const check = process.argv.includes('--check')

// .env.local is not loaded for a bare node script the way it is for Next.
const env = Object.fromEntries(
  readFileSync(new URL('../.env.local', import.meta.url), 'utf8')
    .split('\n')
    .filter(l => l.trim() && !l.trim().startsWith('#'))
    .map(l => {
      const i = l.indexOf('=')
      return [l.slice(0, i).trim(), l.slice(i + 1).trim()]
    }),
)

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key) {
  console.error('Need NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (env or .env.local).')
  process.exit(1)
}

const db = createClient(url, key, { auth: { persistSession: false } })

const { data, error } = await db
  .from('reports')
  .select(
    'id,categories,official_fee,amount_paid,trips,days_lost,' +
    'public_amount,public_basis,people_affected,evidence_kinds,severity_base',
  )
  .order('created_at', { ascending: true })

if (error) {
  console.error('read failed:', error.message)
  process.exit(1)
}

let changed = 0
let same = 0

for (const r of data) {
  const weight = severity({
    gravity: gravityOf(r.categories ?? []),
    takaLost: takaLost({ officialFee: r.official_fee ?? undefined, amountPaid: r.amount_paid ?? undefined }),
    daysCounted: daysLost({ trips: r.trips ?? undefined, daysLost: r.days_lost ?? undefined }),
    publicAmount: r.public_amount ?? 0,
    basisConfidence: basisConfidence(r.public_basis ?? undefined),
    peopleAffected: r.people_affected ?? 0,
    evidenceScore: evidenceScore(r.evidence_kinds ?? []),
    confirms: 0, disputes: 0, ageDays: 0,
  })

  // Comparison at the precision the column actually stores, so a re-run does
  // not report every row as changed over a rounding tail.
  const before = Number(r.severity_base ?? 0)
  const move = Math.abs(weight - before) > 1e-6

  console.log(
    `  ${r.id}  ${before.toFixed(4).padStart(9)} -> ${weight.toFixed(4).padStart(9)}` +
    `  ${move ? '' : '(unchanged)'}`,
  )
  if (!move) { same += 1; continue }

  if (!check) {
    const { error: e } = await db.from('reports').update({ severity_base: weight }).eq('id', r.id)
    if (e) { console.error(`  ${r.id}: write failed: ${e.message}`); process.exit(1) }
  }
  changed += 1
}

console.log(
  `\n${data.length} reports, ${changed} ${check ? 'would change' : 'updated'}, ${same} already correct.`,
)
if (check) console.log('Dry run: nothing was written. Re-run without --check to apply.')
