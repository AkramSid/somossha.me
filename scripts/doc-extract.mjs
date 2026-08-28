/**
 * Turns a public government document into structured JSON for the registries.
 *
 * Two stages, and the split matters:
 *
 *   1. anydoc converts the file to Markdown. Pure Rust, runs locally, no model
 *      and no network. A ministry PDF, a charter in .docx, a budget .xlsx all
 *      become text and tables on this machine.
 *   2. Gemini 3.7 Flash on the FREE tier reads that Markdown and returns rows
 *      against a fixed schema.
 *
 * Stage 1 being local is most of the value: text plus tables costs a fraction of
 * what the same page costs as an image, and it is deterministic, so a rerun gives
 * the same input to the model every time.
 *
 * anydoc does not do OCR. A scanned PDF fails with NeedsOcr and this script stops
 * rather than reaching for the hosted OCR option, which would send the file to a
 * third party and cost money. Scans are a job for a model we host ourselves.
 *
 * This fills registries the README lists as not built: the metro thana lists the
 * EC's own source is unusable for, and the citizen charter days that are currently
 * reporter-stated because there is nothing machine-readable to join against.
 *
 * PUBLIC DOCUMENTS ONLY. Never a citizen's evidence upload. See scripts/ai.mjs.
 *
 * Run:
 *   npm run extract -- <file> --profile charter
 *   npm run extract -- <file> --profile upazila --out dhaka.json
 *   npm run extract -- <file> --dry            # convert only, no API call
 */
import { mkdirSync, writeFileSync, existsSync } from 'node:fs'
import { resolve, dirname, basename, extname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ask, MODELS, apiKey } from './ai.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const OUT = resolve(ROOT, 'out/ai')

const PROFILES = {
  /**
   * A সিটিজেন চার্টার board or page: what the office promises, in how many days,
   * for what fee. The promised days are the join the charter-gap feature needs.
   */
  charter: {
    what: 'a Bangladeshi government office citizen charter (সিটিজেন চার্টার)',
    instruction:
      'Extract every service row. promised_days is the office\'s own stated time limit ' +
      'converted to whole days: "৭ কার্যদিবস" is 7. Use null when the document does not ' +
      'state one, never a guess. fee_taka is the printed official fee in taka as a number, ' +
      'null if not stated. Keep the Bangla exactly as printed.',
    schema: {
      type: 'OBJECT',
      properties: {
        office_bn: { type: 'STRING' },
        office_en: { type: 'STRING' },
        services: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              service_bn: { type: 'STRING' },
              service_en: { type: 'STRING' },
              promised_days: { type: 'INTEGER', nullable: true },
              fee_taka: { type: 'NUMBER', nullable: true },
              source_line: { type: 'STRING', description: 'the row as it appears in the document' },
            },
            required: ['service_bn', 'service_en', 'promised_days', 'fee_taka', 'source_line'],
          },
        },
      },
      required: ['office_bn', 'office_en', 'services'],
    },
  },

  /**
   * District to upazila or metro thana lists. Feeds lib/registry/upazilas.ts,
   * which is missing every metro thana outside Dhaka.
   */
  upazila: {
    what: 'a Bangladeshi administrative list of districts with their upazilas or metropolitan thanas',
    instruction:
      'Extract every district and the units under it. Mark kind as "upazila" for a rural ' +
      'upazila and "thana" for a metropolitan police thana. Give both scripts. Do not invent ' +
      'an English spelling where the document gives none: transliterate plainly and set ' +
      'en_from_document to false so a human checks it.',
    schema: {
      type: 'OBJECT',
      properties: {
        districts: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              district_bn: { type: 'STRING' },
              district_en: { type: 'STRING' },
              units: {
                type: 'ARRAY',
                items: {
                  type: 'OBJECT',
                  properties: {
                    bn: { type: 'STRING' },
                    en: { type: 'STRING' },
                    kind: { type: 'STRING', enum: ['upazila', 'thana'] },
                    en_from_document: { type: 'BOOLEAN' },
                  },
                  required: ['bn', 'en', 'kind', 'en_from_document'],
                },
              },
            },
            required: ['district_bn', 'district_en', 'units'],
          },
        },
      },
      required: ['districts'],
    },
  },

  /**
   * A tender notice or work order. The জনগণের অর্থ ledger's figure, which is
   * always labelled an estimate, never added to citizen loss.
   */
  tender: {
    what: 'a Bangladeshi government tender notice, work order or project completion board',
    instruction:
      'Extract the project and its money. contract_value_taka is a number in taka, null if ' +
      'not stated. Do not convert lakh or crore wrongly: ১ কোটি is 10000000, ১ লাখ is 100000. ' +
      'Dates as YYYY-MM-DD, null if absent or partial. Never guess a contractor name.',
    schema: {
      type: 'OBJECT',
      properties: {
        project_title_bn: { type: 'STRING' },
        project_title_en: { type: 'STRING' },
        office_bn: { type: 'STRING', nullable: true },
        contract_value_taka: { type: 'NUMBER', nullable: true },
        contractor: { type: 'STRING', nullable: true },
        tender_id: { type: 'STRING', nullable: true },
        award_date: { type: 'STRING', nullable: true },
        completion_date: { type: 'STRING', nullable: true },
        source_lines: { type: 'ARRAY', items: { type: 'STRING' } },
      },
      required: ['project_title_bn', 'project_title_en', 'contract_value_taka', 'source_lines'],
    },
  },
}

function usage(msg) {
  if (msg) console.error(`${msg}\n`)
  console.error('Usage: node scripts/doc-extract.mjs <file> --profile <name> [--out file.json] [--dry]')
  console.error(`Profiles: ${Object.keys(PROFILES).join(', ')}`)
  process.exit(1)
}

const argv = process.argv.slice(2)
const file = argv.find(a => !a.startsWith('--'))
const flag = name => {
  const i = argv.indexOf(`--${name}`)
  return i === -1 ? undefined : argv[i + 1]
}
const dry = argv.includes('--dry')
const profileName = flag('profile')

if (!file) usage('No file given.')
if (!existsSync(file)) usage(`No such file: ${file}`)
if (!dry && !profileName) usage('No --profile given.')
if (profileName && !PROFILES[profileName]) usage(`Unknown profile: ${profileName}`)

// Fail on a missing key before spending time on conversion. --dry needs no key.
if (!dry) apiKey()

// anydoc is a devDependency: it is only ever used here, never at runtime.
let toMarkdown
try {
  ({ toMarkdown } = await import('@firecrawl/anydoc'))
} catch {
  console.error('@firecrawl/anydoc is not installed. Run:  npm i -D @firecrawl/anydoc')
  process.exit(1)
}

console.log(`Converting ${basename(file)} locally with anydoc ...`)
let markdown
try {
  markdown = await toMarkdown(file)
} catch (e) {
  if (e?.code === 'hosted' || /ocr/i.test(String(e?.message))) {
    console.error(
      `\n${basename(file)} has scanned pages and anydoc does not do OCR.\n` +
      'Hosted OCR is deliberately not enabled here: it would send the file to a third\n' +
      'party and it is not free. Either find a text PDF of the same document, or leave\n' +
      'this one for a self-hosted vision model.'
    )
    process.exit(2)
  }
  throw e
}

console.log(`  ${markdown.length.toLocaleString()} characters of Markdown`)

mkdirSync(OUT, { recursive: true })
const stem = basename(file, extname(file)).replace(/[^\w.-]+/g, '-')
const mdPath = resolve(OUT, `${stem}.md`)
writeFileSync(mdPath, markdown)
console.log(`  saved ${mdPath}`)

if (dry) {
  console.log('\n--dry: stopping before the API call. Read the Markdown above first.')
  process.exit(0)
}

const profile = PROFILES[profileName]
console.log(`\nExtracting with ${MODELS.extract.first}, profile "${profileName}" ...`)

const { data: out, model: servedBy } = await ask({
  task: MODELS.extract,
  prompt:
    `The following Markdown was converted from ${profile.what}.\n\n` +
    `${profile.instruction}\n\n` +
    'Extract only what the document actually states. A missing value is null, never a guess. ' +
    'This feeds a public accountability registry, so an invented row is worse than a missing one.\n\n' +
    '--- DOCUMENT ---\n' + markdown,
  schema: profile.schema,
})

const outPath = resolve(OUT, flag('out') ?? `${stem}.${profileName}.json`)
writeFileSync(outPath, JSON.stringify({ source: basename(file), profile: profileName, model: servedBy, data: out }, null, 2))

const rows = out.services?.length ?? out.districts?.length ?? (out.project_title_bn ? 1 : 0)
console.log(`  ${rows} row(s) extracted`)
console.log(`\nWrote ${outPath}`)
console.log('Check it against the document before any of it reaches lib/registry/.')
