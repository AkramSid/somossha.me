'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { startTransition, useActionState, useRef, useState } from 'react'
import { guarded, TRANSPORT_FAILED } from '@/lib/action-guard'
import { isLang, path, pick, strings, type Lang } from '@/lib/i18n'
import { officeById, type Office } from '@/lib/registry/offices'
import { districtById } from '@/lib/registry/geography'
import OfficePicker from '@/components/OfficePicker'
import WherePicker from '@/components/WherePicker'
import { submitReport, type SubmitResult } from '../actions'

/**
 * TWO MINUTES. The full form has eleven required questions and has never filed,
 * because eleven questions about a bad morning at a counter is a homework
 * assignment. Same schema, same action, same ledger: this page asks for the
 * OFFICE, WHAT HAPPENED, and ONE NUMBER, and builds subject and narrative from
 * the office registry and the reporter's own answer.
 *
 * The template must not sound generated. A machine-made sentence that reads as
 * one is exactly the answer a real citizen never writes, so the narrative is
 * assembled from the office name the reporter chose and the figure they gave —
 * the two facts they typed — with the plainest sentence frame around them.
 *
 * Prefill comes in the URL. `?office=...&scenario=...&amount=...&days=...&district=...`
 * lets a Reddit comment or a fee page hand over a half-finished record, so the
 * two minutes are only the parts nobody can guess for the reporter.
 */

type ScenarioId = 'paid' | 'refused' | 'waiting'

const SCENARIOS: Record<ScenarioId, {
  categories: string[]
  result: string
  cost: string
}> = {
  // Bribery money collected above the fee: the category is overcharge, the
  // grid says they got the service and it cost money.
  paid:     { categories: ['overcharge'], result: 'received', cost: 'money' },
  // A demand was made and refused: that is a bribery report, and on the grid
  // they were denied the service rather than served.
  refused:  { categories: ['ghush'],      result: 'denied',   cost: 'refused' },
  // Sent back and forth and still waiting: deliberate delay, never finished.
  waiting:  { categories: ['delay'],      result: 'pending',  cost: 'runaround' },
}

const inputCls = 'w-full border border-line bg-paper px-3 py-2.5 text-ink outline-none transition placeholder:text-ink-mute focus:border-brand'
const selectCls = inputCls

/** Today, in the reporter's own timezone (toISOString would burn a day in +0600). */
function todayLocal(): string {
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

/** Accept what the server accepts: Bengali numerals, commas and spaces stripped. */
function asNumber(s: string): number | undefined {
  const ascii = s.replace(/[০-৯]/g, d => String(d.charCodeAt(0) - 0x09e6)).replace(/[,\s]/g, '')
  const n = Number(ascii)
  return Number.isFinite(n) ? n : undefined
}

function readQuery(): URLSearchParams | null {
  if (typeof window === 'undefined') return null
  try { return new URLSearchParams(window.location.search) } catch { return null }
}

const guardedSubmitReport = guarded(submitReport, { ok: false as const, errors: { form: [TRANSPORT_FAILED] } })

export default function QuickReportPage() {
  const [result, action, pending] = useActionState<SubmitResult | null, FormData>(guardedSubmitReport, null)
  const raw = String(useParams()?.lang ?? 'bn')
  const lang: Lang = isLang(raw) ? raw : 'bn'
  const s = strings(lang)

  const params = readQuery()
  const [office, setOffice] = useState<string>(() => params?.get('office') ?? '')
  const [scenario, setScenario] = useState<ScenarioId>(() => {
    const v = params?.get('scenario')
    return v === 'refused' || v === 'waiting' || v === 'paid' ? v : 'paid'
  })
  const [amount, setAmount] = useState<string>(() => params?.get('amount') ?? '')
  const [days, setDays] = useState<string>(() => params?.get('days') ?? '')
  const [district] = useState<string>(() => params?.get('district') ?? '')
  const [formError, setFormError] = useState<string | null>(null)
  const formRef = useRef<HTMLFormElement>(null)

  const officeRow: Office | undefined = officeById(office)
  const division = districtById(district)?.division

  if (result?.ok) {
    return <Success id={result.id} held={result.held} lang={lang} />
  }

  function buildCopy(): { subject: string; narrative: string } {
    const name = pick(officeRow, lang)
    const bn = lang === 'bn'
    const amt = amount.trim()
    const d = days.trim()
    const dayPhrase = bn
      ? (d ? `${d} দিন` : 'এক দিন')
      : (d ? `${d} day(s)` : 'a day')
    let subject: string
    let narrative: string
    if (scenario === 'paid') {
      subject = bn ? `${name}: অতিরিক্ত ফি` : `${name}: overcharging`
      narrative = bn
        ? `${name} থেকে সেবা নিতে নির্ধারিত ফি-র বাইরে ${amt} টাকা বেশি দিতে হয়েছে। রেকর্ডটি somossha.me-র দুই মিনিটের ফর্ম থেকে জমা দেওয়া।`
        : `I had to pay ${amt} taka above the official fee for a service at ${name}. Filed through the two-minute record on somossha.me.`
    } else if (scenario === 'refused') {
      subject = bn ? `${name}: টাকা দাবি, সেবা পাইনি` : `${name}: money demanded, no service`
      narrative = bn
        ? `${name} থেকে সেবা নিতে টাকা দাবি করা হয়েছিল, আমি দিইনি এবং সেবাটিও পাইনি। ${dayPhrase} নষ্ট হয়েছে। রেকর্ডটি somossha.me-র দুই মিনিটের ফর্ম থেকে জমা দেওয়া।`
        : `Money was demanded for a service at ${name}; I refused and did not get it. It cost ${dayPhrase}. Filed through the two-minute record on somossha.me.`
    } else {
      subject = bn ? `${name}: সেবা পাইনি, ঘোরানো হয়েছে` : `${name}: no service, runaround`
      narrative = bn
        ? `${name} থেকে সেবা নিতে বারবার ঘোরানো হয়েছে, এখনো পাইনি। ${dayPhrase} নষ্ট হয়েছে। রেকর্ডটি somossha.me-র দুই মিনিটের ফর্ম থেকে জমা দেওয়া।`
        : `At ${name} I was sent back and forth and still have not received the service. It has cost ${dayPhrase}. Filed through the two-minute record on somossha.me.`
    }
    return { subject, narrative }
  }

  function formValid(): boolean {
    if (!office) { setFormError(s.quick.errOffice); return false }
    if (!formRef.current?.querySelector<HTMLInputElement>('input[name="district"]')?.value) {
      setFormError(s.form.pickDistrict)
      return false
    }
    if (scenario === 'paid') {
      const n = asNumber(amount)
      if (n === undefined || n <= 0) { setFormError(s.quick.errAmount); return false }
    }
    setFormError(null)
    return true
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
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
    <main className="mx-auto max-w-3xl px-5 py-14 sm:px-6">
      <h1 className="text-3xl">{s.quick.title}</h1>
      <p className="mt-3 max-w-2xl text-ink-soft">{s.quick.lead}</p>

      <form ref={formRef} onSubmit={onSubmit} noValidate className="mt-10 space-y-10">
        {/* Which office. */}
        <fieldset>
          <legend className="text-lg font-semibold tracking-tight">{s.form.qOffice}</legend>
          <div className="mt-4">
            <OfficePicker lang={lang} value={office} onChange={setOffice} />
          </div>
        </fieldset>

        {/* Which district: the ledger counts by place, and offices span district
            boundaries. One select, prefilled when the link says so. */}
        <fieldset>
          <legend className="text-lg font-semibold tracking-tight">{s.form.qWhere}</legend>
          <div className="mt-4">
            <WherePicker lang={lang} division={division} district={district} selectClass={selectCls} />
          </div>
        </fieldset>

        {/* What happened. The three answers map straight onto the service grid,
            so nobody is asked the grid's two questions as separate questions. */}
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
                  <span className="block text-sm leading-snug font-medium text-ink">{s.quick[`coin${id === 'paid' ? '1' : id === 'refused' ? '2' : '3'}`]}</span>
                </div>
              </label>
            ))}
          </div>
        </fieldset>

        {/* The one number. */}
        <fieldset>
          {scenario === 'paid' ? (
            <>
              <legend className="text-lg font-semibold tracking-tight">{s.quick.qAmount}</legend>
              <p className="mt-1.5 mb-4 text-sm text-ink-mute">{s.quick.qAmountHint}</p>
              <input name="amount" inputMode="numeric" autoComplete="off"
                     value={amount} onChange={e => setAmount(e.target.value)}
                     placeholder="12000" className={inputCls + ' max-w-xs'} />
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

        {/* One optional line, woven into the narrative verbatim. */}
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
    </main>
  )
}

function Success({ id, held, lang }: { id: string; held: boolean; lang: Lang }) {
  const s = strings(lang)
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
        <Link href={path(lang, `/r/${id}`)} className="bg-brand px-5 py-3 font-medium text-white transition hover:bg-brand-deep">
          {s.form.viewReport}
        </Link>
        <Link href={path(lang, '/report/quick')} className="border border-line px-5 py-3 font-medium text-ink-soft transition hover:border-brand hover:text-brand">
          {s.quick.recordAnother}
        </Link>
        <Link href={path(lang, '/')} className="border border-line px-5 py-3 font-medium text-ink-soft transition hover:border-brand hover:text-brand">
          {s.form.backHome}
        </Link>
      </div>
    </main>
  )
}