/**
 * Push workers/inbound-email.js to Cloudflare.
 *
 *   node scripts/deploy-worker.mjs
 *   node scripts/deploy-worker.mjs --dry     show what would be sent
 *
 * WHY THIS EXISTS. `git push` deploys the site to Vercel and does nothing at
 * all to Cloudflare, which runs its own uploaded copy of the worker. Those two
 * drifted apart within a day, and the gap was invisible: the site had the new
 * classifier, Cloudflare was still forwarding every DMARC report, and nothing
 * anywhere said so.
 *
 * The alternative was pasting 227 lines into a browser editor, which was tried
 * once and failed -- a select-all swept prose in with the code and Cloudflare
 * rejected the whole thing with a SyntaxError on line 229. A file this
 * important should not be deployed by clipboard.
 *
 * THE SECRET IS NOT IN THIS REPOSITORY AND MUST NEVER BE. It is read from
 * ~/.somossha/cf_account_token, alongside every other credential this project
 * uses, for the same reason supabase_db_pass lives there: a credential in git is
 * a credential to rotate, private repo or not. The
 * token needs exactly one permission, Account -> Workers Scripts -> Edit.
 *
 * BINDINGS ARE RESENT EVERY TIME, deliberately. A Workers script upload
 * REPLACES the binding set rather than merging into it, so omitting them here
 * would silently strip INBOUND_KEY and leave a worker that receives mail,
 * cannot authenticate to the site, and reports nothing. That failure would look
 * exactly like no mail arriving.
 */
import { readFileSync, existsSync } from 'node:fs'

const HOME = process.env.HOME
const ACCOUNT = 'b27056328e14593cd990d82a83b2f425'
const NAME = 'somossha-inbound'
const TOKEN_FILE = `${HOME}/.somossha/cf_account_token`
const KEY_FILE = `${HOME}/.somossha/webhook_key`
// The mailbox replies are forwarded to. Read rather than written, because it is
// a personal address and this file is version controlled.
const FORWARD_FILE = `${HOME}/.somossha/forward_to`
const DRY = process.argv.includes('--dry')

for (const f of [TOKEN_FILE, KEY_FILE, FORWARD_FILE]) {
  if (!existsSync(f)) {
    console.error(`missing ${f}`)
    console.error('Without it this cannot deploy. See docs/AUTOPILOT.md.')
    process.exit(1)
  }
}

const token = readFileSync(TOKEN_FILE, 'utf8').trim()
const inboundKey = readFileSync(KEY_FILE, 'utf8').trim()
const forwardTo = readFileSync(FORWARD_FILE, 'utf8').trim()
const script = readFileSync(new URL('../workers/inbound-email.js', import.meta.url), 'utf8')

// A quick shape check, because the one thing that has actually gone wrong here
// is deploying something that is not this file.
for (const marker of ['function classify', 'export default worker', "kind === 'reply'"]) {
  if (!script.includes(marker)) {
    console.error(`refusing to deploy: worker source is missing ${JSON.stringify(marker)}`)
    process.exit(1)
  }
}

const metadata = {
  main_module: 'worker.js',
  compatibility_date: '2026-08-31',
  observability: { enabled: true },
  bindings: [
    { type: 'secret_text', name: 'INBOUND_KEY', text: inboundKey },
    { type: 'plain_text', name: 'FORWARD_TO', text: forwardTo },
    { type: 'plain_text', name: 'ENDPOINT', text: 'https://somossha.me/api/inbound' },
  ],
}

console.log(`worker   ${NAME}`)
console.log(`source   ${script.split('\n').length} lines`)
console.log(`bindings ${metadata.bindings.map(b => `${b.name}(${b.type})`).join(', ')}`)

if (DRY) {
  console.log('\n--dry, nothing uploaded.')
  process.exit(0)
}

const form = new FormData()
form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }))
form.append('worker.js', new Blob([script], { type: 'application/javascript+module' }), 'worker.js')

const res = await fetch(
  `https://api.cloudflare.com/client/v4/accounts/${ACCOUNT}/workers/scripts/${NAME}`,
  { method: 'PUT', headers: { Authorization: `Bearer ${token}` }, body: form },
)
const body = await res.json().catch(() => ({}))

if (!body.success) {
  console.error(`\nFAILED ${res.status}`)
  console.error(JSON.stringify(body.errors ?? body, null, 1).slice(0, 1000))
  process.exit(1)
}

// A worker with no email handler receives no mail, and Cloudflare will accept
// the upload regardless, so this is worth asserting rather than assuming.
const handlers = body.result?.handlers ?? []
console.log(`\ndeployed ${body.result?.id} at ${body.result?.modified_on}`)
console.log(`handlers ${JSON.stringify(handlers)}`)
if (!handlers.includes('email')) {
  console.error('WARNING: no email handler registered. This worker will not receive mail.')
  process.exit(1)
}
