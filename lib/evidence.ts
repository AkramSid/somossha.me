import { createHash, randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
// cwd and env are imported rather than reached for through the global, because
// this module exports a function called process() and that name shadows the
// global inside it. process.cwd() here is a TypeError, not a path.
import { cwd, env } from 'node:process'
import sharp from 'sharp'
import { admin } from './db-admin'

/**
 * Evidence processing. SERVER ONLY.
 *
 * Nothing the browser says about a file is trusted. The declared MIME type is
 * ignored in favour of the magic bytes, and every image is decoded and
 * re-encoded rather than stored as received. Re-encoding is the security
 * control, not the compression: it drops EXIF, ICC, XMP and any polyglot
 * payload hidden in a container the browser would happily execute.
 *
 * EXIF removal is a SAFETY requirement here, not housekeeping. A phone photo of
 * a land office carries GPS coordinates and a capture timestamp. Publishing that
 * would locate the person who took it, which is the exact harm this project's
 * anonymity design exists to prevent. sharp drops metadata on re-encode unless
 * withMetadata() is called; it is never called.
 */

const BUCKET = 'evidence'

export const MAX_BYTES = 12 * 1024 * 1024
export const MAX_PER_REPORT = 12
/** Long edge of the stored image. Full HD is the ceiling: it is enough to read a
 *  receipt or a signboard, and beyond it we are paying to store camera noise. */
const FULL_EDGE = 1920
const THUMB_EDGE = 480

export type Processed = {
  kind: 'image' | 'document'
  path: string
  thumbPath: string | null
  mime: string
  bytes: number
  width: number | null
  height: number | null
  sha256: string
}

export type ProcessError = { error: string }

/** Magic-byte sniffing. The Content-Type header is attacker-controlled. */
function sniff(buf: Buffer): 'jpeg' | 'png' | 'webp' | 'heic' | 'pdf' | null {
  if (buf.length < 12) return null
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpeg'
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png'
  if (buf.subarray(0, 4).toString('latin1') === 'RIFF' && buf.subarray(8, 12).toString('latin1') === 'WEBP') return 'webp'
  if (buf.subarray(4, 8).toString('latin1') === 'ftyp') {
    const brand = buf.subarray(8, 12).toString('latin1')
    if (brand.startsWith('hei') || brand.startsWith('mif') || brand.startsWith('avif')) return 'heic'
  }
  if (buf.subarray(0, 5).toString('latin1') === '%PDF-') return 'pdf'
  return null
}

/**
 * Fonts, and why one is committed to this repository.
 *
 * Vercel's serverless runtime carries no font files. sharp brings its own
 * fontconfig, pango, harfbuzz and freetype, so text rendering runs and reports
 * no error, but with nothing on disk to render in, every glyph falls back to
 * .notdef and the watermark burns in as a row of tofu boxes. It did exactly
 * that, silently, on every image uploaded through production before this change,
 * and those images cannot be repaired because only the processed copy is stored.
 *
 * So a font ships with the code, and a fontconfig file points at it. The
 * rejected alternative was converting the text to vector outlines in JS
 * (opentype.js) and emitting <path> instead of <text>, which takes fontconfig
 * out of the runtime altogether. It is the more robust design and it costs a
 * dependency, a glyph layout implementation and a second way for the mark to be
 * drawn. Not worth it for one line of ASCII.
 *
 * fonts.conf is written at first use rather than committed, because <dir> wants
 * an absolute path and the absolute path is only known at runtime.
 */
const FONT_FAMILY = 'Noto Sans'
const FONT_DIR = join(cwd(), 'assets', 'fonts')
const FONT_FILE = join(FONT_DIR, 'NotoSans-ascii.ttf')

function xmlText(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

let fontsLoaded = false

/** Point fontconfig at the bundled directory, once. The cache directory has to
 *  be somewhere writable, and /tmp is the only writable path on Lambda. */
function loadFonts(): void {
  if (fontsLoaded) return
  fontsLoaded = true
  try {
    if (!existsSync(FONT_FILE)) return
    const dir = join(tmpdir(), 'somossha-fontconfig')
    mkdirSync(dir, { recursive: true })
    writeFileSync(
      join(dir, 'fonts.conf'),
      `<?xml version="1.0"?>
<!DOCTYPE fontconfig SYSTEM "fonts.dtd">
<fontconfig>
  <dir>${xmlText(FONT_DIR)}</dir>
  <cachedir>${xmlText(join(tmpdir(), 'somossha-fontcache'))}</cachedir>
</fontconfig>
`,
    )
    // fontconfig reads both on its first load, which has not happened yet
    // because nothing has asked libvips to draw text.
    env.FONTCONFIG_PATH = dir
    env.FONTCONFIG_FILE = join(dir, 'fonts.conf')
  } catch {
    // Leave the renderer alone and let the self-check below decide.
  }
}

/**
 * Does text actually come out?
 *
 * Checking that the font file exists is not the same as checking that a glyph
 * was drawn, and the bug this replaces looked healthy at every level except the
 * pixels. So the check is on the pixels: draw an 'i' and an 'm' at one size and
 * weigh the ink. Every .notdef box is the same box, so under tofu the two land
 * within a hair of each other, while any real font draws an 'm' several times
 * heavier than an 'i'. Two 64px renders, once per cold start.
 */
async function inkOf(ch: string): Promise<number> {
  const svg =
    `<svg width="64" height="64" xmlns="http://www.w3.org/2000/svg">` +
    `<text x="6" y="46" font-family="${FONT_FAMILY}" font-size="40" fill="#000000">${ch}</text></svg>`
  const raw = await sharp(Buffer.from(svg))
    .flatten({ background: '#ffffff' })
    .greyscale()
    .raw()
    .toBuffer()
  let dark = 0
  for (const v of raw) if (v < 128) dark++
  return dark
}

let textCheck: Promise<boolean> | null = null

/** Exported for scripts/watermark-verify.mjs, which is what makes this checkable
 *  before a deploy rather than after one. */
export function watermarkAvailable(): Promise<boolean> {
  if (!textCheck) {
    loadFonts()
    textCheck = (async () => {
      try {
        const [i, m] = await Promise.all([inkOf('i'), inkOf('m')])
        const ok = i > 0 && m > i * 1.8
        if (!ok) {
          console.error(
            `[evidence] text rendering is broken: ink(i)=${i} ink(m)=${m}. ` +
              `Expected a font at ${FONT_FILE}. Watermarks will be skipped.`,
          )
        }
        return ok
      } catch (e) {
        console.error('[evidence] text rendering self-check threw', e)
        return false
      }
    })()
  }
  return textCheck
}

/**
 * A watermark, burned into the pixels.
 *
 * This is the honest answer to "stop people copying our evidence". A copy cannot
 * be prevented, so the goal is that every copy carries its origin and can be
 * checked against the ledger. Combined with the sha256 stored alongside, an
 * altered version is provably not the file we published.
 *
 * Returns null when text cannot be drawn. Skipping the mark is deliberate: a bar
 * of tofu boxes looks like a provenance mark from across the room while carrying
 * no provenance at all, and a reader who trusts it is worse off than one who
 * sees nothing and falls back to the published sha256.
 */
export async function watermark(width: number, height: number, reportId: string): Promise<Buffer | null> {
  if (!(await watermarkAvailable())) return null
  const pad = Math.max(10, Math.round(width * 0.015))
  const size = Math.max(13, Math.round(width * 0.022))
  // The bundled font is subset to printable ASCII, so anything outside it would
  // be tofu again. Report ids are hex, this only ever fires on a caller change.
  const text = `somossha.me / ${reportId}`.replace(/[^\x20-\x7e]/g, '')
  const boxW = Math.round(text.length * size * 0.56) + pad * 2
  const boxH = size + pad
  return Buffer.from(
    `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
       <rect x="${width - boxW - pad}" y="${height - boxH - pad}" width="${boxW}" height="${boxH}"
             rx="${Math.round(boxH / 4)}" fill="#000000" fill-opacity="0.45"/>
       <text x="${width - boxW / 2 - pad}" y="${height - boxH / 2 - pad + size * 0.36}"
             text-anchor="middle" font-family="${FONT_FAMILY}"
             font-size="${size}" fill="#ffffff" fill-opacity="0.92">${xmlText(text)}</text>
     </svg>`,
  )
}

async function put(path: string, body: Buffer, mime: string): Promise<boolean> {
  if (!admin) return false
  const { error } = await admin.storage.from(BUCKET).upload(path, body, {
    contentType: mime,
    upsert: false,
    cacheControl: '3600',
  })
  return !error
}

export async function process(
  file: Buffer,
  reportId: string,
): Promise<Processed | ProcessError> {
  if (file.length === 0) return { error: 'ফাইলটি খালি। The file is empty.' }
  if (file.length > MAX_BYTES) return { error: 'ফাইলটি ১২ মেগাবাইটের বেশি। File exceeds 12 MB.' }

  const type = sniff(file)
  if (!type) return { error: 'শুধু ছবি (JPG, PNG, WebP, HEIC) বা PDF দেওয়া যাবে। Images or PDF only.' }

  const id = randomUUID()

  // ---- PDF: stored as received, and NOT published until a human looks at it ----
  // sharp cannot rewrite a PDF, so its metadata (which can carry an author name)
  // survives. That is why evidence rows land in state 'pending': the review step
  // is the control for documents, and it must not be skipped.
  if (type === 'pdf') {
    const path = `${reportId}/${id}.pdf`
    if (!(await put(path, file, 'application/pdf'))) return { error: 'সংরক্ষণ করা যায়নি। Upload failed.' }
    return {
      kind: 'document', path, thumbPath: null, mime: 'application/pdf',
      bytes: file.length, width: null, height: null,
      sha256: createHash('sha256').update(file).digest('hex'),
    }
  }

  // ---- images ----
  try {
    // rotate() with no argument applies the EXIF orientation and then discards
    // it, so a portrait photo does not end up sideways once metadata is stripped.
    const base = sharp(file, { failOn: 'error', limitInputPixels: 100_000_000 }).rotate()
    const meta = await base.metadata()
    if (!meta.width || !meta.height) return { error: 'ছবিটি পড়া যায়নি। Could not read the image.' }

    const resized = base.resize({
      width: FULL_EDGE, height: FULL_EDGE,
      fit: 'inside', withoutEnlargement: true,
    })
    const flat = await resized.toBuffer()
    const dims = await sharp(flat).metadata()
    const w = dims.width ?? meta.width
    const h = dims.height ?? meta.height

    const stamp = await watermark(w, h, reportId)
    const marked = sharp(flat)
    const full = await (stamp ? marked.composite([{ input: stamp, top: 0, left: 0 }]) : marked)
      .webp({ quality: 82, effort: 5 })
      .toBuffer()

    const thumb = await sharp(flat)
      .resize({ width: THUMB_EDGE, height: THUMB_EDGE, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 70, effort: 5 })
      .toBuffer()

    const path = `${reportId}/${id}.webp`
    const thumbPath = `${reportId}/${id}.thumb.webp`
    if (!(await put(path, full, 'image/webp'))) return { error: 'সংরক্ষণ করা যায়নি। Upload failed.' }
    await put(thumbPath, thumb, 'image/webp')

    return {
      kind: 'image', path, thumbPath, mime: 'image/webp',
      bytes: full.length, width: w, height: h,
      // Hash of what we actually serve, so a circulating copy can be checked.
      sha256: createHash('sha256').update(full).digest('hex'),
    }
  } catch {
    return { error: 'ছবিটি প্রক্রিয়া করা যায়নি। Could not process the image.' }
  }
}

/**
 * Short-lived signed URL. Five minutes is enough to load a page and long enough
 * to survive a slow connection, while making a copied link useless almost
 * immediately. Signing per request is what keeps the bucket private.
 */
export async function signedUrl(path: string, seconds = 300): Promise<string | null> {
  if (!admin) return null
  const { data, error } = await admin.storage.from(BUCKET).createSignedUrl(path, seconds)
  return error ? null : (data?.signedUrl ?? null)
}
