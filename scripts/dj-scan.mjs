/**
 * District and Sessions Judge roster, from the official judiciary portals.
 *
 * Every address must come from the district's own court portal
 * (`<district>.judiciary.gov.bd`) — the rule is the DC round's: NO ADDRESS IS
 * EVER GUESSED, and a district with no published email gets no letter and lands
 * in the excluded list instead.
 *
 *   node scripts/dj-scan.mjs            scan and print the table
 *   node scripts/dj-scan.mjs --write    write dj-round/dj-send-list.csv +
 *                                       dj-round/excluded.json + provenance
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { execFile } from 'node:child_process'

const DIR = `${process.env.HOME}/second-brain/raw/Somossha Outreach`
const ROUND = `${DIR}/dj-round`
const OUT_CSV = `${ROUND}/dj-send-list.csv`
const OUT_EXCLUDED = `${ROUND}/excluded.json`
const OUT_PROV = `${ROUND}/provenance.json`
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/153.0.0.0 Safari/537.36'

// The 64 districts, read from the UNO tracker so the panel is the same one the
// site already prices against (Bangla names included for the letter merge).
const tracker = readFileSync(`${DIR}/outreach-tracker.csv`, 'utf8').split('\n').filter(Boolean)
tracker.shift()
const districts = []
for (const line of tracker) {
  const c = line.split(',')
  // strip leading quotes the CSV carries
  const districtBn = c[5]?.replace(/^"|"$/g, '') ?? ''
  const districtEn = c[6]?.replace(/^"|"$/g, '') ?? ''
  if (districtEn && !districts.some(d => d.districtEn === districtEn)) {
    districts.push({ districtBn, districtEn })
  }
}

const PATHS = [
  '/en/menu/page/district-and-sessions-judge-court',
  '/en/leader-district-judge',
  '/bn/menu/page/district-and-sessions-judge-court',
  '/en/menu/page/focal-point',
  '/bn/menu/page/focal-point',
  '/en/servicve-box-detail/court-location',
]

const EMAIL_RE = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi
const CF_RE = /__cf_email__" data-cfemail="([0-9a-f]+)"/gi
const sleep = ms => new Promise(r => setTimeout(r, ms))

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

/** All plain + de-obfuscated emails, each with the surrounding text for scoring. */
function collectEmails(html) {
  const out = []
  for (const m of html.matchAll(EMAIL_RE)) {
    const email = m[0].toLowerCase()
    if (email.endsWith('.png') || email.endsWith('.jpg') || email.endsWith('.svg')) continue
    const at = html.indexOf(m[0])
    out.push({ email, ctx: html.slice(Math.max(0, at - 120), at).toLowerCase() })
  }
  for (const m of html.matchAll(CF_RE)) {
    const email = decodeCf(m[1])
    if (!email) continue
    const at = html.indexOf(m[0])
    out.push({ email, ctx: html.slice(Math.max(0, at - 120), at).toLowerCase() })
  }
  return out
}

function fetchText(url) {
  return new Promise(resolve => {
    execFile('curl', ['-sS', '-L', '-m', '14', '--connect-timeout', '5', '-A', UA, url], (err, stdout) => {
      if (err) return resolve(null)
      resolve(stdout)
    })
    // execFile never blocks the loop; belt and braces if a child ever hangs.
    setTimeout(() => resolve(null), 15000).unref()
  })
}

const GENERIC = new Set(['support@judiciary.gov.bd', 'info@judiciary.gov.bd'])
// An email is "for the court" if it names the district, a judge, the court, or
// lives on an official address; a bare personal gmail of a named officer only
// counts when nothing else exists — but we record WHO it belongs to.
function score(email, districtEn, html, ctx = '') {
  const e = email.toLowerCase()
  const d = districtEn.toLowerCase()
  if (GENERIC.has(e)) return -1
  let s = 0
  if (e.includes(d)) s += 3
  if (/judge|djs|dj\.?|district/.test(e)) s += 2
  if (e.endsWith('@judiciary.gov.bd')) s += 3
  if (e.endsWith('@court.gov.bd')) s += 2
  if (e.includes('gmail')) s -= 1
  if (/জেলা ও দায়রা|district.*sessions|senior district|নাজির|administration officer|district judge court/i.test(ctx)) s += 1
  return s
}

async function scan(district) {
  const htmls = []
  const emails = new Map() // email -> bestScore+context sources
  for (const p of PATHS) {
    const url = `https://${district.districtEn.toLowerCase().replace(/[^a-z]/g, '')}.judiciary.gov.bd${p}`
    const html = await fetchText(url)
    if (!html) continue
    htmls.push({ url, html })
    for (const { email, ctx } of collectEmails(html)) {
      const s = score(email, district.districtEn, html, ctx)
      if (s < 0) continue
      const prev = emails.get(email)
      if (!prev || prev.score < s) emails.set(email, { email, score: s, url })
    }
  }
  // Prefer the best-scoring, most official-looking address.
  const best = [...emails.values()].sort((a, b) => b.score - a.score)[0]
  const all = [...emails.entries()].map(([e, v]) => ({ email: e, score: v.score, source: v.url })).sort((a, b) => b.score - a.score)
  return { ...district, found: !!best, email: best?.email ?? null, score: best?.score ?? 0, source: best?.url ?? null, all }
}

const results = []
let errors = 0
const PROG = `${ROUND}/scan-progress.tsv`
if (process.argv.includes('--write')) mkdirSync(ROUND, { recursive: true })

const POOL = 4
for (let i = 0; i < districts.length; i += POOL) {
  const batch = await Promise.all(districts.slice(i, i + POOL).map(async d => {
    try {
      const r = await scan(d)
      if (process.argv.includes('--write')) {
        writeFileSync(PROG, `${r.districtEn}\t${r.districtBn}\t${r.email ?? ''}\t${r.source ?? ''}\n`, { flag: 'a' })
      }
      return r
    } catch {
      return { ...d, found: false }
    }
  }))
  results.push(...batch)
  for (const r of batch) {
    const mark = r.found ? 'OK ' : '?? '
    console.log(`${mark}${r.districtEn.padEnd(12)} ${r.email || '(no published email)'}`)
  }
  await sleep(400)
}

const ok = results.filter(r => r.found)
console.log(`\n${ok.length}/${results.length} districts with a published court email (${errors} errors)`)

if (process.argv.includes('--write')) {
  mkdirSync(ROUND, { recursive: true })
  const lines = ['district_en,district_bn,email,source']
  for (const r of results.filter(x => x.found)) {
    lines.push(`${r.districtEn},${r.districtBn},${r.email},${r.source}`)
  }
  writeFileSync(OUT_CSV, lines.join('\n') + '\n')
  writeFileSync(OUT_EXCLUDED, JSON.stringify(
    results.filter(r => !r.found).map(r => ({ district: r.districtEn, districtBn: r.districtBn, error: r.error ?? null })), null, 1) + '\n')
  writeFileSync(OUT_PROV, JSON.stringify({
    round: 'dj', captured: new Date().toISOString(),
    source: 'each district court portal <district>.judiciary.gov.bd (district-and-sessions-judge-court, leader-district-judge, focal-point)',
    rule: 'no address guessed; only emails published on the district court portal are used',
    districts: districts.length, found: ok.length, pattern_verified: 'barishal bsljudgecourt@gmail.com, jhenaidah dlac.jinaidha@gmail.com',
  }, null, 1) + '\n')
  console.log(`wrote ${OUT_CSV}, ${OUT_EXCLUDED}, ${OUT_PROV}`)
}