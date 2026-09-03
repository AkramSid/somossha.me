'use server'

import { daysLost, deriveOutcome, reportSchema, takaLost, totalHours, type ReportInput } from '@/lib/model/report'
import { fieldErrors } from '@/lib/model/report-errors'
import { nameSuspects } from '@/lib/model/names'
import { isLang, strings, type Lang } from '@/lib/i18n'
import { contactEnabled, contactHash, seal } from '@/lib/model/contact'
import { db } from '@/lib/db-write'
import { admin } from '@/lib/db-admin'
import { basisConfidence, evidenceScore } from '@/lib/model/report'
import { severity } from '@/lib/model/severity'
import { gravityOf } from '@/lib/registry/categories'
import { allow, tooMany } from '@/lib/ratelimit'
import { attach, filesFrom } from '@/lib/evidence-store'
import { send } from '@/lib/mail'
import { citizenReceipt } from '@/lib/email/templates'
import type { Fact } from '@/lib/email/shell'
import { categoryById } from '@/lib/registry/categories'
import { districtById } from '@/lib/registry/geography'
import { officeById } from '@/lib/registry/offices'
import { bnDate, taka, toBn } from '@/lib/format'

/**
 * Write the report's intrinsic ranking weight.
 *
 * `severity_base` was specified in 0003 as "written by the review pipeline
 * under service_role" and no review pipeline was ever built, because migration
 * 0010 established that there is no human to run one. The column therefore
 * stayed 0 on every row ever inserted, and since the ranked view computes
 * `severity_base * decay`, every report ranked exactly zero: the front page's
 * "most serious" section has been ordering arbitrarily since the first report.
 *
 * IT IS COMPUTED HERE, IN TYPESCRIPT, AND NOT IN A TRIGGER. A Postgres trigger
 * was the obvious shape and is the wrong one: it would need the category
 * gravities, the evidence weights and the basis confidences copied out of the
 * registries into SQL, and 0003 already says in as many words that the weights
 * live in lib/model/severity.ts and must not be duplicated. Two copies of a
 * formula is two formulas, and the one nobody is looking at is the one that
 * drifts. This calls the real module, so there is exactly one definition of
 * what "serious" means on this site.
 *
 * SEVERITY ONLY, not the full rank. The column is documented as the
 * age-independent part, and severity() depends solely on fields that are fixed
 * when the report is written, so computing it once at insert is not a snapshot
 * that goes stale. Recency is applied by the view on every read. Corroboration
 * is not yet: `rank()` multiplies by a Wilson bound over confirms and disputes,
 * and the view does not, which is a smaller and separate gap.
 *
 * BEST EFFORT, exactly like the receipt email below. A missing service-role key
 * or a failed update must never lose a report the citizen has already written
 * out; it costs that report its ranking, not its existence.
 */
async function writeSeverity(id: string, r: ReportInput): Promise<void> {
  if (!admin) return
  const weight = severity({
    gravity: gravityOf(r.categories),
    takaLost: takaLost(r),
    daysCounted: daysLost(r),
    publicAmount: r.publicAmount ?? 0,
    basisConfidence: basisConfidence(r.publicBasis ?? undefined),
    peopleAffected: r.peopleAffected ?? 0,
    evidenceScore: evidenceScore(r.evidenceKinds),
    // Not part of severity(); named so the shape is the published Scorable and
    // a reader can see that nothing age- or vote-dependent is being frozen in.
    confirms: 0, disputes: 0, ageDays: 0,
  })
  await admin.from('reports').update({ severity_base: weight }).eq('id', id)
}

export type SubmitResult =
  | { ok: true; id: string; mailed: boolean; evidence: number; evidenceErrors: string[]; held: boolean }
  | { ok: false; errors: Record<string, string[]> }

/**
 * Six hex characters from the CSPRNG. Short enough to read down a phone line.
 * Guessing one gains an attacker nothing the public index does not already
 * show, because `state` defaults to `documented` and the read policy publishes
 * `documented`: a filed report is public immediately, with no review in
 * between. 24 bits is fine for that, and would not be if it gated anything.
 */
function shortId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(3)))
    .map(b => b.toString(16).padStart(2, '0')).join('')
}

const num = (v: FormDataEntryValue | null): number | undefined => {
  const s = String(v ?? '').trim()
  if (!s) return undefined
  // Accept Bengali numerals: the form is in Bangla and phone keyboards produce them.
  const ascii = s.replace(/[০-৯]/g, d => String(d.charCodeAt(0) - 0x09e6)).replace(/[,\s]/g, '')
  const n = Number(ascii)
  return Number.isFinite(n) ? n : undefined
}

const str = (v: FormDataEntryValue | null): string | undefined => {
  const s = String(v ?? '').trim()
  return s === '' ? undefined : s
}

export async function submitReport(
  _prev: SubmitResult | null,
  form: FormData,
): Promise<SubmitResult> {
  // The page the reporter is on. Errors must come back in the language they are
  // reading, and a server action is not otherwise told which that is.
  const rawLang = String(form.get('lang') ?? 'bn')
  const lang: Lang = isLang(rawLang) ? rawLang : 'bn'

  // Checked before validation so a flood of malformed payloads is just as cheap
  // to reject as a flood of valid ones.
  if (!(await allow('report'))) {
    return { ok: false, errors: { narrative: [tooMany('report')] } }
  }

  const parsed = reportSchema.safeParse({
    division: form.get('division'),
    district: form.get('district'),
    upazila:  str(form.get('upazila')),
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
    // The form asks for the parts, never for the total. This is the single
    // place they are added up, so the figure in the ledger and the figure the
    // database checks the parts against are the same arithmetic. See
    // totalHours() and migration 0018.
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
    return { ok: false, errors: fieldErrors(parsed.error.issues, lang) }
  }
  if (!db) return { ok: false, errors: { narrative: [strings(lang).err.noDb] } }

  const r = parsed.data
  const id = shortId()

  // Nothing identifying is written beyond the two one-way forms of the address:
  // no ip, no user agent, no session. Those columns do not exist, so there is
  // nothing to hand over later. See lib/model/contact.ts.
  const email = r.contactEmail
  const storeContact = email && contactEnabled()

  /**
   * THE ONE PRE-PUBLICATION GATE. Everything else about this report publishes
   * on insert; a report that looks like it names a person does not.
   *
   * `unverified` is not a new state. It is the pre-0010 holding state, it is
   * already excluded from every published view and policy written since (the
   * explicit `state in ('documented','corroborated','replied')` lists in 0011),
   * and the flag trigger already says in as many words that "a report a human
   * moved to 'unverified' stays there". So the hold needed no migration and
   * carries no risk of a view forgetting to exclude it.
   *
   * See lib/model/names.ts for why this is lists rather than a model, and why
   * it is tuned to miss a bare given name rather than to hold everything.
   */
  const suspects = nameSuspects({
    narrative: r.narrative,
    subject: r.subject,
    officeDetail: r.officeDetail,
    role: r.role,
  })
  const held = suspects.length > 0

  /**
   * A held report has to be written by the service role, because `state` is
   * deliberately not in anon's insert grant and 0011's policy admits only
   * `state = 'documented'`. That constraint is worth keeping exactly as it is:
   * it is what stops a submitter choosing their own state.
   *
   * SO THIS FAILS CLOSED. If the heuristic found a name and there is no
   * service-role key, the only ways forward are to publish the name or to
   * refuse the report, and for a legal-exposure gate the answer has to be
   * refuse. Note that this is the opposite call from writeSeverity() below,
   * which is best-effort on purpose: a missing key there costs a report its
   * ranking, which is recoverable. A missing key here would cost the operator
   * the defence this whole gate exists to provide.
   */
  const writer = held ? admin : db
  if (!writer) return { ok: false, errors: { narrative: [strings(lang).err.submitFailed] } }

  const { error } = await writer.from('reports').insert({
    ...(held ? { state: 'unverified' } : {}),
    id,
    division_id: r.division, district_id: r.district, upazila: r.upazila ?? null,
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
    // Derived, never asked twice. The form dropped the standalone "did you pay
    // the demand" question when the service grid replaced it; this keeps the
    // legacy column, and public_totals.refused, meaning what it always meant.
    outcome: r.outcome ?? deriveOutcome(r.serviceResult, r.serviceCost),
    evidence_kinds: r.evidenceKinds,
    contact_hash:   storeContact ? contactHash(email) : null,
    contact_sealed: storeContact ? seal(email) : null,
    // confirms, disputes, resolved and severity_base are all omitted on
    // purpose. The column grants do not permit anon to set them and RLS rejects
    // the insert if they are present, which stops a reporter setting their own
    // corroboration counts or severity.
    //
    // `state` is omitted too on the ordinary path, and defaults to
    // `documented`, which is what the read policy publishes. It is set above
    // ONLY when the name heuristic held the report, and only then by the
    // service role. Anon still cannot set it, so a submitter cannot choose to
    // publish past the gate any more than they could before.
  })

  if (error) {
    return { ok: false, errors: { narrative: [strings(lang).err.submitFailed] } }
  }

  // Before the evidence and the email, because it is the only one of the three
  // the reader can never repair themselves: an unranked report is invisible on
  // every list that sorts, and nothing later goes back to look for it.
  await writeSeverity(id, r)

  // The one funnel step worth trusting, because it is counted here on a
  // confirmed insert rather than from anything the browser claims happened.
  // Best effort and deliberately unawaited for its result: a counter must never
  // be why a stored report reports failure.
  if (admin) {
    await admin.rpc('record_campaign', {
      p_src: String(form.get('src') ?? '').slice(0, 24),
      p_step: 'filed',
    }).then(() => {}, () => {})
  }

  /**
   * A held report pages somebody, for the same reason a flag-pulled one does:
   * `unverified` has no timer and no queue page, so without this it would sit
   * invisible until someone thought to run a script. The difference is that
   * this one is a citizen's complaint that has NOT been published, so the cost
   * of nobody looking is a report silently lost rather than a report removed.
   *
   * Awaited inside try/catch, exactly as in the flag alert: an unawaited send
   * races the serverless freeze and may never leave the process, and a mail
   * outage must not turn a safely-stored report into an error for the reporter.
   */
  if (held) {
    try {
      await send({
        identity: 'office',
        to: process.env.SOMOSSHA_ALERT_EMAIL || 'ops@somossha.me',
        subject: `⚠ Report held before publication (possible name): ${id}`,
        text: [
          `A report was held instead of published because it looks like it names a person.`,
          `It is state='unverified', so it is invisible to the public and counts toward no figure.`,
          ``,
          `report:   ${id}  (${r.subject})`,
          `office:   ${r.officeId} · ${r.district}`,
          ``,
          `What tripped it:`,
          ...suspects.map(h => `  ${h.field}  [${h.rule}]  ${h.text}`),
          ``,
          `Read it, and then either publish it or leave it held:`,
          `  npm run held -- --report ${id}`,
          `  npm run held -- --publish ${id}      # after removing any name`,
          ``,
          `The heuristic is deliberately crude and this may well be a false`,
          `positive. See lib/model/names.ts.`,
        ].join('\n'),
      })
    } catch {
      // best-effort; the report is already stored and already held regardless
    }
  }

  // Files are processed after the row exists, so a slow or failed upload can
  // never lose a report that the citizen has already written out.
  const files = filesFrom(form)
  const ev = files.length
    ? await attach(id, files, 'reporter')
    : { attached: 0, errors: [] as string[] }

  // The copy is best-effort. A mail outage must never lose a report that is
  // already safely stored, the reporter still has the id on screen.
  let mailed = false
  if (email) {
    try {
      const mail = citizenReceipt(receiptArgs(id, r))
      await send({ identity: 'citizen', to: email, subject: mail.subject, text: mail.text, html: mail.html })
      mailed = true
    } catch {
      mailed = false
    }
  }

  return { ok: true, id, mailed, evidence: ev.attached, evidenceErrors: ev.errors, held }
}

type Parsed = typeof reportSchema._output

/** Formats one report into the bilingual receipt template's arguments. */
function receiptArgs(id: string, r: Parsed) {
  const d = districtById(r.district)
  const o = officeById(r.officeId)
  const cats = r.categories.map(c => categoryById(c))

  const bn: Fact[] = []
  const en: Fact[] = []
  const over = takaLost(r)
  if (over > 0) {
    bn.push({ label: 'অতিরিক্ত আদায়', value: `৳ ${taka(over)}`, strong: true })
    en.push({ label: 'Overcharged', value: `BDT ${over.toLocaleString('en-IN')}`, strong: true })
  }
  const dl = daysLost(r)
  if (dl > 0) {
    bn.push({ label: 'নষ্ট হওয়া দিন', value: `${toBn(dl)} দিন` })
    en.push({ label: 'Days lost', value: String(dl) })
  }
  if (r.publicAmount) {
    bn.push({ label: 'সরকারি অর্থ (অনুমান)', value: `৳ ${taka(r.publicAmount)}` })
    en.push({ label: 'Public funds (estimate)', value: `BDT ${r.publicAmount.toLocaleString('en-IN')}` })
  }
  if (r.peopleAffected) {
    bn.push({ label: 'ক্ষতিগ্রস্ত মানুষ', value: toBn(r.peopleAffected) })
    en.push({ label: 'People affected', value: r.peopleAffected.toLocaleString('en-IN') })
  }

  return {
    id,
    subject: r.subject,
    officeBn: o?.bn ?? r.officeId,
    officeEn: o?.en ?? r.officeId,
    districtBn: d?.bn ?? r.district,
    districtEn: d?.en ?? r.district,
    categoriesBn: cats.map(c => c?.bn ?? '').filter(Boolean),
    categoriesEn: cats.map(c => c?.en ?? '').filter(Boolean),
    occurredOn: bnDate(r.occurredOn),
    occurredOnEn: r.occurredOn,
    figuresBn: bn,
    figuresEn: en,
  }
}
