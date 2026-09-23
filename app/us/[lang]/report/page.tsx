'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { startTransition, useActionState, useRef, useState } from 'react'
import { guarded } from '@/lib/action-guard'
import { isUsLang, path, strings, type UsLang } from '@/lib/us-i18n'
import { usOfficeById } from '@/lib/registry/us-offices'
import UsOfficePicker from '@/components/UsOfficePicker'
import UsWherePicker from '@/components/UsWherePicker'
import { submitUsReport, type UsSubmitResult } from './actions'

/**
 * The US report form. Sibling of `app/[lang]/report/quick/page.tsx`, not of
 * the full eleven-question `app/[lang]/report/page.tsx` — BD's own funnel
 * data is the reason: the full form has never once been finished (see
 * README's `/report` row), and the two-minute record is the version that
 * works. Building the US surface's FIRST form as the version BD already
 * proved out is the same product judgement, not a smaller one.
 *
 * Same schema, same action, same mechanism as BD's: office, one figure, what
 * happened, and the form builds the subject/narrative sentence itself. No
 * "US edition" framing, same as every other page on this surface.
 */

type ScenarioId = 'paid' | 'refused' | 'waiting'

const SCENARIOS: Record<ScenarioId, { categories: string[]; result: string; cost: string }> = {
  paid:     { categories: ['overcharge'], result: 'received', cost: 'money' },
  refused:  { categories: ['bribe'],      result: 'denied',   cost: 'refused' },
  waiting:  { categories: ['delay'],      result: 'pending',  cost: 'runaround' },
}

const inputCls = 'w-full border border-line bg-paper px-3 py-2.5 text-ink outline-none transition placeholder:text-ink-mute focus:border-brand'
const selectCls = inputCls

function todayLocal(): string {
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

function asNumber(s: string): number | undefined {
  const n = Number(s.replace(/[,\s]/g, ''))
  return Number.isFinite(n) ? n : undefined
}

function readQuery(): URLSearchParams | null {
  if (typeof window === 'undefined') return null
  try { return new URLSearchParams(window.location.search) } catch { return null }
}

const TRANSPORT_FAILED_EN = 'Could not submit, the connection failed. Please try again.'
const TRANSPORT_FAILED_ES = 'No se pudo enviar, hubo un problema de conexión. Inténtalo de nuevo.'

export default function UsReportPage() {
  const raw = String(useParams()?.lang ?? 'en')
  const lang: UsLang = isUsLang(raw) ? raw : 'en'
  const s = strings(lang)
  const p = (href: string) => path(lang, href)

  const guardedSubmit = guarded<UsSubmitResult>(submitUsReport, {
    ok: false, errors: { form: [lang === 'es' ? TRANSPORT_FAILED_ES : TRANSPORT_FAILED_EN] },
  })
  const [result, action, pending] = useActionState<UsSubmitResult | null, FormData>(guardedSubmit, null)

  const params = readQuery()
  const [office, setOffice] = useState<string>(() => params?.get('office') ?? '')
  const [scenario, setScenario] = useState<ScenarioId>(() => {
    const v = params?.get('scenario')
    return v === 'refused' || v === 'waiting' || v === 'paid' ? v : 'paid'
  })
  const [amount, setAmount] = useState<string>(() => params?.get('amount') ?? '')
  const [days, setDays] = useState<string>(() => params?.get('days') ?? '')
  const [formError, setFormError] = useState<string | null>(null)
  const formRef = useRef<HTMLFormElement>(null)

  const officeRow = usOfficeById(office)

  if (result?.ok) {
    return <Success id={result.id} held={result.held} lang={lang} />
  }

  function buildCopy(): { subject: string; narrative: string } {
    const name = officeRow?.en ?? office
    const es = lang === 'es'
    const amt = amount.trim()
    const d = days.trim()
    const dayPhrase = es ? (d ? `${d} día(s)` : 'un día') : (d ? `${d} day(s)` : 'a day')
    let subject: string
    let narrative: string
    if (scenario === 'paid') {
      subject = es ? `${name} — cobro excesivo` : `${name} — overcharging`
      narrative = es
        ? `Tuve que pagar $${amt} en ${name}, más de la tarifa publicada. Reportado a través del registro de dos minutos en somossha.me.`
        : `I had to pay $${amt} for a service at ${name}, above the posted fee. Filed through the two-minute record on somossha.me.`
    } else if (scenario === 'refused') {
      subject = es ? `${name} — pidieron dinero, no recibí el servicio` : `${name} — money demanded, no service`
      narrative = es
        ? `En ${name} me pidieron dinero para el servicio; me negué y no lo recibí. Me costó ${dayPhrase}. Reportado a través del registro de dos minutos en somossha.me.`
        : `Money was demanded for a service at ${name}; I refused and did not get it. It cost ${dayPhrase}. Filed through the two-minute record on somossha.me.`
    } else {
      subject = es ? `${name} — sin servicio, me enviaron de un lado a otro` : `${name} — no service, runaround`
      narrative = es
        ? `En ${name} me han enviado de un lado a otro y todavía no he recibido el servicio. Me ha costado ${dayPhrase}. Reportado a través del registro de dos minutos en somossha.me.`
        : `At ${name} I was sent back and forth and still have not received the service. It has cost ${dayPhrase}. Filed through the two-minute record on somossha.me.`
    }
    return { subject, narrative }
  }

  function formValid(): boolean {
    if (!office) { setFormError(s.quick.errOffice); return false }
    if (scenario === 'paid') {
      const n = asNumber(amount)
      if (n === undefined || n <= 0) { setFormError(s.quick.errAmount); return false }
    }
    setFormError(null)
    return true
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (result && !result.ok) return
    if (!formValid()) return
    if (!formRef.current) return
    const fd = new FormData(formRef.current)
    fd.set('lang', lang)
    const sc = SCENARIOS[scenario]
    fd.delete('categories')
    fd.append('categories', sc.categories[0])
    fd.set('serviceResult', sc.result)
    fd.set('serviceCost', sc.cost)
    fd.delete('evidenceKinds')
    fd.append('evidenceKinds', 'none')
    if (scenario === 'paid') {
      fd.set('amountPaid', amount.trim())
      fd.delete('daysLost'); fd.delete('trips')
    } else {
      const n = asNumber(days)
      if (n !== undefined && n > 0) { fd.set('daysLost', String(n)); fd.delete('trips') }
      else { fd.set('trips', '1'); fd.delete('daysLost') }
    }
    const { subject, narrative } = buildCopy()
    fd.set('subject', subject)
    fd.set('narrative', narrative)
    const note = String(fd.get('note') ?? '').trim()
    if (note) fd.set('narrative', `${narrative}\n\n${note}`)
    try {
      const src = sessionStorage.getItem('somossha-src')
      if (src) fd.append('src', src)
    } catch { /* private mode denies storage; attribution is not worth a throw */ }
    startTransition(() => action(fd))
  }

  return (
    <main className="shell mx-auto max-w-3xl py-14">
      <h1 className="text-3xl">{s.quick.title}</h1>
      <p className="mt-3 max-w-2xl text-ink-soft">{s.quick.lead}</p>

      <form ref={formRef} onSubmit={onSubmit} noValidate className="mt-10 space-y-10">
        <fieldset>
          <legend className="text-lg font-semibold tracking-tight">{s.form.qOffice}</legend>
          <div className="mt-4">
            <UsOfficePicker lang={lang} value={office} onChange={setOffice} />
          </div>
        </fieldset>

        <fieldset>
          <legend className="text-lg font-semibold tracking-tight">{s.form.qWhere}</legend>
          <div className="mt-4">
            <UsWherePicker lang={lang} selectClass={selectCls} />
          </div>
        </fieldset>

        <fieldset>
          <legend className="text-lg font-semibold tracking-tight">{s.quick.qWhat}</legend>
          <div className="mt-4 space-y-2">
            {(['paid', 'refused', 'waiting'] as const).map(id => (
              <label key={id} className="group relative block cursor-pointer">
                <input type="radio" name="scenario" value={id}
                       checked={scenario === id}
                       onChange={() => setScenario(id)}
                       className="peer sr-only" />
                <div className="border border-line bg-paper px-4 py-3 transition peer-checked:border-brand peer-checked:bg-brand-tint peer-focus-visible:ring-2 peer-focus-visible:ring-brand/40 hover:border-brand/50">
                  <span className="block text-sm leading-snug font-medium text-ink">
                    {s.quick[id === 'paid' ? 'coin1' : id === 'refused' ? 'coin2' : 'coin3']}
                  </span>
                </div>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          {scenario === 'paid' ? (
            <>
              <legend className="text-lg font-semibold tracking-tight">{s.quick.qAmount}</legend>
              <p className="mt-1.5 mb-4 text-sm text-ink-mute">{s.quick.qAmountHint}</p>
              <input name="amount" inputMode="numeric" autoComplete="off"
                     value={amount} onChange={e => setAmount(e.target.value)}
                     placeholder="120" className={inputCls + ' max-w-xs'} />
              <input type="hidden" name="occurredOn" value={todayLocal()} />
            </>
          ) : (
            <>
              <legend className="text-lg font-semibold tracking-tight">{s.quick.qDays}</legend>
              <p className="mt-1.5 mb-4 text-sm text-ink-mute">{s.quick.qDaysHint}</p>
              <input name="days" inputMode="numeric" autoComplete="off"
                     value={days} onChange={e => setDays(e.target.value)}
                     placeholder="15" className={inputCls + ' max-w-xs'} />
              <input type="hidden" name="occurredOn" value={todayLocal()} />
            </>
          )}
        </fieldset>

        <fieldset>
          <legend className="text-lg font-semibold tracking-tight">{s.quick.note}</legend>
          <input name="note" maxLength={400} placeholder={s.quick.notePh} className={inputCls + ' mt-4'} />
        </fieldset>

        <p className="text-sm text-ink-mute">{s.quick.privacy}</p>

        {formError && (
          <p className="border border-brand bg-brand-tint px-4 py-3 text-sm text-ink">{formError}</p>
        )}
        {result && !result.ok && Object.keys(result.errors).length > 0 && (
          <p className="border border-brand bg-brand-tint px-4 py-3 text-sm text-ink">
            {result.errors.form?.[0] ?? Object.values(result.errors).flat()[0]}
          </p>
        )}

        <div className="flex items-center border-t border-line pt-6">
          <button type="submit" disabled={pending}
                  className="w-full bg-brand px-6 py-4 text-base font-medium text-white transition hover:bg-brand-deep disabled:opacity-50 sm:w-auto sm:px-8">
            {pending ? s.form.submitting : s.form.submit}
          </button>
        </div>
      </form>

      <p className="mt-12 border-t border-line pt-6 text-sm text-ink-mute">
        {s.report.untilThen}{' '}
        <Link href={p('/fee')} className="text-brand underline">{s.report.cta}</Link>
      </p>
    </main>
  )
}

function Success({ id, held, lang }: { id: string; held: boolean; lang: UsLang }) {
  const s = strings(lang)
  const p = (href: string) => path(lang, href)
  return (
    <main className="mx-auto max-w-2xl px-5 py-20">
      <h1 className="text-3xl">{s.form.doneTitle}</h1>
      <div className="mt-8 border border-line bg-paper-dim p-6">
        <p className="mb-1 text-sm text-ink-mute">{s.quick.doneLead}</p>
        <p className="tnum mb-0 font-mono text-4xl font-extrabold tracking-widest text-brand">{id}</p>
      </div>
      <p className="mt-6 text-ink-soft">{s.form.keepId}</p>
      <p className={held ? 'border-l-2 border-brand pl-4 text-ink-soft' : 'text-ink-soft'}>
        {held ? s.form.heldReview : s.form.published}
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href={p('/report')} className="bg-brand px-5 py-3 font-medium text-white transition hover:bg-brand-deep">
          {s.quick.recordAnother}
        </Link>
        <Link href={p('/')} className="border border-line px-5 py-3 font-medium text-ink-soft transition hover:border-brand hover:text-brand">
          {s.form.backHome}
        </Link>
      </div>
    </main>
  )
}
