/**
 * The pourashava round's scanner: find, for each of the 130 pourashava portals
 * registered on the national web portal directory, the email a letter to the
 * মেয়র/প্রশাসক should go to.
 *
 * The rule is the DC/DJ round's: NO ADDRESS IS EVER GUESSED. The universe is
 * exactly the portals listed in ps-universe.csv (produced by ps-catalog.mjs
 * from the bangladesh.gov.bd directory) — a pourashava that does not appear
 * there, running its own standalone `.gov.bd` portal, is deliberately out of
 * scope and gets no letter, not a synthesized address.
 *
 * Each portal is a national-platform site with `https://<domain>/pages/...`:
 *   /pages/officers     the office roster; officers carry their designation in
 *                       a `window.downloadVCard(name, office, designation, ...)`
 *                       call, and emails are split by a <wbr> tag, so we strip
 *                       tags before matching
 *   /pages/office-heads the mayor/administrator block (often empty when the
 *                       municipality is run by an administrator)
 *   contact page        the যোগাযোগ static page when linked from the homepage —
 *                       usually the polished general address we prefer
 *
 * Scoring: the letter is addressed to মেয়র/প্রশাসক. Only emails that plausibly
 * reach that desk qualify — a প্রশাসক/মেয়র designation, a পৌর নির্বাহী
 * কর্মকর্তা (executive officer runs the office), or a general contact email.
 * A junior officer's personal gmail does not qualify: better excluded than sent
 * a mayoral letter it was never meant for.
 *
 *   node scripts/ps-scan.mjs            scan and print the table
 *   node scripts/ps-scan.mjs --write    write ps-round/ps-send-list.csv +
 *                                       ps-round/excluded.json + provenance
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { execFile } from 'node:child_process'
import path from 'node:path'

const DIR = `${process.env.HOME}/second-brain/raw/Somossha Outreach`
const ROUND = `${DIR}/ps-round`
const UNIVERSE = `${ROUND}/ps-universe.csv`
const OUT_CSV = `${ROUND}/ps-send-list.csv`
const OUT_EXCLUDED = `${ROUND}/excluded.json`
const OUT_PROV = `${ROUND}/provenance.json`
const CACHE = `${ROUND}/cache`
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/153.0.0.0 Safari/537.36'

const PATHS = ['/pages/officers', '/pages/office-heads']

const EMAIL_RE = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi
const CF_RE = /__cf_email__" data-cfemail="([0-9a-f]+)"/gi
const CONTACT_RE = /href="([^"]*যোগাযোগ[^"]*)"/gi
const sleep = ms => new Promise(r => setTimeout(r, ms))

function cacheName(url) {
  return path.join(CACHE, Buffer.from(url).toString('base64url').slice(0, 80) + '.html')
}

async function fetchText(url) {
  const cached = cacheName(url)
  if (existsSync(cached)) return readFileSync(cached, 'utf8')
  return await new Promise(resolve => {
    execFile('curl', ['-sS', '-L', '-m', '12', '--connect-timeout', '5', '-A', UA, url], (err, stdout) => {
      if (err) return resolve(null)
      if (stdout) {
        if (!existsSync(CACHE)) mkdirSync(CACHE, { recursive: true })
        writeFileSync(cached, stdout)
      }
      resolve(stdout)
    })
    setTimeout(() => resolve(null), 13000).unref()
  })
}

/** Cloudflare obfuscation: each byte is XOR'd with the first byte (hex). */
function decodeCf(hex) {
  const b = Buffer.from(hex, 'hex')
  if (b.length < 2) return null
  const key = b[0]
  const out = Buffer.alloc(b.length - 1)
  for (let i = 1; i < b.length; i++) out[i - 1] = b[i] ^ key
  const s = out.toString('utf8')
  return EMAIL_RE.test(s) ? s : null
}

function stripTags(h) {
  return h.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<wbr>/gi, '').replace(/<[^>]+>/g, ' ')
}

/** All plain + de-obfuscated emails with a bit of context, after tag stripping. */
function collectEmails(html) {
  const text = stripTags(html)
  const out = new Map()
  const push = (email, ctx) => {
    email = email.toLowerCase()
    if (email.endsWith('.png') || email.endsWith('.jpg') || email.endsWith('.svg')) return
    if (!out.has(email)) out.set(email, { email, ctx })
  }
  for (const m of text.matchAll(EMAIL_RE)) {
    const at = text.indexOf(m[0])
    push(m[0], text.slice(Math.max(0, at - 140), at))
  }
  for (const m of html.matchAll(CF_RE)) {
    if (decodeCf(m[1])) push(decodeCf(m[1]), '')
  }
  return [...out.values()]
}

/**
 * Designation-attributed officer emails from the officers page
 * (window.downloadVCard(`নাম`, `অফিস`, `পদবি`, `ফোন`, `ইমেইল`)).
 */
function officerEmails(html) {
  const out = []
  for (const m of html.matchAll(/window\.downloadVCard\(\s*`([^`]*)`\s*,\s*`([^`]*)`\s*,\s*`([^`]*)`\s*,\s*`[^`]*`\s*,\s*`([^`]*)`/gi)) {
    const designation = (m[3] ?? '').trim()
    const name = (m[1] ?? '').trim()
    const field = (m[4] ?? '')
    for (const em of field.matchAll(EMAIL_RE)) {
      const email = em[0].toLowerCase()
      if (!email.endsWith('.png')) out.push({ email, designation, name })
    }
  }
  return out
}

// Byte-wise word boundary for Bangla tokens: `\b` is ASCII-only in JS so it can
// never match প্রশাসক. Match on the Bangla phrase directly instead; keep the
// English words on \b since they are ASCII. A deputy/assistant never qualifies —
// the letter is to the মেয়র/প্রশাসক himself, same exclusion as the DC round.
const ADMIN = /(?<!উপ-?|সহকারী |অতিরিক্ত )(প্রশাসক|মেয়র)/
const EXEC = /(?<!সহকারী )(?<!উপ-?নির্বাহী )(নির্বাহী)/
const ADMIN_EN = /(^|[^a-zA-Z])(Mayor|Administrator)([^a-zA-Z]|$)/
function isAdmin(d) { return ADMIN.test(d) || (ADMIN_EN.test(d) && !/upazila|upa[- ]/i.test(d)) }
function isExec(d) { return EXEC.test(d) }
const DAM = new Set(['noreply', 'webmaster', 'no-reply', 'donotreply'])

/**
 * The letter goes to মেয়র/প্রশাসক. Qualification cut-off is the executive
 * office or a general contact email; a junior officer's personal account does
 * not reach that desk and is excluded rather than mailed.
 */
function qualify(kind, designation) {
  if (kind === 'contact') return 3
  const d = designation ?? ''
  if (isAdmin(d)) return 5
  if (isExec(d)) return 4
  return 0
}

async function scan(ps) {
  const base = `https://${ps.domain}`
  const emails = new Map()
  const note = (email, extra) => {
    const prev = emails.get(email)
    if (!prev || extra.score > prev.score) emails.set(email, { ...extra, email })
  }

  const pages = []
  for (const p of PATHS) {
    const url = `${base}${p}`
    const html = await fetchText(url)
    if (html) pages.push({ url, html })
    for (const o of officerEmails(html ?? '')) {
      const s = qualify('officer', o.designation)
      if (s > 0) note(o.email, { kind: 'officer', designation: o.designation, name: o.name, url, score: s })
    }
  }

  const home = await fetchText(`${base}/`)
  if (home) {
    pages.push({ url: `${base}/`, html: home })
    for (const m of home.matchAll(CONTACT_RE)) {
      const url = m[1].startsWith('http') ? m[1] : `${base}${m[1]}`
      const html = await fetchText(url)
      if (html) {
        pages.push({ url, html })
        for (const { email } of collectEmails(html)) {
          note(email, { kind: 'contact', designation: '', name: '', url, score: qualify('contact') })
        }
      }
    }
  }

  // Fallback: any fetched page's un-designated emails — still subject to the
  // same qualification (a general address on the officers page is fine), but
  // never promoted above a named officer or a contact page. Emails published
  // directly in the homepage contact block are as valid as a contact page.
  for (const { url, html } of pages) {
    for (const { email } of collectEmails(html)) {
      const prev = emails.get(email)
      if (!prev) {
        note(email, { kind: 'page', designation: '', name: '', url, score: url === `${base}/` ? qualify('contact') : qualify('contact') - 1 })
      }
    }
  }

  const all = [...emails.values()].sort((a, b) => b.score - a.score)
  const best = all[0] && all[0].score >= 3 ? all[0] : null
  return { ...ps, found: !!best, ...(best ?? {}), all }
}

// ---- CSV read (ps-universe.csv) ----
const raw = readFileSync(UNIVERSE, 'utf8').split('\n').filter(Boolean)
const head = raw.shift().split(',')
const universe = []
for (const line of raw) {
  const out = []
  let cur = '', qq = false
  for (const ch of line) {
    if (ch === '"') qq = !qq
    else if (ch === ',' && !qq) { out.push(cur); cur = '' }
    else cur += ch
  }
  out.push(cur)
  universe.push(Object.fromEntries(head.map((h, i) => [h, out[i]?.trim() ?? ''])))
}
console.log(`universe: ${universe.length} pourashava portals`)

const results = []
const POOL = 6
for (let i = 0; i < universe.length; i += POOL) {
  const batch = await Promise.all(universe.slice(i, i + POOL).map(p => scan(p).catch(e => ({ ...p, found: false, error: String(e) }))))
  for (const r of batch) {
    results.push(r)
    const mark = r.found ? 'OK ' : '?? '
    console.log(`${mark}${String(r.pourashava_en).padEnd(30).slice(0, 30)} ${(r.email ?? '(no usable email)').padEnd(30)} ${r.designation ?? ''}`)
    if (process.argv.includes('--write')) {
      writeFileSync(`${ROUND}/scan-progress.tsv`, [r.domain, r.pourashava_en, r.email ?? '', r.designation ?? '', r.url ?? ''].join('\t') + '\n', { flag: 'a' })
    }
  }
  await sleep(250)
}

const ok = results.filter(r => r.found)
console.log(`\n${ok.length}/${results.length} pourashavas with a usable email`)

const cell = s => {
  s = String(s ?? '')
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

if (process.argv.includes('--write')) {
  mkdirSync(ROUND, { recursive: true })
  const header = 'domain,district_en,district_bn,pourashava_bn,pourashava_full_bn,pourashava_en,designation,name,email,source'
  const rowsOut = ok.map(r =>
    [r.domain, r.district_en, r.district_bn, r.pourashava_bn, r.pourashava_full_bn, r.pourashava_en, r.designation ?? '', r.name ?? '', r.email, r.url]
      .map(cell).join(','))
  writeFileSync(OUT_CSV, [header, ...rowsOut].join('\n') + '\n')
  writeFileSync(OUT_EXCLUDED, JSON.stringify(
    results.filter(r => !r.found).map(r => ({ district_en: r.district_en, pourashava_en: r.pourashava_en, domain: r.domain, error: r.error ?? null })), null, 1) + '\n')
  writeFileSync(OUT_PROV, JSON.stringify({
    round: 'ps', captured: new Date().toISOString(),
    source: 'national web portal directory (bangladesh.gov.bd) pourashava-portal registry; per-portal /pages/officers, /pages/office-heads, যোগাযোগ contact page',
    rule: 'no address guessed; universe is only the pourashava portals listed in ps-universe.csv; email must be published on the portal and reach the mayor/administrator or the executive office',
    universe: universe.length, found: ok.length,
    bangla_names_from: 'ps-universe.csv (directory title_bn, normalized: cut at পৌরসভা / strip district suffix)',
  }, null, 1) + '\n')
  console.log(`wrote ${OUT_CSV}, ${OUT_EXCLUDED}, ${OUT_PROV}`)
}