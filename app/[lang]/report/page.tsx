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
import FormSteps, { type StepDef } from '@/components/FormSteps'
import KindPicker from '@/components/KindPicker'
import Dropdown from '@/components/Dropdown'
import EvidencePicker from '@/components/EvidencePicker'
import OfficePicker from '@/components/OfficePicker'
import WherePicker from '@/components/WherePicker'

/**
 * Which server-side error keys belong to which step, in step order.
 *
 * Kept beside the step list rather than derived from the JSX, because the JSX
 * cannot be asked. If a field moves between steps this array moves with it, and
 * the cost of forgetting is a rejected submission that lands on the wrong step,
 * not a crash: findIndex simply misses and the reporter stays put.
 */
const STEP_FIELDS: readonly (readonly string[])[] = [
  ['categories'],
  ['officeId', 'district', 'upazila'],
  ['subject', 'narrative', 'occurredOn'],
  ['amountPaid', 'publicBasis', 'serviceResult', 'serviceCost'],
  ['evidenceKinds'],
  ['contactEmail'],
]

/**
 * Counts that a reporter reached a step, at most once per tab.
 *
 * 19 people have opened this form and none has finished it, and the three
 * counters in place cannot say whether they read the first question and left or
 * wrote the whole account and balked at the evidence upload. Those need
 * different fixes, so the drop-off has to be measured rather than guessed at.
 *
 * ONCE PER TAB, because the step rail lets a reporter page back and forth
 * freely, and a counter that rose each time someone re-read a question would
 * report the most revisited step as the most successful one.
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
 *  failure shows its message without jumping the reader to a step. */
const guardedSubmitReport = guarded(submitReport, { ok: false as const, errors: { form: [TRANSPORT_FAILED] } })

export default function ReportPage() {
  const [result, action, pending] = useActionState<SubmitResult | null, FormData>(guardedSubmitReport, null)
  const [cats, setCats] = useState<string[]>([])
  const [basis, setBasis] = useState('')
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

  // ---- Steps -------------------------------------------------------------
  //
  // The form was one column roughly six screens tall, and its own hint admitted
  // it: a panel in the middle read "choose a kind above and the figure boxes
  // will appear here", which is a form apologising for its length. Broken into
  // six steps the reporter answers one question at a time and can see how much
  // is left, which is the thing a long form never tells you.
  //
  // EVERY STEP STAYS MOUNTED. The panels are hidden with `hidden`, never
  // unmounted, so `new FormData(form)` still collects the whole report from the
  // last step. Unmounting would have meant lifting every field into React state
  // and rewriting the server action's contract for a layout change.
  //
  // That is also why the form carries `noValidate`. `subject` and `narrative`
  // are `required` and sit in a display:none panel by the time submit is
  // pressed, and the browser refuses to submit a form holding an invalid
  // control it cannot focus, with no visible error. Constraint validation is
  // instead run per step on the way out of it, where the fields are on screen,
  // and the server action's Zod schema remains the authority it already was.
  const [step, setStep] = useState(0)
  const [furthest, setFurthest] = useState(0)
  const [stepError, setStepError] = useState<string | null>(null)
  const formRef = useRef<HTMLFormElement>(null)

  const steps: StepDef[] = [
    { id: 'kind',  label: s.form.stepKind },
    { id: 'where', label: s.form.stepWhere },
    { id: 'what',  label: s.form.stepWhat },
    { id: 'count', label: s.form.stepCount },
    { id: 'proof', label: s.form.stepProof },
    { id: 'send',  label: s.form.stepSend },
  ]
  const last = steps.length - 1

  // A rejected submission must land the reporter on the step holding the first
  // problem. Showing "please fix the errors" while the offending field is two
  // steps away is the multi-step version of the peek's silent evidence filter:
  // a failure that gives no way to act on it.
  //
  // Adjusted during render against the last result seen, not in an effect. An
  // effect would paint the last step first and then jump, and
  // react-hooks/set-state-in-effect rejects it outright. This is React's own
  // pattern for deriving state from a changed input: it re-renders before the
  // browser paints, so the jump is never visible.
  const [seen, setSeen] = useState(result)
  if (result !== seen) {
    setSeen(result)
    if (result && !result.ok) {
      const bad = Object.keys(result.errors)
      const at = STEP_FIELDS.findIndex(keys => keys.some(k => bad.includes(k)))
      if (at >= 0) {
        setStep(at)
        setFurthest(f => Math.max(f, at))
      }
    }
  }

  /** Runs the browser's own constraint validation, but only over the panel on
   *  screen, and focuses what it rejects. */
  function stepValid(i: number): boolean {
    if (i === 0 && cats.length === 0) {
      setStepError(s.form.pickKindToGo)
      return false
    }
    // The office now starts empty rather than pre-set to a union land office,
    // and it leaves in a hidden input, which browsers exempt from constraint
    // validation. Without this the loop below passes an unanswered required
    // field and the reporter is bounced back here from the submit at the end.
    if (i === 1 && !formRef.current?.querySelector<HTMLInputElement>('input[name="officeId"]')?.value) {
      setStepError(s.form.stepIncomplete)
      return false
    }
    const panel = formRef.current?.querySelector<HTMLElement>(`[data-step="${i}"]`)
    const controls = panel?.querySelectorAll<HTMLInputElement>('input, textarea, select') ?? []
    for (const c of Array.from(controls)) {
      if (!c.checkValidity()) {
        setStepError(s.form.stepIncomplete)
        c.reportValidity()
        return false
      }
    }
    setStepError(null)
    return true
  }

  function go(i: number) {
    setStepError(null)
    setStep(i)
    // The rail is above the fold on a phone only if the page goes back to the
    // top; otherwise step 4 opens halfway down step 3.
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function next() {
    if (!stepValid(step)) return
    const to = Math.min(last, step + 1)
    setFurthest(f => Math.max(f, to))
    reachedStep(steps[to].id)
    go(to)
  }

  if (result?.ok) return <Success id={result.id} mailed={result.mailed} evidence={result.evidence} evidenceErrors={result.evidenceErrors} held={result.held} lang={lang} />

  const err = (k: string) => (result && !result.ok ? result.errors[k]?.[0] : undefined)

  /**
   * Submitted by hand rather than through `<form action={...}>`.
   *
   * React resets an uncontrolled form once its action prop returns, which on a
   * rejected submission threw away everything the reporter had typed: a form
   * this long is not something anyone fills in twice. Dispatching the same
   * action from onSubmit skips that reset, so a failed attempt comes back with
   * every field exactly as it was left and only the errors added. A reload
   * still starts a blank report, which is the one case where starting over is
   * what was asked for.
   *
   * The cost is that the form no longer submits without JavaScript, which it
   * could not do anyway: the category picker and the evidence list are both
   * built in the browser.
   */
  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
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
        className="mt-8"
      >
        {/* Which language the errors should come back in. */}
        <input type="hidden" name="lang" value={lang} />

        <FormSteps steps={steps} current={step} furthest={furthest} onGo={go} lang={lang} />

        <div className="mt-10">
          <div data-step="0" hidden={step !== 0} className="space-y-12">
          <Field label={s.form.qKind} hint={s.form.qKindHint} error={err('categories')}>
            <KindPicker lang={lang} cats={cats} setCats={setCats} />

            {cats.map(id => <input key={id} type="hidden" name="categories" value={id} />)}
          </Field>

          </div>

          <div data-step="1" hidden={step !== 1} className="space-y-12">
          <Field label={s.form.qOffice} error={err('officeId')}>
            <OfficePicker lang={lang} />
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <input name="officeDetail" placeholder={s.form.officeDetail} className={inputCls} />
              <input name="role" placeholder={s.form.role} maxLength={60} className={inputCls} />
            </div>
          </Field>


          <Field label={s.form.qWhere} error={err('district')}>
            <WherePicker lang={lang} selectClass={selectCls} />
          </Field>

          </div>

          <div data-step="2" hidden={step !== 2} className="space-y-12">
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

          {/* Everything below is conditional on the categories chosen above. */}
          </div>

          <div data-step="3" hidden={step !== 3} className="space-y-12">
  {losses.size === 0 && !serviceGrid ? (
    <p className="border border-dashed border-line px-4 py-6 text-center text-sm text-ink-mute">{s.form.pickKindFirst}</p>
  ) : null}

          {losses.has('citizen_money') && (
            <Field label={s.form.money} hint={s.form.moneyHint} error={err('amountPaid')}>
              <div className="grid gap-3 sm:grid-cols-3">
                <Num name="officialFee" label={s.form.officialFee} />
                <Num name="amountAsked" label={s.form.amountAsked} />
                <Num name="amountPaid"  label={s.form.amountPaid} />
              </div>
            </Field>
          )}

          {losses.has('citizen_time') && (
            <Field label={s.form.time} hint={s.form.qHoursHint}>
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
                <Num name="trips"     label={s.form.trips} />
                <Num name="daysLost"  label={s.form.daysLost} />
                {/* Its own question, and its own figure in the ledger. A day of
                    leave is not eight more hours on top of the travelling and the
                    waiting, it is the same hours paid for out of an account the
                    citizen cannot refill. See migration 0018. */}
                <Num name="leaveDays" label={s.form.leaveDays} hint={s.form.leaveDaysHint} />
              </div>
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
              <input name="projectRef" placeholder={s.form.projectRef} className={`${inputCls} mt-3`} />
            </Field>
          )}

          {losses.has('people') && (
            <Field label={s.form.peopleAffected} hint={s.form.peopleHint}>
              <Num name="peopleAffected" label={s.form.approxCount} />
            </Field>
          )}

          {/* The service grid. Two orthogonal questions that used to be one
              conflated field, see lib/model/service.ts for why that mattered. */}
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

              <Field label={s.form.charterDays} hint={s.form.charterHint}>
                <Num name="charterDays" label={s.form.charterUnit} />
              </Field>
            </>
          )}

          {/* Asked of everyone, not only counter reports: being shouted at or
              threatened is true of reports filed under any category, and the
              taxonomy cannot express it. */}
          </div>

          <div data-step="4" hidden={step !== 4} className="space-y-12">
          <Field label={s.form.qAbuse} hint={s.form.qAbuseHint}>
            <div className="grid gap-2 sm:grid-cols-2">
              {ABUSE_KINDS.map(a => (
                <Choice key={a.id} name="abuse" value={a.id} label={pick(a, lang)} />
              ))}
            </div>
          </Field>


          <Field label={s.form.qEvidence} error={err('evidenceKinds')}>
            <div className="flex flex-wrap gap-2">
              {EVIDENCE_KINDS.map(e => (
                <label key={e.id} className="cursor-pointer border border-line px-3 py-1.5 text-sm text-ink-soft transition has-[:checked]:border-brand has-[:checked]:bg-brand has-[:checked]:text-white">
                  <input type="checkbox" name="evidenceKinds" value={e.id} className="sr-only" />
                  {pick(e, lang)}
                </label>
              ))}
            </div>
            <div className="mt-4">
              <EvidencePicker />
            </div>
          </Field>

          </div>

          <div data-step="5" hidden={step !== 5} className="space-y-12">
          <Field label={s.form.qEmail}
                 hint={s.form.emailHint}
                 error={err('contactEmail')}>
            <input type="email" name="contactEmail" placeholder="you@example.com" maxLength={160} className={inputCls + ' max-w-md'} />
            <p className="mt-2 text-xs leading-relaxed text-ink-mute">{s.form.emailNote}</p>
          </Field>

          </div>
        </div>

        {stepError && (
          <p className="mt-8 border border-brand bg-brand-tint px-4 py-3 text-sm text-ink">{stepError}</p>
        )}

        {result && !result.ok && Object.keys(result.errors).length > 0 && (
          <p className="mt-8 border border-brand bg-brand-tint px-4 py-3 text-sm text-ink">
            {/* `form` is not a field, so it never moves the reader to a step.
                It is how lib/action-guard reports a POST that never arrived. */}
            {result.errors.form?.[0] ?? s.form.fixErrors}
          </p>
        )}

        {/* Back on the left, forward on the right, and the submit button exists
            only on the last step. A submit sitting under step two is a submit
            somebody presses. */}
        <div className="mt-10 flex items-center gap-3 border-t border-line pt-6">
          {step > 0 && (
            <button
              type="button"
              onClick={() => go(step - 1)}
              className="border border-line px-5 py-3 font-medium text-ink-soft transition hover:border-brand hover:text-brand"
            >
              {s.form.back}
            </button>
          )}
          <div className="ml-auto">
            {step < last ? (
              <button
                type="button"
                onClick={next}
                className="bg-brand px-6 py-3 font-medium text-white transition hover:bg-brand-deep"
              >
                {s.form.next}
              </button>
            ) : (
              <button
                type="submit" disabled={pending}
                className="bg-brand px-6 py-3 font-medium text-white transition hover:bg-brand-deep disabled:opacity-50"
              >
                {pending ? s.form.submitting : s.form.submit}
              </button>
            )}
          </div>
        </div>
      </form>
    </main>
  )
}

const inputCls ='w-full border border-line bg-paper px-3 py-2.5 text-ink outline-none transition placeholder:text-ink-mute focus:border-brand'
const selectCls = inputCls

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
