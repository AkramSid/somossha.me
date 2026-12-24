'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { startTransition, useActionState, useRef, useState } from 'react'
import { guarded, TRANSPORT_FAILED } from '@/lib/action-guard'
import { fmt } from '@/lib/format'
import { isLang, path, pick, strings, type Lang } from '@/lib/i18n'
import { ABUSE_KINDS, COST_HINTS, MIN_FOR_RATE, SERVICE_COSTS, SERVICE_RESULTS, type ServiceCost } from '@/lib/model/service'
import FormSteps, { type StepDef } from '@/components/FormSteps'
import OfficePicker from '@/components/OfficePicker'
import WherePicker from '@/components/WherePicker'
import { submitServiceLog, type LogResult } from './actions'

/** Which server-side field belongs to which panel, so a rejected submission can
 *  land on the step holding the first problem rather than on the last one. Same
 *  construction as the complaint form. */
const STEP_FIELDS: readonly (readonly string[])[] = [
  ['officeId', 'district', 'upazila'],
  ['service', 'occurredOn', 'serviceResult', 'serviceCost'],
  ['visits', 'daysTaken', 'travelHours', 'waitHours', 'otherHours', 'leaveDays', 'officialFee', 'amountPaid', 'charterDays'],
  ['abuse', 'note'],
]

/** See lib/action-guard.ts. `form` is not a field name, so a transport
 *  failure shows its message without jumping the reader to a step. */
const guardedSubmitServiceLog = guarded(submitServiceLog, { ok: false as const, errors: { form: [TRANSPORT_FAILED] } })

/**
 * The positive path: a visit to a public office that carried no accusation.
 *
 * This form exists for one reason, and it is a statistical one. Every rate on
 * this site divides by the pool of people who filed, and until now that pool
 * was complainants only. Nobody files a complaint when the trade licence takes
 * an hour at the printed fee, so a share computed over complaints describes the
 * complaint box and nothing else. Widening the pool is what lets the front page
 * publish a percentage at all.
 *
 * Kept deliberately short. The complaint form is six steps because a complaint
 * has to stand up; this one is four, because it has to be finishable by somebody
 * who had a perfectly ordinary morning and has no particular reason to bother.
 *
 * IT IS STEPPED FOR THE SAME REASON THE COMPLAINT FORM IS. This was one column
 * of nine question groups, which on a phone is a page you scroll and scroll and
 * never appear to be finishing. The rail replaces "how much more of this is
 * there" with an answer, and that matters more here than on the complaint form:
 * nobody abandons a complaint about being robbed, and everybody abandons a
 * survey about a morning that went fine.
 *
 * Every panel stays mounted, hidden rather than unrendered, so the whole thing
 * still submits as one FormData and nothing typed on step one is lost by the
 * time step four is reached.
 */
export default function ServedPage() {
  const [result, action, pending] = useActionState<LogResult | null, FormData>(guardedSubmitServiceLog, null)
  const raw = String(useParams()?.lang ?? 'bn')
  const lang: Lang = isLang(raw) ? raw : 'bn'
  const s = strings(lang)

  const [step, setStep] = useState(0)
  const [furthest, setFurthest] = useState(0)
  const [stepError, setStepError] = useState<string | null>(null)
  const formRef = useRef<HTMLFormElement>(null)

  const steps: StepDef[] = [
    { id: 'where', label: s.form.stepWhere },
    { id: 'visit', label: s.form.stepVisit },
    { id: 'count', label: s.form.stepCount },
    { id: 'send',  label: s.form.stepSend },
  ]
  const last = steps.length - 1

  // Derived during render against the last result seen, not in an effect: an
  // effect would paint the wrong step first and then jump, and
  // react-hooks/set-state-in-effect rejects it outright. See the long note on
  // the same block in app/[lang]/report/page.tsx.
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

  /** The browser's own constraint validation, over the panel on screen only. */
  function stepValid(i: number): boolean {
    // The office leaves in a hidden input and starts empty, and browsers exempt
    // hidden inputs from constraint validation. See the report form's copy of
    // this check for the full note.
    if (i === 0 && !formRef.current?.querySelector<HTMLInputElement>('input[name="officeId"]')?.value) {
      setStepError(s.form.stepIncomplete)
      return false
    }
    if (i === 0 && !formRef.current?.querySelector<HTMLInputElement>('input[name="district"]')?.value) {
      setStepError(s.form.pickDistrict)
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
    // Otherwise step three opens halfway down step two on a phone.
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function next() {
    if (!stepValid(step)) return
    const to = Math.min(last, step + 1)
    setFurthest(f => Math.max(f, to))
    go(to)
  }

  if (result?.ok) return <Done lang={lang} />

  const err = (k: string) => (result && !result.ok ? result.errors[k]?.[0] : undefined)

  // Dispatched from onSubmit rather than through `<form action={...}>`, for the
  // same reason as the report form: React resets an uncontrolled form when the
  // action prop returns, which throws away what was typed on a rejected submit.
  // See app/[lang]/report/page.tsx for the full note.
  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    startTransition(() => action(data))
  }

  return (
    <main className="shell py-14">
      <h1 className="text-3xl">{s.served.title}</h1>
      <p className="mt-3 max-w-3xl text-lg leading-relaxed text-ink-soft">{s.served.lead}</p>

      {/* The reason to fill this in stays ABOVE the form on every width. The
          reference panels beside it are for a reader who wants them; this one
          is the argument for answering at all, and it is not optional reading. */}
      <div className="mt-8 max-w-3xl border border-line bg-paper-dim p-5 sm:p-6">
        <h2 className="mb-2 text-sm font-semibold tracking-wide text-ink-mute uppercase">
          {s.served.whyTitle}
        </h2>
        <p className="mb-3 text-sm leading-relaxed text-ink-soft">{s.served.why}</p>
        <p className="mb-0 text-sm font-medium text-ink">{s.served.notAccusation}</p>
      </div>

      {/* The form holds a readable measure; the page uses the full shell. On a
          phone the aside falls below the form, which is the right order: the
          task first, the reference material after it. */}
      <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,36rem)_minmax(0,1fr)]">
      <div>
      <form ref={formRef} onSubmit={onSubmit} noValidate>
        <input type="hidden" name="lang" value={lang} />

        <FormSteps steps={steps} current={step} furthest={furthest} onGo={go} lang={lang} />

        <div data-step="0" hidden={step !== 0} className="mt-10 space-y-9">
        <Field label={s.served.qOffice} error={err('officeId')}>
          <OfficePicker lang={lang} />
        </Field>

        <Field label={s.form.qWhere} error={err('district')}>
          <WherePicker lang={lang} selectClass={selectCls} />
        </Field>
        </div>

        <div data-step="1" hidden={step !== 1} className="mt-10 space-y-9">
        <Field label={s.served.qService} hint={s.served.qServiceHint}>
          <input name="service" maxLength={120} className={inputCls} autoComplete="off" />
        </Field>

        <Field label={s.served.qWhen} error={err('occurredOn')}>
          <input type="date" name="occurredOn" required max={today()} className={inputCls} />
        </Field>

        <Field label={s.form.svcResult} error={err('serviceResult')}>
          <div className="grid gap-2 sm:grid-cols-2">
            {SERVICE_RESULTS.map(r => (
              <Choice key={r.id} name="serviceResult" value={r.id} label={pick(r, lang)} />
            ))}
          </div>
        </Field>

        <Field label={s.form.svcCost} error={err('serviceCost')}>
          <div className="grid gap-2">
            {SERVICE_COSTS.map(c => (
              <Choice
                key={c.id} name="serviceCost" value={c.id}
                label={pick(c, lang)}
                hint={pick(COST_HINTS[c.id as ServiceCost], lang)}
              />
            ))}
          </div>
        </Field>
        </div>

        {/* The same time questions the complaint form asks. A rate is only
            comparable if both sides of it are measured the same way: "people
            who got served spent N hours, people who did not spent M" is the
            whole point of keeping this denominator. See migration 0018. */}
        <div data-step="2" hidden={step !== 2} className="mt-10 space-y-9">
        <Field label={s.form.money}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Num name="visits" label={s.served.qVisits} />
            <Num name="daysTaken" label={s.served.qDays} />
            <Num name="travelHours" label={s.form.travelHours} />
            <Num name="waitHours" label={s.form.waitHours} />
            <Num name="otherHours" label={s.form.otherHours} />
            <Num name="leaveDays" label={s.form.leaveDays} />
            <Num name="officialFee" label={s.served.qFee} />
            <Num name="amountPaid" label={s.served.qPaid} />
          </div>
        </Field>

        <Field label={s.form.charterDays} hint={s.form.charterHint}>
          <Num name="charterDays" label={s.form.charterUnit} />
        </Field>
        </div>

        <div data-step="3" hidden={step !== 3} className="mt-10 space-y-9">
        <Field label={s.form.qAbuse} hint={s.form.qAbuseHint}>
          <div className="grid gap-2 sm:grid-cols-2">
            {ABUSE_KINDS.map(a => (
              <Choice key={a.id} name="abuse" value={a.id} label={pick(a, lang)} />
            ))}
          </div>
        </Field>

        <Field label={s.served.qNote} hint={s.served.qNoteHint}>
          <input name="note" maxLength={280} className={inputCls} autoComplete="off" />
        </Field>

        <p className="mb-0">
          <Link href={path(lang, '/report')} className="text-sm text-ink-mute underline-offset-4 hover:text-brand hover:underline">
            {s.served.problemInstead}
          </Link>
        </p>
        </div>

        {stepError && (
          <p className="mt-8 mb-0 border border-brand bg-brand-tint px-4 py-3 text-sm text-ink">{stepError}</p>
        )}
        {result && !result.ok && (
          <p className="mt-8 mb-0 border border-brand bg-brand-tint px-4 py-3 text-sm text-ink">
            {result.errors.form?.[0] ?? s.form.fixErrors}
          </p>
        )}

        {/* Back left, forward right, and the submit exists only on the last
            step. A submit sitting under step two is a submit somebody presses. */}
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
                className="bg-brand px-6 py-3 font-medium text-white transition hover:bg-brand-deep disabled:opacity-60"
              >
                {pending ? s.served.sending : s.served.submit}
              </button>
            )}
          </div>
        </div>
      </form>
      </div>

      <aside className="max-w-2xl space-y-6">
        <section className="border border-line bg-paper-dim p-5">
          <h2 className="text-lg">{s.served.rateTitle}</h2>
          <p className="mt-2 mb-0 text-sm leading-relaxed text-ink-soft">
            {s.served.rateNote(fmt(lang).num(MIN_FOR_RATE))}
          </p>
        </section>

        <section className="border border-line bg-paper-dim p-5">
          <h2 className="text-lg">{s.served.keptTitle}</h2>
          <p className="mt-2 mb-0 text-sm leading-relaxed text-ink-soft">{s.served.keptNote}</p>
        </section>

        <section className="border border-line bg-paper-dim p-5">
          <h2 className="text-lg">{s.served.pairTitle}</h2>
          <p className="mt-2 mb-4 text-sm leading-relaxed text-ink-soft">{s.served.pairNote}</p>
          <p className="mb-0 text-sm">
            <Link href={path(lang, '/transparency')} className="text-brand underline">{s.nav.grid}</Link>
            {' · '}
            <Link href={path(lang, '/offices')} className="text-brand underline">{s.nav.offices}</Link>
          </p>
        </section>
      </aside>
      </div>
    </main>
  )
}

/** Today in the input's own format, so a visit cannot be logged in the future. */
function today(): string {
  return new Date().toISOString().slice(0, 10)
}

function Done({ lang }: { lang: Lang }) {
  const s = strings(lang)
  return (
    <main className="mx-auto max-w-xl px-5 py-20">
      <h1 className="text-3xl">{s.served.doneTitle}</h1>
      <p className="mt-4 text-ink-soft">{s.served.doneNote}</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href={path(lang, '/served')} className="border border-line px-5 py-2.5 text-sm transition hover:border-brand hover:text-brand">
          {s.served.another}
        </Link>
        <Link href={path(lang, '/')} className="bg-brand px-5 py-2.5 text-sm font-medium text-white transition hover:bg-brand-deep">
          {s.served.toLedger}
        </Link>
      </div>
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

function Num({ name, label }: { name: string; label: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm text-ink-soft">{label}</span>
      {/* inputMode numeric rather than type=number: the action accepts Bengali
          numerals and type=number silently discards them on some keyboards. */}
      <input name={name} inputMode="numeric" autoComplete="off" className={inputCls} />
    </label>
  )
}

function Choice({
  name, value, label, hint,
}: { name: string; value: string; label: string; hint?: string }) {
  return (
    <label className="group relative block cursor-pointer">
      <input type="radio" name={name} value={value} className="peer sr-only" />
      <div className="border border-line bg-paper px-4 py-3 transition peer-checked:border-brand peer-checked:bg-brand-tint peer-focus-visible:ring-2 peer-focus-visible:ring-brand/40 hover:border-brand/50">
        <div className="flex items-start gap-3">
          <span aria-hidden="true" className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-line-firm/30">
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
