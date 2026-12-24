/**
 * Watch every fee source in lib/registry/charter.ts and report when an
 * authority's own page changes — the automatic re-check the charge sheet
 * registers ("F2: official source, and we re-fetch it"). A newer public PDF
 * notice is the thing that forces a fee-page update; this script watches for
 * exactly that signal.
 *
 *   npm run watch:sources            re-check, print report, update state
 *   npm run watch:sources -- --only-changed    print only deviations
 *   npm run watch:sources -- --json            for scripts/daily-check.py
 *
 * State (outreach/source-watch.json) stores, per registry URL, a fingerprint
 * of the page's PDF/notice links, the date-like strings and the taka amounts
 * in its text. Any difference from the previous run is an authority-side change.
 *
 * A page is only "read" if it gave us an amount or a notice of its own. Some of
 * these pages answer 200 with an empty shell, and the police one answers with a
 * script redirect: on 21 December 2026 the fee rose there and this reported the
 * page unchanged, because the redirect stub had not changed.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import path from 'node:path'

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const CHARTER = `${ROOT}/lib/registry/charter.ts`
const STATE = process.env.SOURCE_WATCH_STATE || `${ROOT}/outreach/source-watch.json`

const serviceLabels = {
  'https://dip.gov.bd': 'passport',
  'https://orgbdr.gov.bd': 'birth-registration',
  'https://land.gov.bd': 'mutation',
  'https://brta.barisaldiv.gov.bd': 'driving-licence',
  'https://dncc.gov.bd': 'holding-tax',
  'https://pcc.police.gov.bd': 'police-clearance',
}

function registryUrls() {
  const src = readFileSync(CHARTER, 'utf8')
  const out = []
  const blocks = [...src.matchAll(/source:\s*\{([\s\S]*?)\n\s*\},/g)]
  for (const [, body] of blocks) {
    const urlMatch = body.match(/url:\s*'([^']+)'/)
    const dateMatch = body.match(/dateEn:\s*'([^']*)'/)
    if (!urlMatch) continue
    const url = urlMatch[1]
    out.push({ url, dateEn: dateMatch?.[1] ?? '', label: 'fee-source' })
  }
  return out
}

const PDF_LINK_RE = /<a[^>]+href=["']([^"']+\.pdf[^"']*|[^"']*(?:upload|files|documents)[\/][^"']+[^"']*")[^>]*>/gi
const DATE_RE = /\b(20\d{2})[-/.](0?[1-9]|1[0-2])[-/.](0?[1-9]|[12][0-9]|3[01])\b|\b(?:০?[১-৯]|১[০-২])[–-](?:০?[১-৯]|[১২]\d|৩[০১])[–-](\d{4})\b/g
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/153.0.0.0 Safari/537.36'

const JS_REDIRECT_RE = /window\.location(?:\.href)?\s*=\s*["']([^"']+)["']/

async function fetchOk(url) {
  const html = await fetchOnce(url)
  const to = html.length < 2000 && html.match(JS_REDIRECT_RE)?.[1]
  return to ? curl(new URL(to, url).href) : html
}

/** -b '' turns the cookie engine on, which the police portal needs to land. */
async function curl(url) {
  const { stdout } = await promisify(execFile)('curl', ['-fsSL', '-b', '', '--max-time', '25', '-A', UA, url], { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 })
  return stdout
}

/** Some .gov.bd hosts reject undici; fall back to curl for them. */
async function fetchOnce(url) {
  try {
    const res = await fetch(url, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(20000) })
    if (res.ok) return await res.text()
    throw new Error(`HTTP ${res.status}`)
  } catch {
    return curl(url)
  }
}

/** Every sum of taka in the page's words, in Bangla or English digits. */
function takaAmounts(html) {
  const text = html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&#160;|\s+/g, ' ').replace(/[০-৯]/g, d => '০১২৩৪৫৬৭৮৯'.indexOf(d))
  const found = [...text.matchAll(/(\d[\d,]*)\s*(?:\/-|\/=)?\s*(?:\([^)]{0,40}\)\s*)?(?:টাকা|taka\b|tk\b|bdt\b)|(?:\btk\.?|\bbdt|৳)\s*(\d[\d,]*)/gi)]
  return [...new Set(found.map(m => Number((m[1] ?? m[2]).replaceAll(',', ''))))].sort((a, b) => a - b)
}

function fingerprint(html, title) {
  const pdfs = [...new Set([...html.matchAll(PDF_LINK_RE)].map(m => m[1]))].map(u =>
    new URL(u, 'https://x').pathname.split('/').filter(Boolean).slice(-1)[0]).filter(Boolean)
  const dates = [...new Set([...html.matchAll(DATE_RE)].map(m => m[0]))]
  const t = title.replace(/\s+/g, ' ').trim()
  return { t, pdfs: pdfs.sort(), dates: dates.sort(), amounts: takaAmounts(html) }
}

function sig(f) {
  return createHash('sha256').update(JSON.stringify([f.t, f.pdfs, f.dates, f.amounts])).digest('hex').slice(0, 24)
}

async function watch() {
  const prev = existsSync(STATE) ? JSON.parse(readFileSync(STATE, 'utf8')) : {}
  const now = new Date().toISOString()
  const report = { ranAt: now, entries: [], changed: [], new: [], failed: [], unreadable: [] }

  // Together rather than in turn: the hosts are different and some are slow.
  const pages = await Promise.all(registryUrls().map(async ({ url, dateEn }) => {
    const name = Object.entries(serviceLabels).find(([u]) => url.startsWith(u))?.[1] ?? url
    try {
      const html = await fetchOk(url)
      return { url, dateEn, name, f: fingerprint(html, html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ?? '') }
    } catch (e) {
      return { url, name, error: e.message }
    }
  }))

  // A file linked from two of a site's pages is its footer, not a fee notice.
  const linkedFrom = file => pages.filter(p => p.f?.pdfs.includes(file)).length
  for (const { url, dateEn, name, f, error } of pages) {
    const s = prev[url] ?? {}
    if (error) {
      report.failed.push({ name, url, error })
      if (!s.sig) prev[url] = { ...s, lastFail: error, seenAt: now }
      continue
    }
    if (!f.amounts.length && !f.pdfs.some(p => /\.pdf$/i.test(p) && linkedFrom(p) === 1)) {
      report.unreadable.push({ name, url })
      continue
    }
    const sigNow = sig(f)
    // A fingerprint from before amounts were kept cannot be compared with this one.
    if (!s.sig || !s.amounts) report.new.push({ name, url, amounts: f.amounts })
    else if (s.sig !== sigNow) {
      report.changed.push({ name, url, fromPdfs: s.pdfs ?? [], pdfs: f.pdfs, dates: f.dates, fromAmounts: s.amounts, amounts: f.amounts })
    }
    prev[url] = { sig: sigNow, pdfs: f.pdfs, dates: f.dates, amounts: f.amounts, title: f.t, dateEn, seenAt: now, firstSeen: s.firstSeen ?? now }
  }

  mkdirSync(path.dirname(STATE), { recursive: true })
  writeFileSync(STATE, JSON.stringify(prev, null, 1) + '\n')

  if (process.argv.includes('--json')) {
    process.stdout.write(JSON.stringify({ ...report, total: registryUrls().length }) + '\n')
    return
  }

  const onlyChanged = process.argv.includes('--only-changed')
  const buf = []
  if (!onlyChanged) buf.push(`source-watch ${now} — ${registryUrls().length} sources`)
  if (report.new.length) buf.push(`NEW (first sighting): ${report.new.map(x => `${x.name} ${x.url}`).join('; ')}`)
  if (report.changed.length) {
    buf.push(`CHANGED (authority updated the page — re-check fee figures):`)
    for (const c of report.changed) buf.push(`  • ${c.name} ${c.url}\n    removed PDFs: ${c.fromPdfs.join(', ')}\n    now on page:  ${c.pdfs.join(', ')}\n    dates seen:   ${c.dates.join(', ')}\n    amounts:      ${c.fromAmounts.join(', ')} -> ${c.amounts.join(', ')}`)
  } else if (onlyChanged) {
    buf.push('no changes')
  }
  if (report.failed.length) buf.push(`FAILED to fetch: ${report.failed.map(x => `${x.name} (${x.error})`).join('; ')}`)
  if (report.unreadable.length) buf.push(`COULD NOT READ (no amount and no notice of its own; open it in a browser): ${report.unreadable.map(x => `${x.name} ${x.url}`).join('; ')}`)
  buf.push(`totals: ${report.changed.length} changed, ${report.new.length} new, ${report.failed.length} failed, ${report.unreadable.length} unreadable, ${registryUrls().length - report.changed.length - report.new.length - report.failed.length - report.unreadable.length} unchanged`)
  process.stdout.write(buf.join('\n') + '\n')
}

watch().catch(e => { console.error(e); process.exit(1) })