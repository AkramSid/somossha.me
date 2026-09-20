#!/usr/bin/env node
/**
 * The pourashava round's universe: the 130 pourashava portals registered on the
 * national web portal directory (bangladesh.gov.bd).
 *
 * The directory is the authoritative register of all national web portals. Its
 * OfficeFindThreeWidget lists them by office type; "পৌরসভা পোর্টাল" is
 * office-type 626a41e552093d4768e64b20 whose only office-level is
 * 626a41e552093d4768e64b34. Pourashava portals are filtered by district
 * (loc_type=loc_district_id), so the walk is divisions -> districts -> portals.
 *
 * This land is the universe the round runs against: NO PORTAستING O'SСНЕМЕН
 * IS GUESSED — a pourashava not in the directory (running its own standalone
 * `.gov.bd` portal) is deliberately out of scope for this round, exactly as a
 * district with no published email is excluded in the DC round.
 *
 *   node scripts/ps-catalog.mjs            print the roster
 *   node scripts/ps-catalog.mjs --write    write ps-round/ps-universe.csv
 */
import { writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { execFile } from 'node:child_process'

const DIR = `${process.env.HOME}/second-brain/raw/Somossha Outreach`
const ROUND = `${DIR}/ps-round`
const OUT_CSV = `${ROUND}/ps-universe.csv`
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/153.0.0.0 Safari/537.36'

const OFFICE_TYPE = '626a41e552093d4768e64b20'
const OFFICE_LEVEL = '626a41e552093d4768e64b34'
const BASE = 'https://bangladesh.gov.bd'

const sleep = ms => new Promise(r => setTimeout(r, ms))
const get = url => new Promise(resolve => {
  execFile('curl', ['-sS', '-m', '20', '--connect-timeout', '8', '-A', UA, url], (err, stdout) => {
    if (err) return resolve(null)
    try { resolve(JSON.parse(stdout)) } catch { resolve(null) }
  })
})

/**
 * The letter's merge field {{pourashava_bn}} is the bare Bangla town name; the
 * template itself appends "পৌরসভা". The directory's title_bn often already
 * carries both ("কালীগঞ্জ পৌরসভা, গাজীপুর"), so we strip the district suffix
 * and the "পৌরসভা" token — leaving "কালীগঞ্জ" for the letter and keeping the
 * full title for the tracker.
 */
function pourashavaBn(title, districtBn) {
  let t = (title ?? '').trim()
  if (t.startsWith('পৌরসভা')) {
    t = t.replace(/^পৌরসভা\s*[,]?\s*/, '')
  } else {
    const i = t.indexOf('পৌরসভা')
    if (i >= 0) t = t.slice(0, i)
  }
  t = t.replace(/[।,:\s]+$/, '').trim()
  if (districtBn) {
    t = t.replace(new RegExp(`[,:\\s]+${districtBn}$`), '').trim()
  }
  return t
}

async function main() {
  const divisions = await get(`${BASE}/ajax/get/division/list`)
  if (!divisions) throw new Error('no division list')
  const rows = []
  const seen = new Set()
  for (const div of divisions) {
    const districts = await get(`${BASE}/ajax/get/district/${div._id}/list`)
    if (!districts) continue
    for (const d of districts) {
      const url = `${BASE}/ajax/get/office-level/${OFFICE_LEVEL}/offices?office_type_id=${OFFICE_TYPE}&loc_id=${d._id}&loc_type=loc_district_id`
      const offices = await get(url)
      await sleep(150)
      if (!offices) continue
      for (const o of offices) {
        const domain = o.domains?.[0]?.subdomain || o.domain || o.subdomain || o.file_domain
        if (!domain) continue
        if (seen.has(domain)) continue
        seen.add(domain)
        rows.push({
          division_bn: div.title_bn, division_en: div.title_en,
          district_bn: d.title_bn, district_en: d.title_en,
          pourashava_bn: pourashavaBn(o.title_bn, d.title_bn),
          pourashava_full_bn: o.title_bn, pourashava_en: o.title_en,
          domain, id: o._id,
        })
      }
    }
  }
  rows.sort((a, b) => a.pourashava_en.localeCompare(b.pourashava_en))
  console.log(`total rows: ${rows.length}`)
  console.log(`distinct districts: ${new Set(rows.map(r => r.district_en)).size}`)
  const perDist = new Map()
  for (const r of rows) perDist.set(r.district_en, (perDist.get(r.district_en) ?? 0) + 1)
  const max = [...perDist.entries()].sort((a, b) => b[1] - a[1])[0]
  console.log(`most in one district: ${max[0]} (${max[1]})`)
  if (process.argv.includes('--write')) {
    if (!existsSync(ROUND)) mkdirSync(ROUND, { recursive: true })
    const csv = ['division_bn,division_en,district_bn,district_en,pourashava_bn,pourashava_full_bn,pourashava_en,domain,id']
      .concat(rows.map(r => [r.division_bn, r.division_en, r.district_bn, r.district_en, r.pourashava_bn, r.pourashava_full_bn, r.pourashava_en, r.domain, r.id].map(csvCell).join(',')))
      .join('\n')
    writeFileSync(OUT_CSV, csv)
    console.log(`wrote ${OUT_CSV}`)
  }
}

const csvCell = s => {
  s = String(s ?? '')
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

main().catch(e => { console.error(e); process.exit(1) })