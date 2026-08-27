'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { startTransition, useActionState, useMemo, useState } from 'react'
import { isLang, path, pick, strings, type Lang } from '@/lib/i18n'
import { ABUSE_KINDS, COST_HINTS, SERVICE_COSTS, SERVICE_RESULTS, type ServiceCost } from '@/lib/model/service'
import { DIVISIONS, districtsIn, type DivisionId } from '@/lib/registry/geography'
import OfficePicker from '@/components/OfficePicker'
import { submitServiceLog, type LogResult } from './actions'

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
 * Kept deliberately short. The report form is four screens because a complaint
 * has to stand up; this one has to be finishable by somebody who had a perfectly
 * ordinary morning and has no particular reason to bother.
 */
export default function ServedPage() {
  const [result, action, pending] = useActionState<LogResult | null, FormData>(submitServiceLog, null)
  const [division, setDivision] = useState<DivisionId>('dhaka')
  const raw = String(useParams()?.lang ?? 'bn')
  const lang: Lang = isLang(raw) ? raw : 'bn'
  const s = strings(lang)
  const districts = useMemo(() => districtsIn(division), [division])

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
    <main className="mx-auto max-w-2xl px-5 py-14 sm:px-6">
      <h1 className="text-3xl">{s.served.title}</h1>
      <p className="mt-3 text-lg leading-relaxed text-ink-soft">{s.served.lead}</p>

      <div className="mt-8 rounded-2xl border border-line bg-paper-dim p-5 sm:p-6">
        <h2 className="mb-2 text-sm font-semibold tracking-wide text-ink-mute uppercase">
          {s.served.whyTitle}
        </h2>
        <p className="mb-3 text-sm leading-relaxed text-ink-soft">{s.served.why}</p>
        <p className="mb-0 text-sm font-medium text-ink">{s.served.notAccusation}</p>
      </div>

      <form onSubmit={onSubmit} className="mt-10 space-y-9">
        <input type="hidden" name="lang" value={lang} />

        <Field label={s.served.qOffice} error={err('officeId')}>
          <OfficePicker lang={lang} />
        </Field>

        <Field label={s.form.qWhere} error={err('district')}>
          <div className="grid gap-3 sm:grid-cols-3">
            <select
              name="division" value={division} required className={selectCls}
              onChange={e => setDivision(e.target.value as DivisionId)}
            >
              {DIVISIONS.map(d => <option key={d.id} value={d.id}>{pick(d, lang)}</option>)}
            </select>
            <select name="district" required className={selectCls} key={division}>
              {districts.map(d => <option key={d.id} value={d.id}>{pick(d, lang)}</option>)}
            </select>
            <input name="upazila" placeholder={s.form.upazila} maxLength={60} className={inputCls} />
          </div>
        </Field>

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

        {/* The same time questions the complaint form asks. A rate is only
            comparable if both sides of it are measured the same way: "people
            who got served spent N hours, people who did not spent M" is the
            whole point of keeping this denominator. See migration 0018. */}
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

        <div className="flex flex-wrap items-center gap-4 pt-2">
          <button
            type="submit" disabled={pending}
            className="rounded-lg bg-brand px-6 py-3 font-medium text-white transition hover:bg-brand-deep disabled:opacity-60"
          >
            {pending ? s.served.sending : s.served.submit}
          </button>
          <Link href={path(lang, '/report')} className="text-sm text-ink-mute underline-offset-4 hover:text-brand hover:underline">
            {s.served.problemInstead}
          </Link>
        </div>
      </form>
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
        <Link href={path(lang, '/served')} className="rounded-lg border border-line px-5 py-2.5 text-sm transition hover:border-brand hover:text-brand">
          {s.served.another}
        </Link>
        <Link href={path(lang, '/')} className="rounded-lg bg-brand px-5 py-2.5 text-sm font-medium text-white transition hover:bg-brand-deep">
          {s.served.toLedger}
        </Link>
      </div>
    </main>
  )
}

const inputCls  = 'w-full rounded-md border border-line bg-paper px-3 py-2.5 text-ink outline-none transition placeholder:text-ink-mute focus:border-brand'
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
      <div className="rounded-xl border border-line bg-paper px-4 py-3 transition peer-checked:border-brand peer-checked:bg-brand-tint peer-focus-visible:ring-2 peer-focus-visible:ring-brand/40 hover:border-brand/50">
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
