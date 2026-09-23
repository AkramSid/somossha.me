'use server'

import { usReportSchema, type UsReportInput } from '@/lib/model/us-report'
import { usFieldErrors } from '@/lib/model/us-report-errors'
import { usNameSuspects } from '@/lib/model/us-names'
import { isUsLang, strings, type UsLang } from '@/lib/us-i18n'
import { contactEnabled, contactHash, seal } from '@/lib/model/contact'
import { db } from '@/lib/db-write'
import { admin } from '@/lib/db-admin'
import { basisConfidence, evidenceScore, takaLost as dollarsLost, daysLost, deriveOutcome, totalHours } from '@/lib/model/report-fields'
import { severity } from '@/lib/model/severity'
import { usGravityOf } from '@/lib/registry/us-categories'
import { usOfficeById } from '@/lib/registry/us-offices'
import { countyById } from '@/lib/registry/us-counties'
import { stateById } from '@/lib/registry/us-geography'
import { allow, tooMany } from '@/lib/ratelimit'
import { attach, filesFrom } from '@/lib/evidence-store'
import { send } from '@/lib/mail'

/**
 * Sibling of `app/[lang]/report/actions.ts`. Same mechanism end to end: rate
 * limit, Zod validation, the name-safety hold (`usNameSuspects`, see that
 * file for why it is not a straight port of BD's), severity scoring, evidence
 * attach, best-effort receipt email. The arithmetic (`takaLost`, `daysLost`,
 * `evidenceScore`, `basisConfidence`, `totalHours`, `deriveOutcome`) is
 * imported straight from `report-fields.ts` rather than duplicated — none of
 * it reads a BD registry or a BD string, it is just numbers.
 *
 * Writes `country: 'us'` literally, never from form input, and only country/
 * county_id needed a new grant (0033) to be writable at all — every other
 * column here was already anon-writable from 0003 for the BD form.
 */

export type UsSubmitResult =
  | { ok: true; id: string; mailed: boolean; evidence: number; evidenceErrors: string[]; held: boolean }
  | { ok: false; errors: Record<string, string[]> }

function shortId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(3)))
    .map(b => b.toString(16).padStart(2, '0')).join('')
}

const num = (v: FormDataEntryValue | null): number | undefined => {
  const s = String(v ?? '').trim().replace(/[,\s]/g, '')
  if (!s) return undefined
  const n = Number(s)
  return Number.isFinite(n) ? n : undefined
}

const str = (v: FormDataEntryValue | null): string | undefined => {
  const s = String(v ?? '').trim()
  return s === '' ? undefined : s
}

export async function submitUsReport(
  _prev: UsSubmitResult | null,
  form: FormData,
): Promise<UsSubmitResult> {
  const rawLang = String(form.get('lang') ?? 'en')
  const lang: UsLang = isUsLang(rawLang) ? rawLang : 'en'

  if (!(await allow('report'))) {
    return { ok: false, errors: { narrative: [tooMany('report')] } }
  }

  const parsed = usReportSchema.safeParse({
    state: form.get('state'),
    county: form.get('county'),
    city: str(form.get('city')),
    officeId: form.get('officeId'),
    officeDetail: str(form.get('officeDetail')),
    role: str(form.get('role')),
    categories: form.getAll('categories').map(String),
    subject: String(form.get('subject') ?? ''),
    narrative: String(form.get('narrative') ?? ''),
    occurredOn: String(form.get('occurredOn') ?? ''),
    ongoing: form.get('ongoing') === 'on',
    officialFee: num(form.get('officialFee')),
    amountAsked: num(form.get('amountAsked')),
    amountPaid:  num(form.get('amountPaid')),
    trips:    num(form.get('trips')),
    daysLost: num(form.get('daysLost')),
    publicAmount: num(form.get('publicAmount')),
    publicBasis:  str(form.get('publicBasis')),
    projectRef:   str(form.get('projectRef')),
    peopleAffected: num(form.get('peopleAffected')),
    serviceResult: str(form.get('serviceResult')),
    serviceCost:   str(form.get('serviceCost')),
    charterDays:   num(form.get('charterDays')),
    travelHours:   num(form.get('travelHours')),
    waitHours:     num(form.get('waitHours')),
    leaveDays:     num(form.get('leaveDays')),
    hoursLost: totalHours({
      travelHours: num(form.get('travelHours')),
      waitHours:   num(form.get('waitHours')),
      otherHours:  num(form.get('otherHours')),
    }) || undefined,
    abuse:         str(form.get('abuse')),
    evidenceKinds: form.getAll('evidenceKinds').map(String),
    contactEmail: str(form.get('contactEmail')) ?? '',
  })

  if (!parsed.success) {
    return { ok: false, errors: usFieldErrors(parsed.error.issues, lang) }
  }
  if (!db) return { ok: false, errors: { narrative: [strings(lang).err.noDb] } }

  const r = parsed.data
  const id = shortId()

  const email = r.contactEmail
  const storeContact = email && contactEnabled()

  const suspects = usNameSuspects({
    narrative: r.narrative,
    subject: r.subject,
    officeDetail: r.officeDetail,
    role: r.role,
  })
  const held = suspects.length > 0

  const writer = held ? admin : db
  if (!writer) return { ok: false, errors: { narrative: [strings(lang).err.submitFailed] } }

  const { error } = await writer.from('reports').insert({
    ...(held ? { state: 'unverified' } : {}),
    id,
    country: 'us',
    // `division_id`/`district_id` are the physical columns the US read layer
    // (0031) reuses for state; `upazila` is the physical column 0032 reuses
    // for city. See ARCHITECTURE.md for both.
    division_id: 'us', district_id: r.state, county_id: r.county, upazila: r.city ?? null,
    office_id: r.officeId, office_detail: r.officeDetail ?? null, role: r.role ?? null,
    categories: r.categories, subject: r.subject, narrative: r.narrative,
    occurred_on: r.occurredOn, ongoing: r.ongoing,
    official_fee: r.officialFee ?? null,
    amount_asked: r.amountAsked ?? null,
    amount_paid:  r.amountPaid  ?? null,
    trips: r.trips ?? null, days_lost: r.daysLost ?? null,
    public_amount: r.publicAmount ?? null,
    public_basis:  r.publicBasis  ?? null,
    project_ref:   r.projectRef   ?? null,
    people_affected: r.peopleAffected ?? null,
    service_result: r.serviceResult ?? null,
    service_cost:   r.serviceCost   ?? null,
    charter_days:   r.charterDays   ?? null,
    hours_lost:     r.hoursLost     ?? null,
    travel_hours:   r.travelHours   ?? null,
    wait_hours:     r.waitHours     ?? null,
    leave_days:     r.leaveDays     ?? null,
    abuse:          r.abuse         ?? null,
    outcome: r.outcome ?? deriveOutcome(r.serviceResult, r.serviceCost),
    evidence_kinds: r.evidenceKinds,
    contact_hash:   storeContact ? contactHash(email) : null,
    contact_sealed: storeContact ? seal(email) : null,
  })

  if (error) {
    return { ok: false, errors: { narrative: [strings(lang).err.submitFailed] } }
  }

  await writeSeverity(id, r)

  if (admin) {
    await admin.rpc('record_campaign', {
      p_src: String(form.get('src') ?? '').slice(0, 24),
      p_step: 'filed',
    }).then(() => {}, () => {})
  }

  if (held) {
    try {
      await send({
        identity: 'office',
        to: process.env.SOMOSSHA_ALERT_EMAIL || 'ops@somossha.me',
        subject: `⚠ US report held before publication (possible name): ${id}`,
        text: [
          `A US report was held instead of published because it looks like it names a person.`,
          `It is state='unverified', so it is invisible to the public and counts toward no figure.`,
          ``,
          `report:   ${id}  (${r.subject})`,
          `office:   ${r.officeId} · ${stateById(r.state)?.name ?? r.state} · ${countyById(r.county)?.name ?? r.county}`,
          ``,
          `What tripped it:`,
          ...suspects.map(h => `  ${h.field}  [${h.rule}]  ${h.text}`),
          ``,
          `Read it, and then either publish it or leave it held:`,
          `  npm run held -- --report ${id}`,
          `  npm run held -- --publish ${id}      # after removing any name`,
          ``,
          `lib/model/us-names.ts is deliberately crude and this may well be a`,
          `false positive.`,
        ].join('\n'),
      })
    } catch {
      // best-effort; the report is already stored and already held regardless
    }
  }

  const files = filesFrom(form)
  const ev = files.length
    ? await attach(id, files, 'reporter')
    : { attached: 0, errors: [] as string[] }

  let mailed = false
  if (email) {
    try {
      const mail = receiptText(id, r, lang)
      await send({ identity: 'citizen', to: email, subject: mail.subject, text: mail.text })
      mailed = true
    } catch {
      mailed = false
    }
  }

  return { ok: true, id, mailed, evidence: ev.attached, evidenceErrors: ev.errors, held }
}

async function writeSeverity(id: string, r: UsReportInput): Promise<void> {
  if (!admin) return
  const weight = severity({
    gravity: usGravityOf(r.categories),
    takaLost: dollarsLost(r),
    daysCounted: daysLost(r),
    publicAmount: r.publicAmount ?? 0,
    basisConfidence: basisConfidence(r.publicBasis ?? undefined),
    peopleAffected: r.peopleAffected ?? 0,
    evidenceScore: evidenceScore(r.evidenceKinds),
    confirms: 0, disputes: 0, ageDays: 0,
  })
  await admin.from('reports').update({ severity_base: weight }).eq('id', id)
}

/** Plain-text receipt, EN/ES. Simpler than BD's bilingual HTML template
 *  (`lib/email/templates.ts`'s `citizenReceipt`) — this is best-effort mail on
 *  a surface with no report-detail page to link back to yet (see
 *  ARCHITECTURE.md's list of what is deliberately not built), so the receipt
 *  states the id and the recorded figures rather than linking anywhere. */
function receiptText(id: string, r: UsReportInput, lang: UsLang): { subject: string; text: string } {
  const office = usOfficeById(r.officeId)
  const st = stateById(r.state)
  const county = countyById(r.county)
  const over = dollarsLost(r)
  const dl = daysLost(r)

  if (lang === 'es') {
    const lines = [`Tu registro: ${id}`, '']
    if (over > 0) lines.push(`Cobro excesivo: $${over.toLocaleString('en-US')}`)
    if (dl > 0) lines.push(`Días perdidos: ${dl}`)
    lines.push(
      `Oficina: ${office?.en ?? r.officeId}`,
      `Lugar: ${st?.name ?? r.state}${county ? `, ${county.name}` : ''}`,
      '',
      'Guarda este identificador; es la única forma de volver a encontrar este registro.',
    )
    return { subject: `somossha.me — tu registro ${id}`, text: lines.join('\n') }
  }

  const lines = [`Your record: ${id}`, '']
  if (over > 0) lines.push(`Overcharged: $${over.toLocaleString('en-US')}`)
  if (dl > 0) lines.push(`Days lost: ${dl}`)
  lines.push(
    `Office: ${office?.en ?? r.officeId}`,
    `Place: ${st?.name ?? r.state}${county ? `, ${county.name}` : ''}`,
    '',
    'Keep this id; it is the only way to find this record again.',
  )
  return { subject: `somossha.me — your record ${id}`, text: lines.join('\n') }
}
