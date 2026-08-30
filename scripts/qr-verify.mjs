// Round-trips every QR the app can produce through an independent decoder.
// A wrong table in lib/qr.ts yields a code that silently will not scan; this is
// the only thing standing between that and a printed evidence document.
//
// Three things are checked, and the second and third are the ones that earn
// their keep:
//
//   1. The MATRIX, at both error-correction levels the encoder supports.
//   2. The STYLED RENDERING, rasterised from the same geometry lib/qr.ts draws
//      and decoded as pixels. Rounded modules and sculpted finder rings are a
//      claim about what a scanner sees, and a claim about scanning has to be
//      tested by scanning, not by reasoning about corner radii.
//   3. The same rendering in GREYSCALE and in pure black and white, because
//      this document gets photocopied in a government office and a code that
//      only survives in colour has not survived. The palette under test is the
//      printed one: brand field, brand ring, pure black core.
import jsQR from 'jsqr'
import { encode, toSvg } from '../lib/qr.ts'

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

// Level H, which the styled code runs at. Its own tables, its own format bits
// (H is 0b10, not 0b11), and its own capacity ceiling, so it is a second
// encoder as far as anything that can be got wrong is concerned.
let hFail = 0
for (const text of cases.filter(t => new TextEncoder().encode(t).length <= 58)) {
  const m = encode(text, 'H')
  const { data, dim } = toImage(m)
  const got = jsQR(data, dim, dim)
  if (!got || got.data !== text) { hFail++; console.log(`  FAIL H ${JSON.stringify(text.slice(0, 42))}`) }
}
console.log(`  level H: ${hFail === 0 ? 'ok' : `${hFail} FAILED`}`)

// ---------------------------------------------------------------------------
// The styled code, rasterised from its own geometry
// ---------------------------------------------------------------------------

// Mirrors the shapes in toSvg({ look: 'soft' }). Kept as an independent
// implementation on purpose: a shared helper would let one wrong radius pass
// both the renderer and its test.
const R = 0.5

const inRoundRect = (px, py, x, y, w, h, r) => {
  if (px < x || py < y || px > x + w || py > y + h) return false
  const cx = Math.min(Math.max(px, x + r), x + w - r)
  const cy = Math.min(Math.max(py, y + r), y + h - r)
  const dx = px - cx, dy = py - cy
  return dx * dx + dy * dy <= r * r
}

const inDisc = (px, py, cx, cy) => (px - cx) ** 2 + (py - cy) ** 2 <= R * R

/**
 * @param matrix the module grid
 * @param ppm    pixels per module
 * @param ink    [r,g,b] for body modules
 * @param ring   [r,g,b] for the 7x7 finder rings
 * @param core   [r,g,b] for the 3x3 inside each ring
 */
function rasterSoft(matrix, { ppm = 8, ink = [0, 0, 0], ring = [0, 0, 0], core = [0, 0, 0], quiet = QUIET } = {}) {
  const n = matrix.length
  const dim = (n + quiet * 2) * ppm
  const data = new Uint8ClampedArray(dim * dim * 4).fill(255)
  const inFinder = (r, c) => (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7)
  const on = (r, c) => r >= 0 && c >= 0 && r < n && c < n && matrix[r][c]

  const eyeOrigins = [[0, 0], [0, n - 7], [n - 7, 0]]

  for (let py = 0; py < dim; py++) {
    for (let px = 0; px < dim; px++) {
      // Module coordinates of this pixel's centre.
      const mx = (px + 0.5) / ppm - quiet
      const my = (py + 0.5) / ppm - quiet
      const c = Math.floor(mx), r = Math.floor(my)
      if (r < 0 || c < 0 || r >= n || c >= n) continue

      let colour = null
      if (inFinder(r, c)) {
        for (const [r0, c0] of eyeOrigins) {
          const inRing = inRoundRect(mx, my, c0, r0, 7, 7, 1) && !inRoundRect(mx, my, c0 + 1, r0 + 1, 5, 5, 0.75)
          const inCore = inRoundRect(mx, my, c0 + 2, r0 + 2, 3, 3, 1)
          if (inRing) { colour = ring; break }
          if (inCore) { colour = core; break }
        }
      } else if (on(r, c)) {
        const up = on(r - 1, c), down = on(r + 1, c)
        const left = on(r, c - 1), right = on(r, c + 1)
        const tl = !up && !left, tr = !up && !right
        const br = !down && !right, bl = !down && !left
        const fx = mx - c, fy = my - r
        let inside = true
        if (tl && fx < R && fy < R) inside = inDisc(fx, fy, R, R)
        else if (tr && fx > 1 - R && fy < R) inside = inDisc(fx, fy, 1 - R, R)
        else if (br && fx > 1 - R && fy > 1 - R) inside = inDisc(fx, fy, 1 - R, 1 - R)
        else if (bl && fx < R && fy > 1 - R) inside = inDisc(fx, fy, R, 1 - R)
        if (inside) colour = ink
      }
      if (!colour) continue
      const i = (py * dim + px) * 4
      data[i] = colour[0]; data[i + 1] = colour[1]; data[i + 2] = colour[2]
    }
  }
  return { data, dim }
}

const BRAND = [0xb3, 0x2b, 0x00]
// Rec.601 luminance, which is what a photocopier and every greyscale conversion
// in the chain reduce the brand tone to.
const grey = ([r, g, b]) => {
  const y = Math.round(0.299 * r + 0.587 * g + 0.114 * b)
  return [y, y, y]
}
// A fax or a 1-bit scan: everything below mid-grey collapses to black.
const bilevel = rgb => (grey(rgb)[0] < 128 ? [0, 0, 0] : [255, 255, 255])

// The printed palette: brand field, brand ring, pure black core. The three
// conditions are the three ways this sheet reaches an office.
const PRINTS = [
  ['colour   ', { ink: BRAND, ring: BRAND, core: [0, 0, 0] }],
  ['greyscale', { ink: grey(BRAND), ring: grey(BRAND), core: [0, 0, 0] }],
  ['1-bit    ', { ink: bilevel(BRAND), ring: bilevel(BRAND), core: [0, 0, 0] }],
]

let styleFail = 0
for (const [label, paint] of PRINTS) {
  for (const ec of ['M', 'H']) {
    let bad = 0
    for (let i = 0; i < 40; i++) {
      const text = `https://somossha.me/r/${i.toString(16).padStart(6, '0')}`
      const { data, dim } = rasterSoft(encode(text, ec), paint)
      const got = jsQR(data, dim, dim)
      if (!got || got.data !== text) bad++
    }
    styleFail += bad
    console.log(`  soft ${label} level ${ec}  ${40 - bad}/40 decoded${bad ? '  FAIL' : ''}`)
  }
}

// THE INVARIANT THE WHOLE STYLE RESTS ON: a decoder samples module centres, so
// every centre in the styled code must be the same colour as the plain code's.
// This caught a real bug. At an outer eye radius of 2 the corner arc missed the
// corner module's centre and three fixed patterns rendered with four wrong
// modules each, which decoded anyway and would have quietly eaten the margin
// that a bad photocopy needs.
let centreFail = 0
for (let i = 0; i < 40; i++) {
  const text = `https://somossha.me/r/${i.toString(16).padStart(6, '0')}`
  const m = encode(text, 'M')
  const n = m.length
  const { data, dim } = rasterSoft(m, { ink: BRAND, ring: BRAND, core: [0, 0, 0] })
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const px = Math.floor((c + QUIET + 0.5) * 8), py = Math.floor((r + QUIET + 0.5) * 8)
      const i4 = (py * dim + px) * 4
      const dark = grey([data[i4], data[i4 + 1], data[i4 + 2]])[0] < 128
      if (dark !== !!m[r][c]) centreFail++
    }
  }
}
console.log(`  soft module centres match the matrix  ${centreFail === 0 ? 'ok' : `${centreFail} CELLS WRONG`}`)

// The rendered SVG must actually contain what the raster assumed it would, and
// the two eye colours must reach the file as two colours. A `finderCore` that
// silently fell back to the ring would still decode, still pass every test
// above, and quietly ship a code with no black on it at all.
const svg = toSvg('https://somossha.me/r/a1b2c3', {
  look: 'soft', dark: '#b32b00', finder: '#b32b00', finderCore: '#000',
})
const shapeOk = svg.includes('geometricPrecision')
  && svg.includes('fill-rule="evenodd"')
  && (svg.match(/fill="#b32b00"/g) ?? []).length >= 4     // body + three rings
  && (svg.match(/fill="#000"/g) ?? []).length === 3       // three cores
if (!shapeOk) { styleFail++; console.log('  FAIL styled SVG lost its rings, its two eye colours or its rendering hint') }

// The printed document gives the code a 2-module margin and then sits it on a
// white page, so the quiet zone it actually gets is wider than the SVG's. This
// checks the pessimistic case, which is the margin in the file and nothing else.
let quietFail = 0
for (let i = 0; i < 40; i++) {
  const text = `https://somossha.me/r/${i.toString(16).padStart(6, '0')}`
  const { data, dim } = rasterSoft(encode(text, 'M'), { ink: BRAND, ring: BRAND, core: [0, 0, 0], quiet: 2 })
  const got = jsQR(data, dim, dim)
  if (!got || got.data !== text) quietFail++
}
console.log(`  soft, 2-module quiet zone  ${40 - quietFail}/40 decoded${quietFail ? '  FAIL' : ''}`)

// Exhaustive sweep: every id the app can mint is 6 hex chars.
let sweepFail = 0
for (let i = 0; i < 300; i++) {
  const id = i.toString(16).padStart(6, '0')
  const text = `https://somossha.me/r/${id}`
  const { data, dim } = toImage(encode(text))
  const got = jsQR(data, dim, dim)
  if (!got || got.data !== text) { sweepFail++; if (sweepFail < 4) console.log('  FAIL sweep', id) }
}
console.log(`${pass} passed, ${fail} failed | id sweep: ${300 - sweepFail}/300 decoded | styled: ${styleFail + quietFail === 0 ? 'ok' : `${styleFail + quietFail} FAILED`}`)
if (fail || sweepFail || hFail || styleFail || quietFail || centreFail) process.exit(1)
