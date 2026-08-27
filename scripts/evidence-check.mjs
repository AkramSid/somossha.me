/**
 * Tell real watermark glyphs from tofu boxes on images stored by the LIVE
 * serving runtime.
 *
 * Local-only checks cannot answer this: macOS pango uses CoreText and ignores
 * fontconfig, so lib/evidence watermarks render fine locally whether or not the
 * serving runtime has a font. The only valid evidence is the pixels of an image
 * that went through Vercel. This downloads the newest processed evidence image
 * from the private bucket, crops the mark box, and compares its column-ink
 * profile to a reference rendered here with the bundled Noto Sans.
 *
 * Tofu (.notdef) prints every glyph as the same hollow box, so a tofu mark has
 * near-identical column profiles repeated across the width and a low
 * max-to-min ink spread. Real glyphs ("somossha.me / <id>") vary from column
 * to column: the ink ratio sits low-ish and the per-column counts spread wide.
 *
 * Passing the local reference comparison is necessary; the box is small and the
 * same dimensions were reused, so a genuine render must agree closely.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { homedir } from 'node:os'
import { createClient } from '@supabase/supabase-js'
import sharp from 'sharp'
import { watermark, watermarkAvailable } from '../lib/evidence.ts'

function envFile() {
  const p = resolve(homedir(), 'Projects/somossha-web/.env.local')
  const out = {}
  for (const line of readFileSync(p, 'utf8').split('\n')) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/)
    if (m) out[m[1]] = m[2].replace(/^"|"$/g, '')
  }
  return out
}

// Column-ink profile of an already-greyscale raw region of w x h pixels.
function profile(raw, w, h) {
  const perCol = new Array(w).fill(0)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (raw[y * w + x] < 128) perCol[x]++
    }
  }
  const max = Math.max(...perCol, 1)
  return { perCol: perCol.map((v) => v / max), inkRatio: perCol.reduce((a, b) => a + b, 0) / (w * h) }
}

// Re-render the reference mark box at the STORED box's pixel dimensions.
async function refProfile(reportId, bw, bh) {
  if (!(await watermarkAvailable())) return null
  const W = 2000
  const H = 600
  const stamp = await watermark(W, H, reportId)
  if (!stamp) return null
  const base = await sharp({ create: { width: W, height: H, channels: 3, background: '#6b7280' } }).png().toBuffer()
  const out = await sharp(base).composite([{ input: stamp, top: 0, left: 0 }]).png().toBuffer()
  const pad = Math.max(10, Math.round(W * 0.015))
  const size = Math.max(13, Math.round(W * 0.022))
  const text = `somossha.me / ${reportId}`.replace(/[^\x20-\x7e]/g, '')
  const boxW = Math.round(text.length * size * 0.56) + pad * 2
  const boxH = size + pad
  const left = W - boxW - pad
  const top = H - boxH - pad
  const cropped = await sharp(out).extract({ left, top, width: boxW, height: boxH }).png().toBuffer()
  const raw = await sharp(cropped).resize({ width: bw, height: bh, fit: 'fill' }).greyscale().raw().toBuffer()
  return profile(raw, bw, bh)
}

// Mean absolute difference between two normalised column profiles.
function mad(a, b) {
  let s = 0
  for (let i = 0; i < a.perCol.length && i < b.perCol.length; i++) s += Math.abs(a.perCol[i] - b.perCol[i])
  return s / Math.min(a.perCol.length, b.perCol.length)
}

const env = envFile()
const url = env.NEXT_PUBLIC_SUPABASE_URL
const key = env.SUPABASE_SERVICE_ROLE_KEY
const admin = createClient(url, key, { auth: { persistSession: false } })

const reportId = process.argv[2]
const { data: rows } = await admin
  .from('evidence')
  .select('id, report_id, path, created_at')
  .eq('kind', 'image')
  .order('created_at', { ascending: false })
  .limit(20)

// If a report id was given, keep only that; otherwise inspect the newest image.
const target = rows.filter((r) => !reportId || r.report_id === reportId)[0]
if (!target) {
  console.error('FAIL: no matching evidence image')
  process.exit(1)
}

const { data: file } = await admin.storage.from('evidence').download(target.path)
const buf = Buffer.from(await file.arrayBuffer())
const meta = await sharp(buf).metadata()
const w = meta.width ?? 0
const h = meta.height ?? 0
const pad = Math.max(10, Math.round(w * 0.015))
const size = Math.max(13, Math.round(w * 0.022))
const text = `somossha.me / ${target.report_id}`.replace(/[^\x20-\x7e]/g, '')
const boxW = Math.round(text.length * size * 0.56) + pad * 2
const boxH = size + pad
const left = Math.max(0, w - boxW - pad)
const top = Math.max(0, h - boxH - pad)
const bw = Math.min(boxW, w - left)
const bh = Math.min(boxH, h - top)

const cropped = await sharp(buf).extract({ left, top, width: bw, height: bh }).png().toBuffer()
writeFileSync('/tmp/store-wm.png', cropped)
const stored = await profile(await sharp(cropped).resize({ width: bw, height: bh, fit: 'fill' }).raw().toBuffer(), bw, bh)
const ref = await refProfile(target.report_id, bw, bh)

console.log(`IMAGE ${target.report_id} ${target.path}  (${w}x${h}, box ${bw}x${bh}, created ${target.created_at})`)
console.log(`  stored  inkRatio=${stored.inkRatio.toFixed(4)}  spread=${(Math.max(...stored.perCol) - Math.min(...stored.perCol)).toFixed(3)}`)
if (ref) {
  console.log(`  ref     inkRatio=${ref.inkRatio.toFixed(4)}  spread=${(Math.max(...ref.perCol) - Math.min(...ref.perCol)).toFixed(3)}`)
  console.log(`  MAD vs reference = ${mad(stored, ref).toFixed(4)}`)
} else {
  console.log('  (no local reference available)')
}
