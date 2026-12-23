/**
 * Post a Reddit comment through the operator's logged-in Chrome, over CDP.
 *
 * The OAuth script-app route in reddit-post.mjs is dead: Reddit now routes app
 * creation through the Responsible Builder Policy and requires Devvit
 * developer-profile registration, and the password grant breaks on 2FA. The
 * working path is the one the outreach loop uses by hand — drive the browser
 * that is ALREADY signed in.
 *
 *   node scripts/reddit-post-cdp.mjs t3_1x0pg8c comment.txt
 *   node scripts/reddit-post-cdp.mjs t3_1x0pg8c comment.txt --dry-run
 *
 * Chrome must be running with remote debugging on (its user-data-dir holds a
 * DevToolsActivePort file). HTTP discovery (/json) is disabled in current
 * Chrome, so this connects straight to the browser WebSocket named in that
 * file, reuses an open reddit.com tab or opens a background one, reads the
 * session modhash, and POSTs to /api/comment with api_type=json.
 *
 * Nothing here logs in, votes, deletes or sends mail. It posts exactly one
 * comment and prints its permalink, then reads the new comment back from the
 * thread to confirm it landed.
 */
import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const [, , thingId, textFile, ...flags] = process.argv
const dryRun = flags.includes('--dry-run')

if (!thingId || !textFile) {
  console.error('usage: node scripts/reddit-post-cdp.mjs <thing_id> <textfile> [--dry-run]')
  process.exit(1)
}
if (!/^t[13]_[a-z0-9]+$/i.test(thingId)) {
  console.error(`thing_id must look like t3_<postid> or t1_<commentid>, got "${thingId}"`)
  process.exit(1)
}

const text = readFileSync(textFile, 'utf8').trim()
if (!text) {
  console.error('comment file is empty')
  process.exit(1)
}

const CHROME = process.env.CHROME_USER_DATA_DIR
  || join(homedir(), 'Library', 'Application Support', 'Google', 'Chrome')
const portFile = join(CHROME, 'DevToolsActivePort')
let port, guid
try {
  ;[port, guid] = readFileSync(portFile, 'utf8').trim().split('\n')
} catch {
  console.error(`No ${portFile}. Launch Chrome with --remote-debugging-port=<n> first.`)
  process.exit(1)
}
const WS = `ws://127.0.0.1:${port}/devtools/browser/${guid}`

function connect() {
  return new Promise((res, rej) => {
    const ws = new WebSocket(WS)
    let id = 0
    const pending = new Map()
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data)
      if (m.id && pending.has(m.id)) {
        const { resolve, reject } = pending.get(m.id)
        pending.delete(m.id)
        m.error ? reject(new Error(JSON.stringify(m.error))) : resolve(m.result)
      }
    }
    ws.onopen = () => res({
      send: (method, params = {}, sessionId) => new Promise((resolve, reject) => {
        const i = ++id
        pending.set(i, { resolve, reject })
        ws.send(JSON.stringify(sessionId ? { id: i, method, params, sessionId } : { id: i, method, params }))
      }),
      close: () => ws.close(),
    })
    ws.onerror = () => rej(new Error('could not open the DevTools WebSocket'))
  })
}

const sleep = (ms) => new Promise(r => setTimeout(r, ms))
const c = await connect()

// Reuse an existing reddit tab so we act inside a real logged-in page; open a
// background one if none is there.
let tab = (await c.send('Target.getTargets')).targetInfos.find(t => t.type === 'page' && t.url.includes('reddit.com'))
if (!tab) {
  const { targetId } = await c.send('Target.createTarget', { url: 'https://old.reddit.com/', background: true })
  tab = { targetId }
  await sleep(3500)
}
const { sessionId } = await c.send('Target.attachToTarget', { targetId: tab.targetId, flatten: true })

async function ev(expr) {
  const r = await c.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true, timeout: 20000 }, sessionId)
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || JSON.stringify(r.exceptionDetails))
  return r.result?.value
}

const who = await ev(`fetch('/api/me.json',{credentials:'include'}).then(r=>r.json()).then(j=>(j.data&&j.data.name)||'').catch(()=>'')`)
if (!who) {
  console.error('not signed in to reddit in this Chrome profile')
  c.close()
  process.exit(1)
}

const modhash = await ev(`(window.r && r.config && r.config.modhash) || ''`)
if (!modhash) {
  console.error('no session modhash on the page; open old.reddit.com in this profile and retry')
  c.close()
  process.exit(1)
}

console.log(`account: u/${who}`)
console.log(`target:  ${thingId}`)
console.log(`\n${text}\n`)

if (dryRun) {
  console.log('--dry-run: not posting.')
  c.close()
  process.exit(0)
}

const body = new URLSearchParams({ api_type: 'json', thing_id: thingId, text, uh: modhash }).toString()
const res = await ev(`fetch('https://old.reddit.com/api/comment',{method:'POST',credentials:'include',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:${JSON.stringify(body)}}).then(r=>r.text()).then(t=>{try{return JSON.stringify(JSON.parse(t))}catch(e){return 'NON-JSON: '+t.slice(0,400)}})`)

let parsed
try { parsed = JSON.parse(res) } catch { console.error('unexpected response:', res); c.close(); process.exit(1) }

const errors = parsed?.json?.errors
if (errors && errors.length) {
  console.error('reddit rejected the comment:', JSON.stringify(errors))
  c.close()
  process.exit(1)
}

const things = parsed?.json?.data?.things
const newId = things?.[0]?.data?.id
const permalink = things?.[0]?.data?.permalink
if (!newId) { console.error('no comment id returned:', JSON.stringify(parsed).slice(0, 400)); c.close(); process.exit(1) }

await sleep(1500)
const back = await ev(`fetch('https://old.reddit.com${(permalink || '').slice(0, permalink.indexOf('/api'))}.json?limit=100',{credentials:'include'}).then(r=>r.json()).then(j=>{const s=JSON.stringify(j);return s.includes(${JSON.stringify(newId)})?'seen':'not-found'}).catch(e=>'err '+e)`)

console.log(`POSTED: https://www.reddit.com${permalink}`)
console.log(`read-back: ${back}`)
c.close()
