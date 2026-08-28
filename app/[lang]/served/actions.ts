'use server'

import { db } from '@/lib/db-write'
import { isLang, strings, type Lang } from '@/lib/i18n'
import { serviceLogSchema } from '@/lib/model/service-log'
import { totalHours } from '@/lib/model/report'
import { allow, tooMany } from '@/lib/ratelimit'

export type LogResult =
  | { ok: true }
  | { ok: false; errors: Record<string, string[]> }

/** Same shape and CSPRNG as report ids, and for the same reason: short enough
 *  to read aloud, and guessing one gains nothing that the list does not show. */
function shortId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(3)))
    .map(b => b.toString(16).padStart(2, '0')).join('')
}

const num = (v: FormDataEntryValue | null): number | undefined => {
  const s = String(v ?? '').trim()
  if (!s) return undefined
  // Bengali numerals, same as the report form: the page is in Bangla and phone
  // keyboards produce them.
  const ascii = s.replace(/[০-৯]/g, d => String(d.charCodeAt(0) - 0x09e6)).replace(/[,\s]/g, '')
  const n = Number(ascii)
  return Number.isFinite(n) ? n : undefined
}

const str = (v: FormDataEntryValue | null): string | undefined => {
  const s = String(v ?? '').trim()
  return s === '' ? undefined : s
}

/**
 * File a service visit.
 *
 * Nothing identifying is written: this table has no contact columns at all, not
 * even the sealed pair that `reports` carries, because there is nothing here to
 * claim later and no receipt to send.
 */
export async function submitServiceLog(
  _prev: LogResult | null,
  form: FormData,
): Promise<LogResult> {
  const rawLang = String(form.get('lang') ?? 'bn')
  const lang: Lang = isLang(rawLang) ? rawLang : 'bn'
  const s = strings(lang)

  if (!(await allow('served'))) {
    return { ok: false, errors: { officeId: [tooMany('served')] } }
  }

  const parsed = serviceLogSchema.safeParse({
    division: form.get('division'),
    district: form.get('district'),
    upazila:  str(form.get('upazila')),
    officeId: form.get('officeId'),
    service:  str(form.get('service')),
    occurredOn: String(form.get('occurredOn') ?? ''),
    serviceResult: form.get('serviceResult'),
    serviceCost:   form.get('serviceCost'),
    visits:      num(form.get('visits')),
    daysTaken:   num(form.get('daysTaken')),
    travelHours: num(form.get('travelHours')),
    waitHours:   num(form.get('waitHours')),
    leaveDays:   num(form.get('leaveDays')),
    // Parts in, total out. Same arithmetic as the complaint form, so the two
    // sides of any rate are built the same way. See totalHours().
    hoursTaken: totalHours({
      travelHours: num(form.get('travelHours')),
      waitHours:   num(form.get('waitHours')),
      otherHours:  num(form.get('otherHours')),
    }) || undefined,
    abuse:       str(form.get('abuse')),
    charterDays: num(form.get('charterDays')),
    officialFee: num(form.get('officialFee')),
    amountPaid:  num(form.get('amountPaid')),
    note: str(form.get('note')),
  })

  if (!parsed.success) {
    const out: Record<string, string[]> = {}
    for (const i of parsed.error.issues) {
      const field = String(i.path[0] ?? 'officeId')
      // This form has no free-text worth a bespoke sentence per rule, so the
      // three that a reporter can actually trip are named and the rest fall
      // back. Anything more specific belongs in report-errors.ts, which exists
      // because the report form genuinely needed it.
      const msg =
        field === 'serviceResult' ? s.err.needResult
        : field === 'serviceCost' ? s.err.needCost
        : field === 'occurredOn'  ? s.err.needDate
        : s.err.pickOne
      ;(out[field] ??= []).push(msg)
    }
    return { ok: false, errors: out }
  }

  if (!db) return { ok: false, errors: { officeId: [s.err.noDb] } }

  const r = parsed.data
  const { error } = await db.from('service_logs').insert({
    id: shortId(),
    division_id: r.division, district_id: r.district, upazila: r.upazila ?? null,
    office_id: r.officeId,
    service: r.service ?? null,
    occurred_on: r.occurredOn,
    service_result: r.serviceResult, service_cost: r.serviceCost,
    visits: r.visits ?? null, days_taken: r.daysTaken ?? null,
    hours_taken: r.hoursTaken ?? null, abuse: r.abuse ?? null,
    travel_hours: r.travelHours ?? null,
    wait_hours:   r.waitHours   ?? null,
    leave_days:   r.leaveDays   ?? null,
    charter_days: r.charterDays ?? null,
    official_fee: r.officialFee ?? null, amount_paid: r.amountPaid ?? null,
    note: r.note ?? null,
    // `state` is omitted: the column grant does not permit anon to set it and
    // RLS only accepts the default. Publish-then-verify, same as reports.
  })

  if (error) return { ok: false, errors: { officeId: [s.err.submitFailed] } }
  return { ok: true }
}
