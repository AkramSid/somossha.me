/**
 * Proposes office aliases, and only keeps the ones that measurably work.
 *
 * The first version of this tooling asked a model to "audit the registry" and
 * hand back whatever it thought was wrong. That produces confident sentences
 * nobody can check, which is the failure mode this whole project is built to
 * avoid: an unfalsifiable claim is worse than a missing one.
 *
 * So the model's job here is one narrow thing, and its output is not trusted:
 *
 *   goal      a query in scripts/search-eval.mjs that does not find its office
 *   model     propose alias strings for that office. That is all it does.
 *   verifier  insert the alias, re-run the ENTIRE golden set, and keep it only
 *             if it fixes the target case and breaks none of the other 50.
 *
 * A proposal that does not move the number is discarded without argument, and
 * the run reports a before and after percentage rather than an opinion. The
 * model can be wrong as often as it likes; nothing it says reaches the registry
 * unless the benchmark improves.
 *
 * Public data only: office names. See scripts/ai.mjs.
 *
 * Run:  npm run fix:aliases            propose and verify
 *       npm run fix:aliases -- --dry   verifier self-test, no API call
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { OFFICES, COMMON_OFFICES, searchOffices, officeById } from '../lib/registry/offices.ts'
import { GOLDEN, evaluate } from './search-eval.mjs'
import { ask, pace, MODELS, apiKey, exhausted } from './ai.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const OUT = resolve(ROOT, 'out/ai')
const TOP_N = 3

// ---------------------------------------------------------------------------
// A mirror of rank() from lib/registry/offices.ts, so a candidate alias can be
// scored without writing to the registry first.
//
// A mirror can drift from what it mirrors, and a drifted verifier certifies
// changes against code that is not running. So it is checked against the real
// searchOffices() on every run, before it is allowed to judge anything.
// ---------------------------------------------------------------------------

// Copied from lib/registry/offices.ts, punctuation class included: without the
// same substitution "anti corruption" stops reaching the ACC and the mirror
// silently judges against different rules. checkMirror() is what caught that.
const norm = v =>
  v.toLowerCase()
    .replace(/[-/(),.'’৤৥]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

function makeSearch(extra = new Map()) {
  const hay = o => [o.bn, o.en, ...(o.alias ?? []), ...(extra.get(o.id) ?? [])].map(norm)

  const rank = (o, q) => {
    let best = Infinity
    for (const h of hay(o)) {
      if (h === q) best = Math.min(best, 0)
      else if (h.startsWith(q)) best = Math.min(best, 1)
      else if (h.includes(' ' + q)) best = Math.min(best, 2)
      else if (h.includes(q)) best = Math.min(best, 3)
    }
    if (best === Infinity) return Infinity
    const common = COMMON_OFFICES.includes(o.id)
    const tier = Math.max(0, best - (common ? 1 : 0))
    return tier * 10 + (common ? 0 : o.kind === 'counter' ? 1 : 2)
  }

  return (query, limit = 40) => {
    const q = norm(query)
    if (!q) return []
    return OFFICES.map(o => ({ o, r: rank(o, q) }))
      .filter(x => x.r !== Infinity)
      .sort((a, b) => a.r - b.r)
      .slice(0, limit)
      .map(x => x.o)
  }
}

/** The mirror must agree with production on every golden case, or it judges nothing. */
function checkMirror() {
  const mirror = makeSearch()
  const bad = []
  for (const [q, want] of GOLDEN) {
    const a = searchOffices(q, 10).findIndex(o => o.id === want)
    const b = mirror(q, 10).findIndex(o => o.id === want)
    if (a !== b) bad.push(`${q}: real=${a} mirror=${b}`)
  }
  if (bad.length) {
    console.error('The verifier mirror disagrees with searchOffices():')
    for (const b of bad) console.error(`  ${b}`)
    console.error('\nlib/registry/offices.ts changed. Update makeSearch() before trusting this.')
    process.exit(1)
  }
}

/** Does adding `alias` to `officeId` fix `target` without breaking anything? */
function verify(officeId, alias, target) {
  const search = makeSearch(new Map([[officeId, [alias]]]))
  const after = evaluate(search)
  const targetRow = after.rows.find(r => r.q === target.q && r.want === target.want)
  const broke = after.rows.filter((r, i) => !r.pass && baseline.rows[i].pass)
  return { fixes: Boolean(targetRow?.pass), broke: broke.map(b => b.q), rate: after.rate }
}

const SCHEMA = {
  type: 'OBJECT',
  properties: {
    aliases: {
      type: 'ARRAY',
      description: 'search terms to add, most likely first',
      items: { type: 'STRING' },
    },
  },
  required: ['aliases'],
}

const dry = process.argv.includes('--dry')

checkMirror()
const baseline = evaluate()
console.log(`Baseline: ${baseline.passed}/${baseline.total} = ${(baseline.rate * 100).toFixed(1)}%`)

const failing = baseline.rows.filter(r => !r.pass)
console.log(`${failing.length} failing quer${failing.length === 1 ? 'y' : 'ies'} to work on.\n`)

// The verifier is testable without the model. --dry proves it accepts a term that
// works and rejects one that does not, which is the only part that must be right.
if (dry) {
  console.log('--dry: verifier self-test, no API call.\n')
  for (const f of failing.slice(0, 3)) {
    const good = verify(f.want, f.q, f)
    const junk = verify(f.want, 'zzzznotaword', f)
    console.log(`  ${f.q.padEnd(20)} -> ${f.want}`)
    console.log(`    adding the query itself : fixes=${good.fixes} broke=${good.broke.length}`)
    console.log(`    adding nonsense         : fixes=${junk.fixes} broke=${junk.broke.length}`)
    if (!good.fixes || junk.fixes) {
      console.error('\nVerifier is not sound. It must accept the first and reject the second.')
      process.exit(1)
    }
  }
  console.log('\nVerifier sound: accepts what works, rejects what does not.')
  process.exit(0)
}

apiKey()
mkdirSync(OUT, { recursive: true })

const accepted = []
const rejected = []
const served = new Set()
let failedCalls = 0

for (const f of failing) {
  const office = officeById(f.want)
  console.log(`  "${f.q}" should find ${f.want} (${office.en})`)

  let out
  try {
    const res = await ask({
      task: MODELS.audit,
      schema: SCHEMA,
      prompt:
        `A Bangladeshi citizen typed "${f.q}" into an office search box and did not find the ` +
        `office they meant.\n\n` +
        `The office is:\n` +
        `  Bangla:  ${office.bn}\n` +
        `  English: ${office.en}\n` +
        `  current search terms: ${[office.bn, office.en, ...(office.alias ?? [])].join(', ')}\n\n` +
        `Propose up to 6 additional search terms so this office is found. Include, where they ` +
        `genuinely apply: the romanised Bangla spellings people type on a Latin keyboard, the ` +
        `colloquial or old name still in daily use, the service people come for rather than the ` +
        `office name, and common acronyms in both scripts.\n\n` +
        `Only terms a real person in Bangladesh would type. No descriptions, no translations of ` +
        `the formal name, no invented words. Each term on its own.`,
    })
    out = res.data
    served.add(res.model)
  } catch (e) {
    failedCalls++
    console.log(`    FAILED: ${e.message.slice(0, 90)}`)
    if (exhausted(MODELS.audit)) {
      console.log('\n  Stopping: no model has capacity. Rerun when it returns.')
      break
    }
    continue
  }

  for (const alias of (out.aliases ?? []).slice(0, 6)) {
    const term = String(alias).trim()
    if (!term) continue
    const v = verify(f.want, term, f)
    if (v.fixes && !v.broke.length) {
      accepted.push({ office: f.want, alias: term, query: f.q, rate: v.rate })
      console.log(`    ACCEPT  ${term}   (${(v.rate * 100).toFixed(1)}%)`)
    } else {
      const why = !v.fixes ? 'does not fix the query' : `breaks ${v.broke.join(', ')}`
      rejected.push({ office: f.want, alias: term, why })
      console.log(`    reject  ${term}   ${why}`)
    }
  }
  await pace()
}

// Everything accepted, applied together. Individually safe does not mean jointly
// safe, so the combined set is measured once more before it is written down.
const combined = new Map()
for (const a of accepted) combined.set(a.office, [...(combined.get(a.office) ?? []), a.alias])
const after = evaluate(makeSearch(combined))

const path = resolve(OUT, 'alias-fix.json')
writeFileSync(path, JSON.stringify({
  models: [...served],
  before: baseline.rate,
  after: after.rate,
  failedCalls,
  accepted,
  rejected,
  patch: [...combined].map(([id, aliases]) => ({ id, add: aliases })),
}, null, 2))

console.log(`\n${accepted.length} accepted, ${rejected.length} rejected.`)
console.log(`Answered by: ${[...served].join(', ') || 'nothing'}`)
console.log(`${(baseline.rate * 100).toFixed(1)}%  ->  ${(after.rate * 100).toFixed(1)}%  (all accepted aliases together)`)

if (combined.size) {
  console.log('\nPatch for lib/registry/offices.ts:')
  for (const [id, aliases] of combined) {
    console.log(`  ${id}: alias += ${aliases.map(a => `'${a}'`).join(', ')}`)
  }
}
console.log(`\nFull report: ${path}`)
console.log('Nothing was changed. Apply the patch by hand.')

if (failedCalls) {
  console.error(`\n${failedCalls} model call(s) failed. Some failing queries were never worked on.`)
  process.exit(1)
}
