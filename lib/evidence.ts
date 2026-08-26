import { createHash, randomUUID } from 'node:crypto'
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
 * A watermark, burned into the pixels.
 *
 * This is the honest answer to "stop people copying our evidence". A copy cannot
 * be prevented, so the goal is that every copy carries its origin and can be
 * checked against the ledger. Combined with the sha256 stored alongside, an
 * altered version is provably not the file we published.
 */
function watermark(width: number, height: number, reportId: string): Buffer {
  const pad = Math.max(10, Math.round(width * 0.015))
  const size = Math.max(13, Math.round(width * 0.022))
  const text = `somossha.me / ${reportId}`
  const boxW = Math.round(text.length * size * 0.56) + pad * 2
  const boxH = size + pad
  return Buffer.from(
    `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
       <rect x="${width - boxW - pad}" y="${height - boxH - pad}" width="${boxW}" height="${boxH}"
             rx="${Math.round(boxH / 4)}" fill="#000000" fill-opacity="0.45"/>
       <text x="${width - boxW / 2 - pad}" y="${height - boxH / 2 - pad + size * 0.36}"
             text-anchor="middle" font-family="Helvetica,Arial,sans-serif"
             font-size="${size}" fill="#ffffff" fill-opacity="0.92">${text}</text>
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

    const full = await sharp(flat)
      .composite([{ input: watermark(w, h, reportId), top: 0, left: 0 }])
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
