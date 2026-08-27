/**
 * Does the evidence watermark actually draw glyphs?
 *
 * This exists because the watermark was tofu boxes in production for six
 * sessions while every check that was being run said the pipeline was healthy.
 * The font lives on disk and is loaded through fontconfig, so nothing in the
 * type system or the build can catch its absence. Only pixels can.
 *
 * Writes a sample to /tmp so the mark can be looked at as well as measured.
 */
import { writeFileSync } from 'node:fs'
import sharp from 'sharp'
import { watermark, watermarkAvailable } from '../lib/evidence.ts'

const W = 900
const H = 300
const id = 'c861c4'

const ok = await watermarkAvailable()
if (!ok) {
  console.error('FAIL: text does not render. The bundled font is missing or fontconfig did not pick it up.')
  process.exit(1)
}

const stamp = await watermark(W, H, id)
if (!stamp) {
  console.error('FAIL: watermark() returned null after reporting itself available.')
  process.exit(1)
}

const base = await sharp({
  create: { width: W, height: H, channels: 3, background: '#6b7280' },
}).png().toBuffer()

const out = await sharp(base).composite([{ input: stamp, top: 0, left: 0 }]).png().toBuffer()
const path = '/tmp/watermark-sample.png'
writeFileSync(path, out)

// A crop of the mark alone, enlarged, because tofu at 20px reads as text.
const size = Math.max(13, Math.round(W * 0.022))
const pad = Math.max(10, Math.round(W * 0.015))
const boxW = Math.round(`somossha.me / ${id}`.length * size * 0.56) + pad * 2
const boxH = size + pad
await sharp(out)
  .extract({ left: W - boxW - pad, top: H - boxH - pad, width: boxW, height: boxH })
  .resize({ width: boxW * 4, kernel: 'nearest' })
  .png()
  .toFile('/tmp/watermark-crop.png')

console.log(`PASS: glyphs render. Sample ${path}, crop /tmp/watermark-crop.png`)
