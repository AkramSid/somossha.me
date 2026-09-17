/**
 * One-off reconcile of the two dj-scan passes (node-fetch pass and curl pass)
 * into the final roster, then verify each chosen address is literally on the
 * district's portal and record the exact page that carries it.
 */
import { writeFileSync } from 'node:fs'
import { execFile } from 'node:child_process'

const ROUND = `${process.env.HOME}/second-brain/raw/Somossha Outreach/dj-round`
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/153.0.0.0 Safari/537.36'
const PATHS = [
  '/en/menu/page/district-and-sessions-judge-court',
  '/en/leader-district-judge',
  '/bn/menu/page/district-and-sessions-judge-court',
  '/en/menu/page/focal-point',
  '/bn/menu/page/focal-point',
  '/en/servicve-box-detail/court-location',
  '/bn/servicve-box-detail/court-location',
]

// Final picks: judge-grade address for each district, decided district by
// district from the two passes (the run-2 pass returned court-specific
// addresses; the curl pass found the ones run-2 missed).
const PICKS = [
  ['Brahmanbaria', 'ব্রাহ্মণবাড়িয়া', 'e-mail-sessionsusjudge.b.baria@gmail.com'],
  ['Chattogram', 'চট্টগ্রাম', 'ctgdjcourt@gmail.com'],
  ['Khagrachhari', 'খাগড়াছড়ি', 'districtjudge.khagrachari1@gmail.com'],
  ['Rangamati', 'রাঙ্গামাটি', 'dj.rangamati@gmail.com'],
  ['Bagerhat', 'বাগেরহাট', 'basharbagerhat440@gmail.com'],
  ['Chuadanga', 'চুয়াডাঙ্গা', 'djudge.chuadanga@gmail.com'],
  ['Meherpur', 'মেহেরপুর', 'djudge.meherpur@gmail.com'],
  ['Satkhira', 'সাতক্ষীরা', 'djcourtsatkhira@gmail.com'],
  ['Barishal', 'বরিশাল', 'bsljudgecourt@gmail.com'],
  ['Barguna', 'বরগুনা', 'cjmbarguna@bdcourts.gov.bd'],
  ['Moulvibazar', 'মৌলভীবাজার', 'moulvibazarjudgecourt.gov@gmail.com'],
  ['Sylhet', 'সিলেট', 'cjmcsyl@yahoo.com'],
  ['Dinajpur', 'দিনাজপুর', 'djdinajpur@gmail.com'],
  ['Rangpur', 'রংপুর', 'districtcourtrangpur@gmail.com'],
  ['Thakurgaon', 'ঠাকুরগাঁও', 'districtjudge.thakurgaon@gmail.com'],
  ['Jamalpur', 'জামালপুর', 'districtjudgecourtjamalpur@gmail.com'],
  ['Sherpur', 'শেরপুর', 'djcourtsher@gmail.com'],
]

function fetchText(url) {
  return new Promise(resolve => {
    execFile('curl', ['-sS', '-L', '-m', '12', '--connect-timeout', '4', '-A', UA, url], (err, out) => {
      if (err) return resolve('')
      resolve(out)
    })
    setTimeout(() => resolve(''), 12500).unref()
  })
}

function decode(html) {
  const out = []
  const re = /data-cfemail="([0-9a-f]+)"/g
  let m
  while ((m = re.exec(html))) {
    const b = Buffer.from(m[1], 'hex')
    if (b.length < 2) continue
    const k = b[0]
    let ok = true
    const s = []
    for (let i = 1; i < b.length; i++) {
      const c = b[i] ^ k
      if (c === 0) { ok = false; break }
      s.push(String.fromCharCode(c))
    }
    if (ok) out.push(s.join(''))
  }
  return out
}

const rows = []
for (const [districtEn, districtBn, email] of PICKS) {
  const slug = districtEn.toLowerCase().replace(/[^a-z]/g, '')
  let source = null
  for (const p of PATHS) {
    const url = `https://${slug}.judiciary.gov.bd${p}`
    const html = await fetchText(url)
    if (html && decode(html).includes(email.toLowerCase())) { source = url; break }
  }
  if (!source) {
    console.log(`UNVERIFIED ${districtEn}: ${email} not found on any portal page`)
  } else {
    rows.push({ district_en: districtEn, district_bn: districtBn, email, source })
    console.log(`ok   ${districtEn.padEnd(13)} ${email}`)
  }
}

const csv = ['district_en,district_bn,email,source',
  ...rows.map(r => [r.district_en, r.district_bn, r.email, r.source].join(','))].join('\n') + '\n'
writeFileSync(`${ROUND}/dj-send-list.csv`, csv)
writeFileSync(`${ROUND}/provenance.json`, JSON.stringify({
  round: 'dj', captured: new Date().toISOString(),
  rule: 'no address guessed; an address ships only if it is published on the district court portal and the page carrying it is recorded',
  count: rows.length, source: 'each district portal <district>.judiciary.gov.bd (court-location, district-and-sessions-judge-court, leader-district-judge)',
}, null, 1) + '\n')
console.log(`\n${rows.length}/${PICKS.length} verified -> ${ROUND}/dj-send-list.csv`)