'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { startTransition, useActionState, useMemo, useRef, useState } from 'react'
import { guarded, TRANSPORT_FAILED } from '@/lib/action-guard'
import { fmt } from '@/lib/format'
import { isLang, path, pick, strings, type Lang } from '@/lib/i18n'
import { submitReport, type SubmitResult } from './actions'
import { AMOUNT_BASIS, EVIDENCE_KINDS, needsServiceGrid } from '@/lib/model/report-fields'
import { ABUSE_KINDS, COST_HINTS, SERVICE_COSTS, SERVICE_RESULTS, type ServiceCost } from '@/lib/model/service'
import { lossesFor } from '@/lib/registry/categories'
import CopyId from '@/components/CopyId'
import KindPicker from '@/components/KindPicker'
import Dropdown from '@/components/Dropdown'
import EvidencePicker from '@/components/EvidencePicker'
import OfficePicker from '@/components/OfficePicker'
import WherePicker from '@/components/WherePicker'

/**
 * ONE PAGE, ELEVEN QUESTIONS. It was six steps and about twenty-seven fields.
 *
 * The measurement that forced this: 230 landings, 20 form opens, 0 filings
 * ever. Not one member of the public has completed a report. The standing rule
 * was to wait for the per-step counters before touching the wizard, and that
 * rule had become self-defeating, because the counters only fill if somebody
 * gets far enough to trip them and nobody was.
 *
 * So the diagnosis was taken from the schema instead, where it was available
 * all along. `lib/model/report.ts` requires eight fields and three refinements:
 * at least one counted unit, and for any counter category a `serviceResult` and
 * a `serviceCost`. ELEVEN ANSWERS. Everything else, every টাকা and দিন
 * breakdown, the office detail, the role, the abuse question, is `.optional()`
 * and was being shown to everyone anyway.
 *
 * The optional fields are not deleted. They sit inside `<details>`, which keeps
 * them in the DOM and therefore in `new FormData(form)`, so a reporter who
 * wants to give the full account still can and the ledger loses no precision.
 * A closed `<details>` submits its contents; that is the whole reason it is the
 * right element here and a conditional render would have been wrong.
 *
 * NOTHING REQUIRED MAY EVER GO INSIDE ONE. The browser refuses to submit a form
 * holding an invalid control it cannot focus, silently, which is the same trap
 * the old `hidden` panels set and the reason this form still carries
 * `noValidate` and validates by hand below.
 */

/**
 * Counts that a reporter reached a section, at most once per tab.
 *
 * The ids are unchanged from the stepped version, `where, what, count, proof,
 * send`, so migration 0029, `/step` and `npm run funnel` all keep working with
 * no change. What they measure is now slightly different and slightly better:
 * it used to mean "clicked Next onto this step", it now means "put the cursor
 * in this section", which is engagement rather than navigation.
 *
 * ONCE PER TAB, because a reporter moving up and down a single page would
 * otherwise make the most revisited section look like the most successful one.
 *
 * sendBeacon, not fetch: it survives the tab closing, which is precisely the
 * moment worth recording. It also cannot be awaited or read, which suits a
 * request that must never slow down or break a form mid-report.
 *
 * No visitor identity is sent and none is derivable. See migration 0029: a
 * per-person path through this form is the one trail this project must not keep.
 */
function reachedStep(id: string): void {
  try {
    const key = `somossha-step-${id}`
    if (sessionStorage.getItem(key)) return
    sessionStorage.setItem(key, '1')
    const src = sessionStorage.getItem('somossha-src') ?? ''
    navigator.sendBeacon?.('/step', JSON.stringify({ src, step: id }))
  } catch { /* private mode denies storage; a counter is not worth a throw */ }
}

/** See lib/action-guard.ts. `form` is not a field name, so a transport
 *  failure shows its message without pointing at a field. */
const guardedSubmitReport = guarded(submitReport, { ok: false as const, errors: { form: [TRANSPORT_FAILED] } })

export default function ReportPage() {
  const [result, action, pending] = useActionState<SubmitResult | null, FormData>(guardedSubmitReport, null)
  const [cats, setCats] = useState<string[]>([])
  const [basis, setBasis] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const raw = String(useParams()?.lang ?? 'bn')
  const lang: Lang = isLang(raw) ? raw : 'bn'
  const s = strings(lang)

  // Which money/time/people inputs to show is derived from the chosen categories,
  // never asked separately. A form that shows every field to everyone is the
  // reason broad-scope reporting sites get shallow submissions.
  const losses = useMemo(() => lossesFor(cats), [cats])
  // "Did you get the service?" is meaningless for a rigged tender or a captured
  // polling station. Asked only where the categories say a citizen stood at a
  // counter, which is the same loss-class signal that drives every other
  // conditional field on this form.
  const serviceGrid = useMemo(() => needsServiceGrid(cats), [cats])

  if (result?.ok) return <Success id={result.id} mailed={result.mailed} evidence={result.evidence} evidenceErrors={result.evidenceErrors} held={result.held} lang={lang} />

  const err = (k: string) => (result && !result.ok ? result.errors[k]?.[0] : undefined)

  /**
   * The browser's own constraint validation, run by hand.
   *
   * `noValidate` survives from the stepped version for a different reason than
   * it was added. The two most important answers on this form, the categories
   * and the office, both leave in HIDDEN inputs, and browsers exempt hidden
   * inputs from constraint validation entirely. A native submit would sail past
   * an unanswered office and let the server reject it, which is the slowest
   * possible way to learn you missed a question.
   */
  function formValid(): boolean {
    if (cats.length === 0) {
      setFormError(s.form.pickKindToGo)
      return false
    }
    if (!formRef.current?.querySelector<HTMLInputElement>('input[name="officeId"]')?.value) {
      setFormError(s.form.formIncomplete)
      return false
    }
    if (!formRef.current?.querySelector<HTMLInputElement>('input[name="district"]')?.value) {
      setFormError(s.form.pickDistrict)
      return false
    }
    const controls = formRef.current?.querySelectorAll<HTMLInputElement>('input, textarea, select') ?? []
    for (const c of Array.from(controls)) {
      if (!c.checkValidity()) {
        setFormError(s.form.formIncomplete)
        c.reportValidity()
        return false
      }
    }
    setFormError(null)
    return true
  }

  /**
   * Submitted by hand rather than through `<form action={...}>`.
   *
   * React resets an uncontrolled form once its action prop returns, which on a
   * rejected submission threw away everything the reporter had typed. A form
   * about a grievance is not something anyone fills in twice. Dispatching the
   * same action from onSubmit skips that reset, so a failed attempt comes back
   * with every field exactly as it was left and only the errors added.
   *
   * The cost is that the form no longer submits without JavaScript, which it
   * could not do anyway: the category picker and the evidence list are both
   * built in the browser.
   */
  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!formValid()) return
    const data = new FormData(e.currentTarget)
    // Which campaign brought this reporter here, read at submit rather than
    // rendered into a hidden input: sessionStorage does not exist on the server,
    // so a hidden field would either hydrate mismatched or need an effect. It is
    // counted into a daily total and never written onto the report, because an
    // attribution marker stored beside a complaint is one more attribute
    // narrowing down who filed it. See migration 0028.
    try {
      const src = sessionStorage.getItem('somossha-src')
      if (src) data.append('src', src)
    } catch { /* private mode denies storage; attribution is not worth a throw */ }
    startTransition(() => action(data))
  }

  return (
    <main className="mx-auto max-w-3xl px-5 py-14 sm:px-6">
      <h1 className="text-3xl">{s.form.title}</h1>
      <p className="mt-3 max-w-2xl text-ink-soft">{s.form.lead}</p>

      <form
        ref={formRef}
        onSubmit={onSubmit}
        noValidate
        encType="multipart/form-data"
        className="mt-10 space-y-14"
      >
        {/* Which language the errors should come back in. */}
        <input type="hidden" name="lang" value={lang} />

        {/* 1. What kind. No beacon: the form-open counter already records that
            somebody got this far, and a second count of the same fact would
            make the first section look like it loses nobody. */}
        <Field label={s.form.qKind} hint={s.form.qKindHint} error={err('categories')}>
          <KindPicker lang={lang} cats={cats} setCats={setCats} />
          {cats.map(id => <input key={id} type="hidden" name="categories" value={id} />)}
        </Field>

        {/* 2. Which office, and where. */}
        <Section id="where">
          <Field label={s.form.qOffice} error={err('officeId')}>
            <OfficePicker lang={lang} />
          </Field>

          <Field label={s.form.qWhere} error={err('district')}>
            <WherePicker lang={lang} selectClass={selectCls} />
          </Field>

          <More label={s.form.moreDetail} hint={s.form.moreDetailHint}>
            <div className="grid gap-3 sm:grid-cols-2">
              <input name="officeDetail" placeholder={s.form.officeDetail} className={inputCls} />
              <input name="role" placeholder={s.form.role} maxLength={60} className={inputCls} />
            </div>
          </More>
        </Section>

        {/* 3. What happened, and when. */}
        <Section id="what">
          <Field label={s.form.qWhat} error={err('subject') ?? err('narrative')}>
            <input name="subject" required minLength={4} maxLength={140}
                   placeholder={s.form.subjectPlaceholder}
                   className={inputCls} />
            <textarea name="narrative" required minLength={40} maxLength={6000} rows={7}
                      placeholder={s.form.narrativePlaceholder}
                      className={`${inputCls} mt-3 resize-y`} />
          </Field>

          <Field label={s.form.qWhen} error={err('occurredOn')}>
            <div className="flex flex-wrap items-center gap-4">
              <input type="date" name="occurredOn" required max={new Date().toISOString().slice(0, 10)} className={inputCls + ' max-w-56'} />
              <label className="flex items-center gap-2 text-sm text-ink-soft">
                <input type="checkbox" name="ongoing" className="h-4 w-4 accent-[#ff3d00]" />
                {s.form.ongoing}
              </label>
            </div>
          </Field>
        </Section>

        {/* 4. The figures, and the service grid. Conditional on the categories
            chosen above: the schema needs ONE counted unit, so one box per loss
            class is on screen and every breakdown is behind the toggle. */}
        <Section id="count">
          {losses.size === 0 && !serviceGrid ? (
            <p className="border border-dashed border-line px-4 py-6 text-center text-sm text-ink-mute">{s.form.pickKindFirst}</p>
          ) : null}

          {losses.has('citizen_money') && (
            <Field label={s.form.money} hint={s.form.needOneNumber} error={err('amountPaid')}>
              <div className="grid gap-3 sm:grid-cols-2">
                <Num name="amountPaid" label={s.form.amountPaid} />
              </div>
              <More label={s.form.moreDetail} hint={s.form.moreDetailHint}>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Num name="officialFee" label={s.form.officialFee} hint={s.form.moneyHint} />
                  <Num name="amountAsked" label={s.form.amountAsked} />
                </div>
              </More>
            </Field>
          )}

          {losses.has('citizen_time') && (
            <Field label={s.form.time} hint={s.form.needOneNumber}>
              <div className="grid gap-3 sm:grid-cols-2">
                <Num name="daysLost" label={s.form.daysLost} />
              </div>
              <More label={s.form.moreDetail} hint={s.form.moreDetailHint}>
                {/* The parts, not the total. Nobody knows how many hours they lost;
                    they know they left at six, sat until eleven and got home at two.
                    Asked for the pieces they answer accurately, and the action adds
                    them up. See totalHours() in lib/model/report.ts. */}
                <div className="grid gap-3 sm:grid-cols-3">
                  <Num name="travelHours" label={s.form.travelHours} hint={s.form.travelHoursHint} />
                  <Num name="waitHours"   label={s.form.waitHours}   hint={s.form.waitHoursHint} />
                  <Num name="otherHours"  label={s.form.otherHours} />
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-3">
                  <Num name="trips" label={s.form.trips} />
                  {/* Its own question, and its own figure in the ledger. A day of
                      leave is not eight more hours on top of the travelling and the
                      waiting, it is the same hours paid for out of an account the
                      citizen cannot refill. See migration 0018. */}
                  <Num name="leaveDays" label={s.form.leaveDays} hint={s.form.leaveDaysHint} />
                </div>
              </More>
            </Field>
          )}

          {losses.has('public_money') && (
            <Field label={s.form.publicMoney}
                   hint={s.form.publicMoneyHint}
                   error={err('publicBasis')}>
              <div className="grid gap-3 sm:grid-cols-2">
                <Num name="publicAmount" label={s.form.amount} />
                {/* A div, not a label: a label does not associate with a button,
                    and the dropdown's trigger is one. The name is on the field. */}
                <div>
                  <span className="mb-1 block text-sm text-ink-soft">{s.form.basis}</span>
                  <Dropdown
                    name="publicBasis" value={basis} onChange={setBasis}
                    placeholder={s.form.choose} className={selectCls} label={s.form.basis}
                    options={AMOUNT_BASIS.map(b => ({ value: b.id, label: pick(b, lang), keywords: `${b.bn} ${b.en}` }))}
                  />
                </div>
              </div>
              <More label={s.form.moreDetail} hint={s.form.moreDetailHint}>
                <input name="projectRef" placeholder={s.form.projectRef} className={inputCls} />
              </More>
            </Field>
          )}

          {losses.has('people') && (
            <Field label={s.form.peopleAffected} hint={s.form.peopleHint}>
              <Num name="peopleAffected" label={s.form.approxCount} />
            </Field>
          )}

          {/* The service grid. Two orthogonal questions that used to be one
              conflated field, see lib/model/service.ts for why that mattered.
              Both are required by refinement for a counter report, so both stay
              on screen and neither may move behind the toggle. */}
          {serviceGrid && (
            <>
              <Field label={s.form.svcResult} hint={s.form.svcResultHint} error={err('serviceResult')}>
                <div className="grid gap-2 sm:grid-cols-2">
                  {SERVICE_RESULTS.map(r => (
                    <Choice key={r.id} name="serviceResult" value={r.id} label={pick(r, lang)} />
                  ))}
                </div>
              </Field>

              <Field label={s.form.svcCost} hint={s.form.svcCostHint} error={err('serviceCost')}>
                <div className="grid gap-2">
                  {SERVICE_COSTS.map(c => (
                    <Choice
                      key={c.id}
                      name="serviceCost"
                      value={c.id}
                      label={pick(c, lang)}
                      hint={pick(COST_HINTS[c.id as ServiceCost], lang)}
                    />
                  ))}
                </div>
              </Field>

              {/* The charter figure feeds charter_gap, and absent means
                  UNMEASURED there, never compliant. Optional, so it lives
                  behind the toggle, but it belongs to every counter report
                  rather than only the ones that lost days. */}
              <More label={s.form.moreDetail} hint={s.form.moreDetailHint}>
                <div className="max-w-xs">
                  <Num name="charterDays" label={s.form.charterDays} hint={s.form.charterHint} />
                </div>
              </More>
            </>
          )}
        </Section>

        {/* 5. Evidence. Ticking a kind is required, uploading a file never was,
            and the form now says so rather than leaving the reporter to guess
            that the upload box is skippable. */}
        <Section id="proof">
          <Field label={s.form.qEvidence} error={err('evidenceKinds')}>
            <div className="flex flex-wrap gap-2">
              {EVIDENCE_KINDS.map(e => (
                <label key={e.id} className="cursor-pointer border border-line px-3 py-1.5 text-sm text-ink-soft transition has-[:checked]:border-brand has-[:checked]:bg-brand has-[:checked]:text-white">
                  <input type="checkbox" name="evidenceKinds" value={e.id} className="sr-only" />
                  {pick(e, lang)}
                </label>
              ))}
            </div>
            <p className="mt-3 mb-0 text-sm text-ink-mute">{s.form.uploadOptional}</p>
            <div className="mt-4">
              <EvidencePicker />
            </div>
          </Field>

          {/* Asked of everyone, not only counter reports: being shouted at or
              threatened is true of reports filed under any category, and the
              taxonomy cannot express it. Optional, so it sits behind the toggle. */}
          <More label={s.form.moreDetail} hint={s.form.moreDetailHint}>
            <span className="mb-2 block text-sm font-medium text-ink">{s.form.qAbuse}</span>
            <p className="mt-0 mb-3 text-xs text-ink-mute">{s.form.qAbuseHint}</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {ABUSE_KINDS.map(a => (
                <Choice key={a.id} name="abuse" value={a.id} label={pick(a, lang)} />
              ))}
            </div>
          </More>
        </Section>

        {/* 6. Send. */}
        <Section id="send">
          <Field label={`${s.form.qEmail}`}
                 hint={s.form.emailHint}
                 error={err('contactEmail')}>
            <input type="email" name="contactEmail" placeholder="you@example.com" maxLength={160} className={inputCls + ' max-w-md'} />
            <p className="mt-2 text-xs leading-relaxed text-ink-mute">{s.form.emailNote}</p>
          </Field>
        </Section>

        {formError && (
          <p className="border border-brand bg-brand-tint px-4 py-3 text-sm text-ink">{formError}</p>
        )}

        {result && !result.ok && Object.keys(result.errors).length > 0 && (
          <p className="border border-brand bg-brand-tint px-4 py-3 text-sm text-ink">
            {/* `form` is not a field. It is how lib/action-guard reports a POST
                that never arrived. */}
            {result.errors.form?.[0] ?? s.form.fixErrors}
          </p>
        )}

        <div className="flex items-center border-t border-line pt-6">
          <button
            type="submit" disabled={pending}
            className="w-full bg-brand px-6 py-4 text-base font-medium text-white transition hover:bg-brand-deep disabled:opacity-50 sm:w-auto sm:px-8"
          >
            {pending ? s.form.submitting : s.form.submit}
          </button>
        </div>
      </form>
    </main>
  )
}

const inputCls ='w-full border border-line bg-paper px-3 py-2.5 text-ink outline-none transition placeholder:text-ink-mute focus:border-brand'
const selectCls = inputCls

/**
 * A run of questions, counted once when the reporter first puts a cursor in it.
 *
 * `onFocusCapture` rather than a scroll observer on purpose: scrolling past a
 * question is not answering it, and the funnel's whole job is to say where
 * people stop trying. An IntersectionObserver would report the last section as
 * reached by everyone who flicked to the bottom to see how long the form was.
 */
function Section({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <section onFocusCapture={() => reachedStep(id)} className="space-y-10">
      {children}
    </section>
  )
}

/**
 * The optional extras, collapsed.
 *
 * `<details>` and not a conditional render, because a closed `<details>` keeps
 * its children in the DOM and `new FormData(form)` therefore still collects
 * anything typed into it and then re-closed. It also needs no state, no
 * JavaScript and no hydration, which matters on the connections this is read on.
 *
 * NEVER PUT A REQUIRED FIELD IN ONE. See the note at the top of this file.
 */
function More({ label, hint, children }: { label: string; hint: string; children: React.ReactNode }) {
  return (
    <details className="group mt-5 border-t border-line pt-4">
      <summary className="cursor-pointer list-none text-sm font-medium text-ink-soft transition marker:content-none hover:text-brand">
        <span className="inline-block w-4 text-brand transition group-open:rotate-90">›</span>
        {label}
        <span className="ml-2 text-xs font-normal text-ink-mute">{hint}</span>
      </summary>
      <div className="mt-4 pl-4">{children}</div>
    </details>
  )
}

function Field({
  label, hint, error, children,
}: { label: string; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <fieldset>
      <legend className="text-lg font-semibold tracking-tight">{label}</legend>
      {hint && <p className="mt-1.5 mb-4 text-sm text-ink-mute">{hint}</p>}
      <div className={hint ? '' : 'mt-4'}>{children}</div>
      {error && <p className="mt-2.5 mb-0 text-sm text-brand">{error}</p>}
    </fieldset>
  )
}

/**
 * A radio rendered as a card.
 *
 * Bare radios on a phone are a 16px target next to a long Bangla line, and this
 * form's two most important questions are both radio groups. The whole card is
 * the label, so the tap target is the row. `peer` drives the checked styling so
 * no state has to be lifted: the form is read with FormData on submit.
 */
function Choice({
  name, value, label, hint,
}: { name: string; value: string; label: string; hint?: string }) {
  return (
    <label className="group relative block cursor-pointer">
      <input type="radio" name={name} value={value} className="peer sr-only" />
      <div className="border border-line bg-paper px-4 py-3 transition peer-checked:border-brand peer-checked:bg-brand-tint peer-focus-visible:ring-2 peer-focus-visible:ring-brand/40 hover:border-brand/50">
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-line-firm/30 transition peer-checked:group-[]:border-brand"
          >
            <span className="h-2 w-2 rounded-full bg-transparent transition group-has-[:checked]:bg-brand" />
          </span>
          <span className="min-w-0">
            <span className="block text-sm leading-snug font-medium text-ink">{label}</span>
            {hint && <span className="mt-0.5 block text-xs text-ink-mute">{hint}</span>}
          </span>
        </div>
      </div>
    </label>
  )
}

function Num({ name, label, hint }: { name: string; label: string; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm text-ink-soft">{label}</span>
      {/* inputMode numeric rather than type=number: the action accepts Bengali
          numerals, and type=number silently discards them on some keyboards. */}
      <input name={name} inputMode="numeric" autoComplete="off" className={inputCls} />
      {hint && <span className="mt-1 block text-xs leading-snug text-ink-mute">{hint}</span>}
    </label>
  )
}

function Success({
  id, mailed, evidence, evidenceErrors, held, lang,
}: { id: string; mailed: boolean; evidence: number; evidenceErrors: string[]; held: boolean; lang: Lang }) {
  const s = strings(lang)
  const f = fmt(lang)
  return (
    <main className="mx-auto max-w-2xl px-5 py-20">
      <h1 className="text-3xl">{s.form.doneTitle}</h1>
      {/* The one screen where the number has to be copyable. It is shown here
          once, it is the only way back to the complaint, and asking someone to
          drag-select six characters of tracking-widest monospace on a phone is
          how a number gets written down wrong. */}
      <div className="mt-8 border border-line bg-paper-dim p-6">
        <p className="mb-1 text-sm text-ink-mute">{s.form.yourId}</p>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <p className="tnum mb-0 font-mono text-4xl font-extrabold tracking-widest text-brand">{id}</p>
          <CopyId
            id={id}
            lang={lang}
            label={s.rv.copyId}
            mono={false}
            className="border border-line bg-paper px-4 py-2.5 text-sm font-medium text-ink-soft hover:border-brand"
          />
        </div>
      </div>
      <p className="mt-6 text-ink-soft">{s.form.keepId}</p>
      <p className="text-ink-soft">
        {mailed ? s.form.mailed : s.form.notMailed}
      </p>
      {evidence > 0 && (
        <p className="text-ink-soft">
          {f.num(evidence)} {s.form.filesAttached}
        </p>
      )}
      {evidenceErrors.length > 0 && (
        <ul className="mb-4 list-disc pl-5 text-sm text-brand">
          {evidenceErrors.map((e, i) => <li key={i}>{e}</li>)}
        </ul>
      )}
      {/* Two genuinely different outcomes, and the reporter has to be told
          which one happened. This used to print one string claiming every
          report is reviewed before publication, which stopped being true when
          0010 removed review and was a false statement to every reporter
          since. `held` is the only case where it is true. */}
      <p className={held ? 'border-l-2 border-brand pl-4 text-ink-soft' : 'text-ink-soft'}>
        {held ? s.form.heldReview : s.form.published}
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href={path(lang, `/track?id=${id}`)} className="bg-brand px-5 py-3 font-medium text-white transition hover:bg-brand-deep">
          {s.form.viewReport}
        </Link>
        <Link href={path(lang, '/')} className="border border-line px-5 py-3 font-medium text-ink-soft transition hover:border-brand hover:text-brand">
          {s.form.backHome}
        </Link>
      </div>
    </main>
  )
}
