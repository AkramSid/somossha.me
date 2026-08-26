'use server'

import { z } from 'zod'
import { db } from '@/lib/db'
import { SUGGEST_KINDS } from '@/lib/suggest-kinds'
import { admin } from '@/lib/db-admin'
import { process as processFile } from '@/lib/evidence'
import { filesFrom } from '@/lib/evidence-store'
import { allow, tooMany } from '@/lib/ratelimit'

const schema = z.object({
  kind: z.enum(SUGGEST_KINDS),
  subject: z.string().trim().min(4).max(160),
  body: z.string().trim().min(20).max(3000),
  ref: z.string().trim().max(200).optional(),
  // A URL is accepted as-is but only http(s): a javascript: or data: link stored
  // here would be handed to whoever reviews the queue.
  link: z.string().trim().url().max(500).refine(
    u => u.startsWith('http://') || u.startsWith('https://'),
    'only http(s) links',
  ).optional(),
})

export type SuggestResult = { ok: true } | { ok: false; message: string }

export async function submitSuggestion(_prev: SuggestResult | null, form: FormData): Promise<SuggestResult> {
  if (!(await allow('suggestion'))) return { ok: false, message: tooMany('suggestion') }

  const parsed = schema.safeParse({
    kind: form.get('kind'),
    subject: String(form.get('subject') ?? ''),
    body: String(form.get('body') ?? ''),
    ref: String(form.get('ref') ?? '') || undefined,
    link: String(form.get('link') ?? '').trim() || undefined,
  })
  if (!parsed.success) return { ok: false, message: 'সব ঘর ঠিকভাবে পূরণ করুন, বিবরণ অন্তত ২০ অক্ষরের হতে হবে।' }
  if (!db) return { ok: false, message: 'সেবাটি এই মুহূর্তে পাওয়া যাচ্ছে না।' }

  const id = Array.from(crypto.getRandomValues(new Uint8Array(4)))
    .map(b => b.toString(16).padStart(2, '0')).join('')

  // Files go through the same pipeline as report evidence: sniffed by magic
  // bytes, re-encoded, EXIF stripped. A suggestion attachment is no less capable
  // of carrying a location tag than a report one.
  const paths: string[] = []
  for (const file of filesFrom(form).slice(0, 6)) {
    const done = await processFile(Buffer.from(await file.arrayBuffer()), `suggestions/${id}`)
    if (!('error' in done)) paths.push(done.path)
  }

  const { error } = await db.from('suggestions').insert({
    id, kind: parsed.data.kind, subject: parsed.data.subject,
    body: parsed.data.body, ref: parsed.data.ref ?? null,
    link: parsed.data.link ?? null,
    attachments: paths,
  })
  if (error) return { ok: false, message: 'পাঠানো যায়নি। আবার চেষ্টা করুন।' }
  return { ok: true }
}
