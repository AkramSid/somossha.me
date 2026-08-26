import { randomUUID } from 'node:crypto'
import { admin } from './db-admin'
import { MAX_PER_REPORT, process as processFile, type Processed } from './evidence'

/**
 * Attaching processed files to a report. SERVER ONLY.
 *
 * Two callers with different trust paths:
 *
 *  - submission time (`source: 'reporter'`). The report has just been created
 *    and is still `unverified`, so the anon RLS policy correctly refuses to
 *    attach anything to it. These rows are written with the service role, from
 *    the server action that just created the report, which is the only context
 *    where the report's existence is already known.
 *
 *  - later additions (`source: 'public'`), where someone else adds evidence to a
 *    published report. Those go through the anon client so RLS is doing the
 *    checking, not us.
 *
 * Either way the row lands in state 'pending'. Nothing reaches a reader without
 * review, which is what makes accepting PDFs (whose metadata we cannot strip)
 * defensible at all.
 */

export type AttachResult = { attached: number; errors: string[] }

const ALLOWED_FIELD = 'evidence'

/** Pull the uploaded files out of a FormData, bounded. */
export function filesFrom(form: FormData): File[] {
  return form.getAll(ALLOWED_FIELD)
    .filter((v): v is File => v instanceof File && v.size > 0)
    .slice(0, MAX_PER_REPORT)
}

export async function attach(
  reportId: string,
  files: File[],
  source: 'reporter' | 'public',
  caption?: string,
): Promise<AttachResult> {
  const out: AttachResult = { attached: 0, errors: [] }
  if (!files.length) return out
  if (!admin) { out.errors.push('সংরক্ষণ সেবা নেই। Storage is unavailable.'); return out }

  const existing = await countFor(reportId)
  let budget = Math.max(0, MAX_PER_REPORT - existing)
  if (budget === 0) {
    out.errors.push(`এই রিপোর্টে সর্বোচ্চ ${MAX_PER_REPORT} টি ফাইল দেওয়া যায়। Limit reached.`)
    return out
  }

  for (const file of files) {
    if (budget <= 0) break
    const buf = Buffer.from(await file.arrayBuffer())
    const done = await processFile(buf, reportId)
    if ('error' in done) { out.errors.push(done.error); continue }

    const inserted = await insertRow(reportId, done, source, caption)
    if (inserted) { out.attached++; budget-- }
    else out.errors.push('সংরক্ষণ করা যায়নি। Could not record the file.')
  }
  return out
}

async function countFor(reportId: string): Promise<number> {
  if (!admin) return 0
  const { count } = await admin.from('evidence')
    .select('id', { count: 'exact', head: true })
    .eq('report_id', reportId)
  return count ?? 0
}

async function insertRow(
  reportId: string, p: Processed,
  source: 'reporter' | 'public', caption?: string,
): Promise<boolean> {
  if (!admin) return false
  const { error } = await admin.from('evidence').insert({
    id: randomUUID().replace(/-/g, '').slice(0, 20),
    report_id: reportId,
    kind: p.kind, source,
    path: p.path, thumb_path: p.thumbPath,
    mime: p.mime, bytes: p.bytes, width: p.width, height: p.height,
    sha256: p.sha256,
    caption: caption?.slice(0, 300) ?? null,
    // state omitted: defaults to 'pending'. Never set it here.
  })
  // A duplicate sha256 on the same report is the unique index doing its job,
  // not a failure worth surfacing: the file is already attached.
  if (error && String(error.code) === '23505') return true
  return !error
}
