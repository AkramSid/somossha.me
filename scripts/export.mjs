/**
 * The whole ledger, as spreadsheets, for the operator.
 *
 *   npm run export                 every table, no reporter identities
 *   npm run export -- --contacts   every table, reporter emails decrypted
 *   npm run export -- --table reports
 *
 * WHY A SCRIPT AND NOT A PAGE. /data is keyed and serves the five published
 * figures; this is the other thing, the everything, and it has no business being
 * reachable over HTTP at all. There is no admin login on this site and there
 * should not be one: a login is a credential that can be phished, reused or
 * subpoenaed, and it turns "the operator can read this" into "whoever holds the
 * password can read this, from anywhere". A script on the operator's own machine
 * needs the service-role key and the contact key, both of which live in
 * .env.local and never left it.
 *
 * ---------------------------------------------------------------------------
 * ABOUT --contacts. READ THIS BEFORE USING IT.
 *
 * lib/model/contact.ts stores each reporter's address twice, hashed and sealed,
 * and says in as many words that there is no bulk decrypt and there should never
 * be one. This flag is that loop. It exists because the operator asked for it
 * and it is their data and their key, and the reasoning behind the original rule
 * is not that the operator may not read it, it is that a plaintext column of
 * "people who reported the government" is a target list for anyone who ends up
 * holding it. The design keeps that list from existing until somebody decides it
 * should.
 *
 * So the flag is what makes the decision explicit, and these are the properties
 * it deliberately keeps:
 *
 *   - It is off by default. Every other export, and every re-run of the plain
 *     command, carries no identity at all.
 *   - The output goes to exports/, which is in .gitignore, so a dump cannot be
 *     committed by an absent-minded `git add -A`.
 *   - The file it writes is the target list. It is not encrypted at rest, an
 *     ordinary backup will copy it, and a stolen laptop hands it over whole.
 *     Delete it when the thing you needed it for is done.
 *
 * `contact_hash` is dropped from every export including this one. It is not an
 * identity, it is the lookup key that makes "claim my report" work, and a copy
 * of it outside the database is an offline dictionary attack against every
 * address in the country.
 * ---------------------------------------------------------------------------
 *
 * THE CSV IS THE ONE IN lib/cite.ts, so an operator dump quotes the same way a
 * reader's download did: RFC 4180 quoting, CRLF, a BOM so Excel does not turn
 * every Bangla place name into mojibake, and the source line in the header.
 */
import { createClient } from '@supabase/supabase-js'
import { mkdirSync, writeFileSync } from 'node:fs'
import { toCsv, csvName, today, SITE } from '../lib/cite.ts'

/** Every table the app writes. Ordered so the dump reads top-down. */
const TABLES = [
  'reports', 'evidence', 'corroborations', 'flags',
  'petitions', 'petition_signatures', 'service_logs', 'suggestions',
]

const args = process.argv.slice(2)
const contacts = args.includes('--contacts')
const only = args.includes('--table') ? args[args.indexOf('--table') + 1] : null
const tables = only ? [only] : TABLES
if (only && !TABLES.includes(only)) {
  console.error(`Unknown table "${only}". One of: ${TABLES.join(', ')}`)
  process.exit(1)
}

// .env.local is not loaded for a bare node script the way it is for Next.
const { readFileSync } = await import('node:fs')
const env = Object.fromEntries(
  readFileSync(new URL('../.env.local', import.meta.url), 'utf8')
    .split('\n')
    .filter(l => l.trim() && !l.trim().startsWith('#'))
    .map(l => {
      const i = l.indexOf('=')
      return [l.slice(0, i).trim(), l.slice(i + 1).trim()]
    }),
)
for (const [k, v] of Object.entries(env)) process.env[k] ??= v

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key) {
  console.error('Need NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (env or .env.local).')
  process.exit(1)
}

// Imported after the environment is in place: lib/model/contact.ts reads the
// key at module load, and a static import would run before the block above.
const { unseal } = await import('../lib/model/contact.ts')
if (contacts && !process.env.SOMOSSHA_CONTACT_KEY) {
  console.error('--contacts needs SOMOSSHA_CONTACT_KEY. Without it every address is unreadable, which is the point of it.')
  process.exit(1)
}

const db = createClient(url, key, { auth: { persistSession: false } })
const PAGE = 1000

/** Reads a whole table, a page at a time. PostgREST caps a response at 1000. */
async function readAll(table) {
  const out = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db.from(table).select('*').range(from, from + PAGE - 1)
    if (error) throw new Error(`${table}: ${error.message}`)
    out.push(...data)
    if (data.length < PAGE) return out
  }
}

/**
 * The identity columns, handled in one place so no table can leak one by
 * having been added later and forgotten.
 */
function scrub(row) {
  const out = { ...row }
  // Never exported, under any flag. It is not an identity, it is the lookup key
  // that makes "claim my report" work, and a copy of it outside the database is
  // an offline dictionary attack against every address in the country.
  delete out.contact_hash
  if (!('contact_sealed' in out)) return out
  const sealed = out.contact_sealed
  delete out.contact_sealed
  // The column is present either way, so the shape of the file does not depend
  // on a flag, only its contents do.
  out.contact_email = contacts && sealed ? (unseal(sealed) ?? '') : ''
  return out
}

const dir = new URL('../exports/', import.meta.url)
mkdirSync(dir, { recursive: true })
const stamp = today()
let sealedSeen = 0

for (const table of tables) {
  const rows = (await readAll(table)).map(scrub)
  if (!rows.length) {
    console.log(`  ${table.padEnd(20)} empty, nothing written`)
    continue
  }
  sealedSeen += rows.filter(r => r.contact_email).length

  const headers = Object.keys(rows[0])
  const body = toCsv(
    {
      headers,
      // Objects and arrays (categories, evidence_kinds) come back as JS values
      // and would stringify to "[object Object]" in a cell.
      rows: rows.map(r => headers.map(h => {
        const v = r[h]
        return v !== null && typeof v === 'object' ? JSON.stringify(v) : v
      })),
    },
    { title: `${table} (full table)`, url: SITE, lang: 'en', retrieved: stamp },
  )

  const path = new URL(csvName(table, stamp), dir)
  writeFileSync(path, body)
  console.log(`  ${table.padEnd(20)} ${String(rows.length).padStart(6)} rows  ->  exports/${csvName(table, stamp)}`)
}

console.log(
  contacts
    ? `\n  --contacts was set: ${sealedSeen} reporter address(es) are in plaintext in exports/. Delete the file when you are done with it.`
    : '\n  No reporter identities in this export. Re-run with --contacts if you need them.',
)
