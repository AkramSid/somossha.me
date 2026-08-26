// Round-trips every QR the app can produce through an independent decoder.
// A wrong table in lib/qr.ts yields a code that silently will not scan; this is
// the only thing standing between that and a printed evidence document.
import jsQR from 'jsqr'
import { encode } from '../lib/qr.ts'

const SCALE = 4, QUIET = 4

function toImage(matrix) {
  const n = matrix.length
  const dim = (n + QUIET * 2) * SCALE
  const data = new Uint8ClampedArray(dim * dim * 4).fill(255)
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (!matrix[r][c]) continue
      for (let dy = 0; dy < SCALE; dy++) {
        for (let dx = 0; dx < SCALE; dx++) {
          const y = (r + QUIET) * SCALE + dy, x = (c + QUIET) * SCALE + dx
          const i = (y * dim + x) * 4
          data[i] = data[i + 1] = data[i + 2] = 0
        }
      }
    }
  }
  return { data, dim }
}

const cases = [
  'https://somossha.me/r/a1b2c3',
  'https://somossha.me/r/000000',
  'https://somossha.me/r/ffffff',
  'https://www.somossha.me/r/deadbe?v=2',
  'A',
  'https://somossha.me/r/abc123, সমস্যা',                       // multibyte UTF-8
  'x'.repeat(60),
  'https://somossha.me/r/' + 'ab'.repeat(20),
  'z'.repeat(100),
]

let pass = 0, fail = 0
for (const text of cases) {
  const m = encode(text)
  const { data, dim } = toImage(m)
  const got = jsQR(data, dim, dim)
  const ok = got && got.data === text
  const ver = (m.length - 17) / 4
  if (ok) { pass++; console.log(`  ok   v${ver} ${m.length}x${m.length}  ${JSON.stringify(text.slice(0, 42))}`) }
  else { fail++; console.log(`  FAIL v${ver} ${JSON.stringify(text.slice(0,42))} → ${got ? JSON.stringify(got.data.slice(0,42)) : 'no decode'}`) }
}

// Exhaustive sweep: every id the app can mint is 6 hex chars.
let sweepFail = 0
for (let i = 0; i < 300; i++) {
  const id = i.toString(16).padStart(6, '0')
  const text = `https://somossha.me/r/${id}`
  const { data, dim } = toImage(encode(text))
  const got = jsQR(data, dim, dim)
  if (!got || got.data !== text) { sweepFail++; if (sweepFail < 4) console.log('  FAIL sweep', id) }
}
console.log(`\n${pass} passed, ${fail} failed | id sweep: ${300 - sweepFail}/300 decoded`)
if (fail || sweepFail) process.exit(1)
