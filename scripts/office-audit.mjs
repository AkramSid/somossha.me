/**
 * Audits the office registry's Bangla and English names against each other.
 *
 * The registry is 196 offices typed by hand in two scripts. Nothing checks that
 * `bn` and `en` name the same institution, that a transliteration is the one
 * people actually use, or that the acronym a citizen would type is in `alias`.
 * Office search is the first thing a reporter touches on /report, and a missing
 * alias means the office simply cannot be found: the complaint gets filed against
 * the wrong desk, or not at all.
 *
 * This reports. It never edits the registry. Every finding is a claim about
 * Bangladeshi government naming that a human has to agree with before it becomes
 * a code change, and a model is exactly the wrong thing to trust unsupervised on
 * that. Output goes to out/ai/office-audit.json, which .gitignore already covers.
 *
 * Public data only: office names, nothing a citizen wrote. See scripts/ai.mjs.
 *
 * Run:  npm run audit:offices
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { OFFICES } from '../lib/registry/offices.ts'
import { ask, pace, MODELS, apiKey, exhausted } from './ai.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const OUT = resolve(ROOT, 'out/ai')
const BATCH = 40

const SCHEMA = {
  type: 'OBJECT',
  properties: {
    issues: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          id: { type: 'STRING', description: 'the office id exactly as given' },
          kind: {
            type: 'STRING',
            enum: ['transliteration', 'bn_en_mismatch', 'missing_alias', 'ambiguous', 'outdated_name'],
          },
          detail: { type: 'STRING', description: 'what is wrong, one sentence' },
          suggestion: { type: 'STRING', description: 'the concrete replacement or alias to add' },
          confidence: { type: 'STRING', enum: ['high', 'medium', 'low'] },
        },
        required: ['id', 'kind', 'detail', 'suggestion', 'confidence'],
      },
    },
  },
  required: ['issues'],
}

const PROMPT = `You are auditing the office registry of a Bangladeshi civic accountability site.
Each entry names a real government office in Bangla (bn) and English (en), with optional
search aliases.

Report ONLY genuine problems. An entry that is correct must not appear in your output.
An empty issues array is a valid and common answer.

Look for:
- transliteration: the English is a transliteration a Bangladeshi would not recognise,
  or uses a spelling the office itself does not use.
- bn_en_mismatch: the Bangla and the English name two different institutions, or one
  is a department and the other its parent ministry.
- missing_alias: a citizen typing the common acronym or short name would not find this
  office. Bangla acronyms count: দুদক for the ACC, ইসি for the Election Commission.
  Only report this if the term is genuinely absent from bn, en and alias.
- outdated_name: the office was renamed or merged and this is the old name.
- ambiguous: the name cannot distinguish this office from another in the same list.

Be conservative. Bangladeshi government English is often non-standard and that is
correct as-is when the office itself uses it. Mark confidence low when unsure.

Entries:
`

async function main() {
  apiKey() // fail now, not four batches in
  mkdirSync(OUT, { recursive: true })
  const offices = OFFICES.map(o => ({
    id: o.id, bn: o.bn, en: o.en, kind: o.kind, branch: o.branch, alias: o.alias ?? [],
  }))

  console.log(`Auditing ${offices.length} offices, ${BATCH} per request.`)
  console.log(`Model: ${MODELS.audit.first}, falling back to ${MODELS.audit.then}.\n`)

  const issues = []
  const served = new Set()
  let failed = 0

  for (let i = 0; i < offices.length; i += BATCH) {
    const batch = offices.slice(i, i + BATCH)
    const n = Math.floor(i / BATCH) + 1
    const total = Math.ceil(offices.length / BATCH)
    console.log(`  batch ${n}/${total} (${batch.length} offices)`)

    try {
      const { data, model } = await ask({
        task: MODELS.audit,
        prompt: PROMPT + JSON.stringify(batch, null, 1),
        schema: SCHEMA,
      })
      served.add(model)
      const found = data.issues ?? []
      // The model can only report on ids it was given. Anything else is invented.
      const ids = new Set(batch.map(o => o.id))
      const kept = found.filter(f => ids.has(f.id)).map(f => ({ ...f, model }))
      const dropped = found.length - kept.length
      console.log(`    ${kept.length} issue(s) from ${model}${dropped ? `, dropped ${dropped} unknown id(s)` : ''}`)
      issues.push(...kept)
    } catch (e) {
      failed++
      console.log(`    FAILED: ${e.message}`)
    }

    // Once every model is struck off, the remaining batches cannot be audited.
    // Grinding through them turns one capacity outage into five identical error
    // lines and a report that took ten minutes to say nothing.
    if (exhausted(MODELS.audit)) {
      const left = Math.ceil((offices.length - i - BATCH) / BATCH)
      if (left > 0) {
        console.log(`\n  Stopping: no model has capacity. ${left} batch(es) not attempted.`)
        failed += left
      }
      break
    }

    if (i + BATCH < offices.length) await pace()
  }

  const byId = new Map(offices.map(o => [o.id, o]))
  const report = issues
    .sort((a, b) => ({ high: 0, medium: 1, low: 2 })[a.confidence] - ({ high: 0, medium: 1, low: 2 })[b.confidence])
    .map(is => ({ ...is, current: byId.get(is.id) }))

  const path = resolve(OUT, 'office-audit.json')
  writeFileSync(path, JSON.stringify({
    models: [...served],
    offices: offices.length,
    batchesFailed: failed,
    issues: report,
  }, null, 2))

  console.log(`\n${report.length} issue(s) across ${offices.length} offices.`)
  console.log(`Answered by: ${[...served].join(', ') || 'nothing'}`)

  for (const level of ['high', 'medium', 'low']) {
    const at = report.filter(r => r.confidence === level)
    if (!at.length) continue
    console.log(`\n${level.toUpperCase()} (${at.length})`)
    for (const r of at.slice(0, 12)) {
      console.log(`  ${r.id.padEnd(24)} ${r.kind}`)
      console.log(`    ${r.detail}`)
      console.log(`    -> ${r.suggestion}`)
    }
    if (at.length > 12) console.log(`  ... ${at.length - 12} more in the report`)
  }

  console.log(`\nFull report: ${path}`)
  console.log('Nothing was changed. Read it, then edit lib/registry/offices.ts by hand.')

  // A run that lost batches has not audited the registry, and must never be able
  // to read as "clean". Zero issues from four failed batches is the same output
  // as zero issues from four clean ones, and only the exit code separates them.
  if (failed) {
    console.error(`\n${failed} batch(es) FAILED. This is not a complete audit.`)
    console.error('Offices in those batches were never looked at. Rerun before trusting it.')
    process.exit(1)
  }
}

await main()
