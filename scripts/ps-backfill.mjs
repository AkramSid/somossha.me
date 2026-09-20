/**
 * Backfill probe for the pourashava round: the excluded 43.
 *
 * First pass only read the /pages/officers index, which for the common
 * portal theme carries the kwalify calls (downloadVCard) but no email
 * addresses, and the índice page itself. Many portals publish officer
 * detail on per-officer pages at /pages/officers/<slug>, with the same
 * photo-card block (নাম / পদবি / অফিস / ইমেইল). This reads those.
 *
 *   npm run ps:backfill                    report which excluded portals now qualify
 *   npm run ps:backfill -- --write        append backfilled rows to ps-send-list.csv
 */
import { readFileSync, readdirSync, mkdirSync, writeFileSync, existsSync } from 'node:fs'
import path from 'node:path'
import { execFile } from 'node:child_process'

const BASE = `${process.env.HOME}/second-brain/raw/Somossha Outreach/ps-round`
const OUT_CSV = `${BASE}/ps-send-list.csv`
const CACHE = `${BASE}/cache`
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/153.0.0.0 Safari/537.36'
const EMAIL_RE = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi
const ADMIN = /(?<!উপ-?|সহকারী |অতিরিক্ত )(প্রশাসক|মেয়র)/
const EXEC = /(?<!সহকারী )(?<!উপ-?নির্বাহী )(নির্বাহী)/
const isAdmin = d => ADMIN.test(d ?? '')
const isExec = d => EXEC.test(d ?? '')
const sleep = ms => new Promise(r => setTimeout(r, ms))

const cacheName = url => path.join(CACHE, Buffer.from(url).toString('base64url').slice(0, 80) + '.html')

async function fetchText(url) {
  const cached = cacheName(url)
  if (existsSync(cached)) return readFileSync(cached, 'utf8')
  return await new Promise(resolve => {
    execFile('curl', ['-sS', '-L', '-m', '12', '--connect-timeout', '5', '-A', UA, url], (err, stdout) => {
      if (err) return resolve('')
      if (stdout) {
        if (!existsSync(CACHE)) mkdirSync(CACHE, { recursive: true })
        writeFileSync(cached, stdout)
      }
      resolve(stdout)
    })
    setTimeout(() => resolve(''), 13000).unref()
  })
}

const ex = JSON.parse(readFileSync(`${BASE}/excluded.json`, 'utf8'))
const domains = new Set(ex.map(e => e.domain))

const b64url = s => Buffer.from(s.padEnd(Math.ceil(s.length / 4) * 4, '='), 'base64url').toString('utf8')

const slugsByDomain = new Map()
for (const f of readdirSync(CACHE)) {
  if (!f.endsWith('.html')) continue
  const url = b64url(f.slice(0, -5))
  if (!url.startsWith('https://')) continue
  const dom = new URL(url).hostname
  if (!domains.has(dom)) continue
  const html = readFileSync(`${CACHE}/${f}`, 'utf8')
  if (!slugsByDomain.has(dom)) slugsByDomain.set(dom, new Set())
  for (const m of html.matchAll(/href="([^"]*?\/pages\/officers\/[a-z0-9-]+)"/g)) {
    const s = m[1]
    if (!s.includes('office-heads') && !s.endsWith('/officers')) slugsByDomain.get(dom).add(s)
  }
}

const qualify = (designation) => {
  const d = designation ?? ''
  if (isAdmin(d)) return 5
  if (isExec(d)) return 4
  return 0
}

const found = []
let probed = 0
for (const [dom, slugs] of slugsByDomain) {
  let best = null
  for (const slug of slugs) {
    probed++
    const url = slug.startsWith('http') ? slug : `https://${dom}${slug}`
    const html = await fetchText(url)
    if (!html) continue
    const named = html.match(/<[^>]*>\s*নাম\s*<\/[^>]+>[^<]*<[^>]*>([^<]{2,80})</)
    const name = named ? named[1].trim() : ''
    const dMatch = html.match(/(?:পদবি|designation)\s*<[^>]*>\s*([^<]{2,60})</) || html.match(/<[^>]*>\s*পদবি\s*<\/[^>]+>[^<]*<[^>]*>([^<]{2,60})</)
    const designation = dMatch ? dMatch[1].trim() : ''
    const emails = [...new Set([...html.matchAll(EMAIL_RE)].map(m => m[0].toLowerCase()))]
      .filter(e => !/\.(png|jpg|jpeg|gif|svg)$/.test(e))
    const score = qualify(designation)
    if (score > 0 && emails.length) {
      const cand = { email: emails[0], designation, name, url, score }
      if (!best || cand.score > best.score) best = cand
    }
    await sleep(200)
  }
  if (best) {
    found.push({ domain: dom, ...best })
    console.log(`FOUND ${dom.padEnd(30)} ${best.email.padEnd(30)} s=${best.score} ${best.designation}`)
  } else {
    console.log(`miss  ${dom.padEnd(30)} (${slugs.size} profile page(s))`)
  }
}
console.log(`\nprobed ${probed} officer pages, ${found.length} excluded portal(s) now qualify`)

if (process.argv.includes('--write') && found.length) {
  const rows = readFileSync(OUT_CSV, 'utf8').split('\n').filter(Boolean)
  const e = Object.fromEntries(ex.map(x => [x.domain, x]))
  const newRows = found.map(r => {
    const meta = e[r.domain] ?? {}
    return [r.domain, meta.district_en ?? '', '', '', '', meta.pourashava_en ?? '', r.designation, r.name, r.email, r.url]
      .map(s => /[",\n]/.test(String(s)) ? `"${String(s).replace(/"/g, '""')}"` : String(s)).join(',')
  })
  writeFileSync(OUT_CSV, [...rows, ...newRows].join('\n') + '\n')
  console.log(`appended ${newRows.length} row(s) to ${OUT_CSV}`)
}