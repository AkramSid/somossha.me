'use server'

import { reportSchema } from '@/lib/report'

export type SubmitResult =
  | { ok: true; id: string }
  | { ok: false; errors: Record<string, string[]> }

function shortId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(3)))
    .map(b => b.toString(16).padStart(2, '0')).join('')
}

const num = (v: FormDataEntryValue | null): number | undefined => {
  const s = String(v ?? '').trim()
  if (!s) return undefined
  const n = Number(s)
  return Number.isFinite(n) ? n : undefined
}

export async function submitReport(_prev: SubmitResult | null, form: FormData): Promise<SubmitResult> {
  const parsed = reportSchema.safeParse({
    division:   form.get('division'),
    district:   String(form.get('district') ?? ''),
    officeType: form.get('officeType'),
    officeName: String(form.get('officeName') ?? ''),
    role:       String(form.get('role') ?? '') || undefined,
    service:    String(form.get('service') ?? ''),
    categories: form.getAll('categories').map(String),
    officialFee: num(form.get('officialFee')),
    amountAsked: num(form.get('amountAsked')),
    amountPaid:  num(form.get('amountPaid')),
    trips:       num(form.get('trips')),
    daysLost:    num(form.get('daysLost')),
    outcome:     form.get('outcome'),
    narrative:   String(form.get('narrative') ?? ''),
    occurredOn:  String(form.get('occurredOn') ?? ''),
  })

  if (!parsed.success) {
    return { ok: false, errors: parsed.error.flatten().fieldErrors as Record<string, string[]> }
  }

  // Every submission enters at অযাচাইকৃত and is excluded from the public counters
  // until a human reviews it. That review is the editorial-diligence defence,
  // not a nicety — see the legal notes in 00_SESSION_CONTEXT.md.
  const id = shortId()
  console.log('[report:pending-review]', id, parsed.data.division, parsed.data.officeType)

  return { ok: true, id }
}
