/**
 * QR encoder, byte mode, error-correction levels M and H, versions 1–6.
 *
 * Written out rather than pulled in because it runs server-side (so bundle size
 * is not the argument), it is a closed, testable algorithm, and the output goes
 * onto a document someone may hand to a government office. The round-trip test
 * in scripts/qr-verify.mjs decodes every generated code with an independent
 * decoder; a table typo here produces a code that silently will not scan, and
 * that must fail in CI rather than in someone's hand.
 *
 * Scope is capped at version 6 (108 data bytes at level M, 60 at H) on purpose. The
 * payload is always a short URL like https://somossha.me/r/a1b2c3, and versions
 * 7+ would drag in the version-information block and its own BCH encoder for no
 * benefit. encode() throws rather than truncating if the payload does not fit.
 */

type Version = 1 | 2 | 3 | 4 | 5 | 6

/**
 * Error-correction level.
 *
 * M (15%) is the default and the right choice for a plain code: it is the
 * smallest symbol that survives a photocopier.
 *
 * H (30%) exists for one reason, which is that the styled code carries the
 * brand letter in its middle. An emblem is not damage the encoder knows about,
 * it is modules simply not printed, and the only thing that makes that safe is
 * spare parity. A 7x7 knockout in a version 4 symbol is about seven codewords
 * of the hundred, spread across four interleaved blocks by the standard's own
 * interleaving, so roughly two per block against the eight per block H can
 * repair. That margin is what lets the code survive the emblem AND a bad
 * photocopy at the same time, which is the case that actually matters.
 */
export type Ec = 'M' | 'H'

/** [total codewords, EC codewords per block, data codewords per block…]. */
const SPEC: Record<Ec, Record<Version, { total: number; ecPerBlock: number; blocks: number[] }>> = {
  M: {
    1: { total:  26, ecPerBlock: 10, blocks: [16] },
    2: { total:  44, ecPerBlock: 16, blocks: [28] },
    3: { total:  70, ecPerBlock: 26, blocks: [44] },
    4: { total: 100, ecPerBlock: 18, blocks: [32, 32] },
    5: { total: 134, ecPerBlock: 24, blocks: [43, 43] },
    6: { total: 172, ecPerBlock: 16, blocks: [27, 27, 27, 27] },
  },
  H: {
    1: { total:  26, ecPerBlock: 17, blocks: [9] },
    2: { total:  44, ecPerBlock: 28, blocks: [16] },
    3: { total:  70, ecPerBlock: 22, blocks: [13, 13] },
    4: { total: 100, ecPerBlock: 16, blocks: [9, 9, 9, 9] },
    5: { total: 134, ecPerBlock: 22, blocks: [11, 11, 12, 12] },
    6: { total: 172, ecPerBlock: 28, blocks: [15, 15, 15, 15] },
  },
}

/** Centre coordinates of alignment patterns. Version 1 has none. */
const ALIGN: Record<Version, number[]> = {
  1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34],
}

/** Remainder bits appended after the interleaved codewords. */
const REMAINDER: Record<Version, number> = { 1: 0, 2: 7, 3: 7, 4: 7, 5: 7, 6: 7 }

const sizeOf = (v: Version) => 17 + 4 * v

// ---------------------------------------------------------------------------
// GF(256) with the QR primitive polynomial 0x11D.
// ---------------------------------------------------------------------------

const EXP = new Uint8Array(512)
const LOG = new Uint8Array(256)
;(() => {
  let x = 1
  for (let i = 0; i < 255; i++) {
    EXP[i] = x
    LOG[x] = i
    x <<= 1
    if (x & 0x100) x ^= 0x11d
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255]
})()

const gfMul = (a: number, b: number): number =>
  a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]]

/** Generator polynomial for `degree` EC codewords. */
function generator(degree: number): Uint8Array {
  let poly = new Uint8Array([1])
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1)
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j]
      next[j + 1] ^= gfMul(poly[j], EXP[i])
    }
    poly = next
  }
  return poly
}

/** Reed–Solomon remainder, the EC codewords for one block. */
function ecCodewords(data: Uint8Array, count: number): Uint8Array {
  const gen = generator(count)
  const rem = new Uint8Array(count)
  for (const byte of data) {
    const factor = byte ^ rem[0]
    rem.copyWithin(0, 1)
    rem[count - 1] = 0
    for (let i = 0; i < count; i++) rem[i] ^= gfMul(gen[i + 1], factor)
  }
  return rem
}

// ---------------------------------------------------------------------------
// Bit stream
// ---------------------------------------------------------------------------

class Bits {
  readonly bits: number[] = []
  push(value: number, length: number) {
    for (let i = length - 1; i >= 0; i--) this.bits.push((value >>> i) & 1)
  }
  get length() { return this.bits.length }
}

function chooseVersion(byteLen: number, ec: Ec): Version {
  for (const v of [1, 2, 3, 4, 5, 6] as Version[]) {
    const capacity = SPEC[ec][v].blocks.reduce((a, b) => a + b, 0)
    // 4 bits mode + 8 bits length (byte mode, versions 1–9)
    if (byteLen + 2 <= capacity) return v
  }
  throw new Error(`QR payload too long for version 6 at level ${ec}: ${byteLen} bytes`)
}

// ---------------------------------------------------------------------------
// Matrix
// ---------------------------------------------------------------------------

type Grid = { m: (0 | 1)[][]; reserved: boolean[][]; size: number }

function blankGrid(size: number): Grid {
  return {
    size,
    m: Array.from({ length: size }, () => new Array<0 | 1>(size).fill(0)),
    reserved: Array.from({ length: size }, () => new Array<boolean>(size).fill(false)),
  }
}

function setF(g: Grid, r: number, c: number, v: 0 | 1) {
  g.m[r][c] = v
  g.reserved[r][c] = true
}

function placeFinder(g: Grid, row: number, col: number) {
  for (let r = -1; r <= 7; r++) {
    for (let c = -1; c <= 7; c++) {
      const rr = row + r, cc = col + c
      if (rr < 0 || cc < 0 || rr >= g.size || cc >= g.size) continue
      const inRing = (r >= 0 && r <= 6 && (c === 0 || c === 6)) ||
                     (c >= 0 && c <= 6 && (r === 0 || r === 6))
      const inCore = r >= 2 && r <= 4 && c >= 2 && c <= 4
      setF(g, rr, cc, inRing || inCore ? 1 : 0)
    }
  }
}

function placeAlignment(g: Grid, v: Version) {
  const centres = ALIGN[v]
  for (const r of centres) {
    for (const c of centres) {
      // Skip the three positions that collide with the finder patterns.
      if ((r <= 8 && c <= 8) || (r <= 8 && c >= g.size - 9) || (r >= g.size - 9 && c <= 8)) continue
      for (let dr = -2; dr <= 2; dr++)
        for (let dc = -2; dc <= 2; dc++)
          setF(g, r + dr, c + dc,
            Math.max(Math.abs(dr), Math.abs(dc)) !== 1 ? 1 : 0)
    }
  }
}

function placeTiming(g: Grid) {
  for (let i = 8; i < g.size - 8; i++) {
    const v: 0 | 1 = i % 2 === 0 ? 1 : 0
    setF(g, 6, i, v)
    setF(g, i, 6, v)
  }
}

function reserveFormat(g: Grid, v: Version) {
  for (let i = 0; i <= 8; i++) {
    if (i !== 6) { g.reserved[8][i] = true; g.reserved[i][8] = true }
  }
  for (let i = 0; i < 8; i++) {
    g.reserved[8][g.size - 1 - i] = true
    g.reserved[g.size - 1 - i][8] = true
  }
  setF(g, 4 * v + 9, 8, 1)   // the always-dark module
}

/** Zigzag placement, two columns at a time, right to left, skipping column 6. */
function placeData(g: Grid, bits: number[]) {
  let i = 0
  let upward = true
  for (let right = g.size - 1; right > 0; right -= 2) {
    if (right === 6) right = 5      // the vertical timing column is not a data column
    for (let step = 0; step < g.size; step++) {
      const row = upward ? g.size - 1 - step : step
      for (const col of [right, right - 1]) {
        if (g.reserved[row][col]) continue
        g.m[row][col] = (i < bits.length ? bits[i] : 0) as 0 | 1
        i++
      }
    }
    upward = !upward
  }
}

const MASKS: ((r: number, c: number) => boolean)[] = [
  (r, c) => (r + c) % 2 === 0,
  (r) => r % 2 === 0,
  (_r, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
  (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
]

function applyMask(g: Grid, mask: number): Grid {
  const out: Grid = {
    size: g.size,
    m: g.m.map(row => [...row]),
    reserved: g.reserved.map(row => [...row]),
  }
  for (let r = 0; r < g.size; r++)
    for (let c = 0; c < g.size; c++)
      if (!g.reserved[r][c] && MASKS[mask](r, c))
        out.m[r][c] = (out.m[r][c] ^ 1) as 0 | 1
  return out
}

/** The four penalty rules from ISO/IEC 18004 §8.8.2. Lower is better. */
function penalty(g: Grid): number {
  const n = g.size
  let score = 0

  // Rule 1: runs of five or more same-colour modules in a row or column.
  for (const transpose of [false, true]) {
    for (let a = 0; a < n; a++) {
      let run = 1
      for (let b = 1; b < n; b++) {
        const cur  = transpose ? g.m[b][a] : g.m[a][b]
        const prev = transpose ? g.m[b - 1][a] : g.m[a][b - 1]
        if (cur === prev) { run++ } else { if (run >= 5) score += run - 2; run = 1 }
      }
      if (run >= 5) score += run - 2
    }
  }

  // Rule 2: 2x2 blocks of one colour.
  for (let r = 0; r < n - 1; r++)
    for (let c = 0; c < n - 1; c++) {
      const v = g.m[r][c]
      if (v === g.m[r][c + 1] && v === g.m[r + 1][c] && v === g.m[r + 1][c + 1]) score += 3
    }

  // Rule 3: the 1:1:3:1:1 finder-lookalike, with four light modules either side.
  const P1 = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0]
  const P2 = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1]
  for (const transpose of [false, true]) {
    for (let a = 0; a < n; a++) {
      for (let b = 0; b + 11 <= n; b++) {
        let m1 = true, m2 = true
        for (let k = 0; k < 11; k++) {
          const v = transpose ? g.m[b + k][a] : g.m[a][b + k]
          if (v !== P1[k]) m1 = false
          if (v !== P2[k]) m2 = false
        }
        if (m1 || m2) score += 40
      }
    }
  }

  // Rule 4: deviation from an even split of dark and light.
  let dark = 0
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) dark += g.m[r][c]
  const ratio = (dark * 100) / (n * n)
  score += Math.floor(Math.abs(ratio - 50) / 5) * 10

  return score
}

/**
 * Format information: 5 data bits → BCH(15,5), XOR 0x5412.
 *
 * The two EC-level bits are NOT the level's rank: the standard numbers them
 * L=01, M=00, Q=11, H=10, so H is 0b10 and not 0b11. Getting this wrong yields
 * a symbol with a flawless matrix that every decoder reads as the wrong level
 * and then fails to correct.
 */
const EC_BITS: Record<Ec, number> = { M: 0b00, H: 0b10 }

function formatBits(mask: number, ec: Ec): number {
  const data = (EC_BITS[ec] << 3) | mask
  let rem = data << 10
  for (let i = 14; i >= 10; i--) if ((rem >>> i) & 1) rem ^= 0b10100110111 << (i - 10)
  return ((data << 10) | rem) ^ 0b101010000010010
}

function placeFormat(g: Grid, mask: number, ec: Ec) {
  const bits = formatBits(mask, ec)
  const bit = (i: number): 0 | 1 => ((bits >>> i) & 1) as 0 | 1
  // Indices below are [row][col]. The spec states this placement as (x, y),
  // which is the opposite order, transposing it here produces a code with
  // perfect finder patterns that no decoder will read.
  //
  // Copy 1: down the left of the top-left finder, then along the top.
  for (let i = 0; i <= 5; i++) g.m[i][8] = bit(i)
  g.m[7][8] = bit(6)
  g.m[8][8] = bit(7)
  g.m[8][7] = bit(8)
  for (let i = 9; i <= 14; i++) g.m[8][14 - i] = bit(i)
  // Copy 2: bits 0–7 along row 8 at the right, bits 8–14 down column 8 at the
  // bottom. That vertical run stops one module short of the dark module at
  // (size-8, 8), which must survive, writing over it invalidates the code.
  for (let i = 0; i <= 7; i++) g.m[8][g.size - 1 - i] = bit(i)
  for (let i = 8; i <= 14; i++) g.m[g.size - 15 + i][8] = bit(i)
  g.m[g.size - 8][8] = 1
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/** Encode `text` and return the module matrix, true means a dark module. */
export function encode(text: string, ec: Ec = 'M'): boolean[][] {
  const data = new TextEncoder().encode(text)
  const version = chooseVersion(data.length, ec)
  const spec = SPEC[ec][version]
  const dataCapacity = spec.blocks.reduce((a, b) => a + b, 0)

  // --- bit stream ---
  const bs = new Bits()
  bs.push(0b0100, 4)          // byte mode
  bs.push(data.length, 8)     // count, 8 bits for versions 1–9
  for (const b of data) bs.push(b, 8)
  const capacityBits = dataCapacity * 8
  bs.push(0, Math.min(4, capacityBits - bs.length))          // terminator
  while (bs.length % 8 !== 0) bs.push(0, 1)                  // to a byte boundary
  const words: number[] = []
  for (let i = 0; i < bs.length; i += 8)
    words.push(bs.bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0))
  for (let i = 0; words.length < dataCapacity; i++)
    words.push(i % 2 === 0 ? 0xec : 0x11)                    // pad codewords

  // --- split into blocks, RS-encode each ---
  const dataBlocks: Uint8Array[] = []
  const ecBlocks: Uint8Array[] = []
  let offset = 0
  for (const len of spec.blocks) {
    const block = Uint8Array.from(words.slice(offset, offset + len))
    offset += len
    dataBlocks.push(block)
    ecBlocks.push(ecCodewords(block, spec.ecPerBlock))
  }

  // --- interleave ---
  const out: number[] = []
  const maxData = Math.max(...spec.blocks)
  for (let i = 0; i < maxData; i++)
    for (const b of dataBlocks) if (i < b.length) out.push(b[i])
  for (let i = 0; i < spec.ecPerBlock; i++)
    for (const b of ecBlocks) out.push(b[i])

  const bits: number[] = []
  for (const w of out) for (let i = 7; i >= 0; i--) bits.push((w >>> i) & 1)
  for (let i = 0; i < REMAINDER[version]; i++) bits.push(0)

  // --- matrix ---
  const size = sizeOf(version)
  const g = blankGrid(size)
  placeFinder(g, 0, 0)
  placeFinder(g, 0, size - 7)
  placeFinder(g, size - 7, 0)
  placeAlignment(g, version)
  placeTiming(g)
  reserveFormat(g, version)
  placeData(g, bits)

  // --- pick the mask with the lowest penalty ---
  let best: Grid | null = null
  let bestScore = Infinity
  let bestMask = 0
  for (let mask = 0; mask < 8; mask++) {
    const cand = applyMask(g, mask)
    placeFormat(cand, mask, ec)
    const p = penalty(cand)
    if (p < bestScore) { bestScore = p; best = cand; bestMask = mask }
  }
  if (!best) throw new Error('QR: no mask selected')
  placeFormat(best, bestMask, ec)

  return best.m.map(row => row.map(v => v === 1))
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

/** The darkest tone in the brand ramp. Brand family, and it still scans. */
export const QR_BRAND = '#b32b00'

/**
 * How the modules are drawn. `square` is the plain code and the default.
 *
 * `soft` is the house style: every module is a rounded shape that fuses with
 * its orthogonal neighbours, so a run reads as one stroke and a lone module
 * reads as a dot, and the three finder patterns are drawn as sculpted rings
 * rather than as stacks of squares.
 *
 * WHY THIS IS SAFE, and it is not a matter of taste. A decoder does not measure
 * ink, it samples the CENTRE of each module cell and asks whether that point is
 * dark. The corner radius here is capped at half a module and a corner is only
 * rounded when both of its edge neighbours are light, so no curve ever crosses
 * a cell centre and no cell centre changes colour. The soft code and the square
 * code binarise to exactly the same matrix; scripts/qr-verify.mjs proves it by
 * rasterising the rendered SVG and decoding the pixels.
 *
 * The finder rings keep the ratio too. Rounding only bites at the corners, so
 * the horizontal and vertical lines through an eye's centre still cross
 * 1:1:3:1:1 dark and light, which is the run a scanner hunts for before it has
 * decoded anything at all.
 */
export type QrLook = 'square' | 'soft'

/** Half a module: an isolated dark module becomes a circle, a run becomes a
 *  stroke with round caps. Never more, or a curve would reach a cell centre. */
const R = 0.5

/** Rounded rectangle, used for the finder rings and their cores. */
const roundRect = (x: number, y: number, w: number, h: number, r: number): string =>
  `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}` +
  `V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}` +
  `H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}` +
  `V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`

/**
 * Render as an SVG string. One `<path>` for all body modules keeps the markup
 * small enough to inline in a print stylesheet without a network request.
 *
 * `dark` is the module colour and `light` the quiet zone.
 *
 * COLOUR IS A SCANNING DECISION, not a decorative one. These codes are printed,
 * carried into an office and often photocopied in greyscale, and a scanner needs
 * luminance contrast rather than hue. The brand orange #ff3d00 is only about
 * 3.6:1 against white and degrades badly on a photocopier; the darkest tone in
 * the brand ramp, #b32b00, is about 6.6:1 and reads as the same family. If a
 * lighter brand tone is ever wanted here, test a photocopy first.
 *
 * THE GREYSCALE CASE IS THE ONE THAT DECIDES THE PALETTE. Half the offices this
 * document will be handed to will photocopy it in black and white, and every
 * colour here has to survive that conversion, not just look right on a screen.
 * #b32b00 flattens to about 38% grey, which is unambiguously dark against
 * paper; the finders and the emblem are true black, so the two features a
 * scanner depends on most are the two that lose nothing at all.
 */
export function toSvg(
  text: string,
  opts: {
    margin?: number; size?: number; dark?: string; light?: string
    /**
     * Colour for the three FINDER PATTERNS, the 7x7 squares in the corners, when
     * it should differ from the rest of the code.
     *
     * Those three squares are what a scanner locates the symbol by, before it
     * has decoded anything: it hunts for the 1:1:3:1:1 dark-light run that only
     * they produce. They are therefore the part of a QR whose contrast is worth
     * spending, and the part where a brand colour costs the most. Painting the
     * body in brand and the finders in black keeps the mark and keeps the
     * anchor, which is why this is split out rather than a single `dark`.
     *
     * Omit it and the whole code is drawn in `dark`, as before.
     */
    finder?: string
    /** Module shape. See QrLook. Defaults to the plain square code. */
    look?: QrLook
    /**
     * One character set in the middle of the code, in a 7x7 clearing.
     *
     * This is the mark, and the reason to have a house QR style at all: a code
     * on a wall in Brahmanbaria should be recognisable as this ledger's from
     * across a room, before anyone has scanned anything. স is the first letter
     * of সমস্যা.
     *
     * It forces level H. The clearing is not error correction working as
     * intended, it is roughly seven codewords that were never printed, and only
     * H has the parity to spare for that AND for a bad photocopy on top of it.
     *
     * No font-family is set on it, deliberately: the SVG is inlined into the
     * page, so the text inherits Noto Sans Bengali from the document, and
     * naming a font here would be a second place to keep that in step.
     */
    emblem?: string
    /** Colour of `emblem`. Defaults to the finder colour, then to `dark`. */
    emblemFill?: string
    /** Error-correction level. Forced to H when there is an emblem. */
    ec?: Ec
  } = {},
): string {
  const look = opts.look ?? 'square'
  const emblem = opts.emblem?.trim() || null
  const ec: Ec = emblem ? 'H' : (opts.ec ?? 'M')

  const m = encode(text, ec)
  const margin = opts.margin ?? 4
  const dark = opts.dark ?? '#000'
  const light = opts.light ?? '#fff'
  const eyeFill = opts.finder ?? dark
  const n = m.length
  const dim = n + margin * 2

  // The three finder patterns, top-left, top-right and bottom-left. There is
  // deliberately none at bottom-right: its absence is how a scanner works out
  // the symbol's rotation.
  const inFinder = (r: number, c: number): boolean =>
    (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7)

  // The clearing for the emblem. n is always odd, so there is a true centre
  // module and the 7x7 sits symmetrically around it. It misses the timing lines
  // (row and column 6) and every alignment pattern at these versions.
  const mid = (n - 1) / 2
  const inEmblem = (r: number, c: number): boolean =>
    emblem !== null && Math.abs(r - mid) <= 3 && Math.abs(c - mid) <= 3

  /** Dark, and actually drawn: the emblem clearing counts as light for the
   *  purpose of deciding which corners of its neighbours get rounded. */
  const on = (r: number, c: number): boolean =>
    r >= 0 && c >= 0 && r < n && c < n && m[r][c] && !inEmblem(r, c)

  /** One module as a shape whose curves never reach the cell centre. */
  function cell(r: number, c: number): string {
    const x = c + margin, y = r + margin
    if (look === 'square') return `M${x} ${y}h1v1h-1z`

    const up = on(r - 1, c), down = on(r + 1, c)
    const left = on(r, c - 1), right = on(r, c + 1)
    const tl = !up && !left, tr = !up && !right
    const br = !down && !right, bl = !down && !left

    const d = [`M${x + (tl ? R : 0)} ${y}`, `L${x + 1 - (tr ? R : 0)} ${y}`]
    if (tr) d.push(`A${R} ${R} 0 0 1 ${x + 1} ${y + R}`)
    d.push(`L${x + 1} ${y + 1 - (br ? R : 0)}`)
    if (br) d.push(`A${R} ${R} 0 0 1 ${x + 1 - R} ${y + 1}`)
    d.push(`L${x + (bl ? R : 0)} ${y + 1}`)
    if (bl) d.push(`A${R} ${R} 0 0 1 ${x} ${y + 1 - R}`)
    d.push(`L${x} ${y + (tl ? R : 0)}`)
    if (tl) d.push(`A${R} ${R} 0 0 1 ${x + R} ${y}`)
    return d.join('') + 'Z'
  }

  // In the soft look the eyes are drawn as whole rings, so their modules are
  // skipped here rather than painted twice.
  const eyesAreShapes = look === 'soft'

  let body = ''
  let eyes = ''
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (!m[r][c] || inEmblem(r, c)) continue
      if (inFinder(r, c)) {
        if (eyesAreShapes) continue
        if (opts.finder) { eyes += cell(r, c); continue }
      }
      body += cell(r, c)
    }
  }

  if (eyesAreShapes) {
    for (const [r0, c0] of [[0, 0], [0, n - 7], [n - 7, 0]]) {
      const x = c0 + margin, y = r0 + margin
      // Ring: a 7x7 rounded square with a 5x5 rounded square cut out of it, so
      // the wall stays exactly one module thick at every point on the two
      // centre lines. Core: the 3x3, rounded to match.
      //
      // THE OUTER RADIUS IS MEASURED, NOT CHOSEN. A corner arc of radius rr is
      // centred rr in from each edge, so it clears the corner MODULE's centre
      // only while sqrt(2)·(rr − 0.5) ≤ rr, which caps rr at about 1.71. The
      // first version of this used 2 and the three eyes each rendered four
      // modules the encoder calls dark as light: a fixed pattern quietly not
      // matching its own specification. 1.5 fixed that on paper and still
      // failed in practice, because it leaves 0.09 of a module of slack and a
      // rasteriser sampling at a pixel centre rather than a module centre eats
      // more than that. 1 leaves 0.29, which survives any resolution a printer
      // or a phone camera will produce.
      eyes += `<path d="${roundRect(x, y, 7, 7, 1)}${roundRect(x + 1, y + 1, 5, 5, 0.75)}" fill-rule="evenodd" fill="${eyeFill}"/>`
      eyes += `<path d="${roundRect(x + 2, y + 2, 3, 3, 1)}" fill="${eyeFill}"/>`
    }
  } else if (eyes) {
    eyes = `<path d="${eyes}" fill="${opts.finder}"/>`
  }

  // crispEdges switches antialiasing off, which is exactly right for a grid of
  // squares and exactly wrong for curves: it would render every rounded corner
  // as a staircase.
  const rendering = look === 'soft' ? 'geometricPrecision' : 'crispEdges'
  const px = opts.size ? ` width="${opts.size}" height="${opts.size}"` : ''

  const mark = emblem
    ? `<text x="${margin + mid + 0.5}" y="${margin + mid + 0.5}" text-anchor="middle" ` +
      `dominant-baseline="central" font-size="5" font-weight="700" ` +
      `fill="${opts.emblemFill ?? eyeFill}">${emblem}</text>`
    : ''

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dim} ${dim}"${px} ` +
    `shape-rendering="${rendering}" role="img" aria-label="QR">` +
    `<rect width="${dim}" height="${dim}" fill="${light}"/>` +
    `<path d="${body}" fill="${dark}"/>${eyes}${mark}</svg>`
}
