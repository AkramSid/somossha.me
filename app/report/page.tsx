'use client'

import { useActionState } from 'react'
import Link from 'next/link'
import { submitReport, type SubmitResult } from './actions'
import { CATEGORIES, DIVISIONS, OFFICE_TYPES } from '@/lib/taxonomy'
import { toBn } from '@/lib/format'

const field = 'w-full rounded-md border border-line bg-ink-soft px-3 py-2 text-paper outline-none focus:border-signal'
const label = 'block text-sm font-medium text-paper'
const note = 'mt-1 text-xs text-paper-dim'

function Err({ of, errors }: { of: string; errors?: Record<string, string[]> }) {
  const m = errors?.[of]?.[0]
  return m ? <p className="mt-1 text-xs text-signal">{m}</p> : null
}

export default function ReportPage() {
  const [state, action, pending] = useActionState<SubmitResult | null, FormData>(submitReport, null)

  if (state?.ok) {
    return (
      <main className="mx-auto max-w-xl px-6 py-24">
        <h1 className="text-2xl font-bold">জমা হয়েছে।</h1>
        <p className="mt-4 leading-relaxed text-paper-dim">
          আপনার রিপোর্ট নম্বর <span className="font-mono text-signal">{state.id}</span>।
          এটি এখন <span className="text-paper">অযাচাইকৃত</span> অবস্থায় আছে — যাচাই শেষ না হওয়া
          পর্যন্ত এটি কোনো হিসাবে যোগ হবে না। নম্বরটি লিখে রাখুন; এটিই আপনার একমাত্র সূত্র।
        </p>
        <Link href="/" className="mt-8 inline-block text-sm text-signal">← হিসাবে ফিরে যান</Link>
      </main>
    )
  }

  const errors = state?.ok === false ? state.errors : undefined

  return (
    <main className="mx-auto max-w-xl px-6 py-16">
      <Link href="/" className="text-sm text-paper-dim">← ফিরে যান</Link>
      <h1 className="mt-4 text-2xl font-bold">আপনার সমস্যাটি লিখুন</h1>
      <p className={note}>
        নাম, ফোন বা ইমেইল কিছুই লাগবে না। কোনো ব্যক্তির নাম লিখবেন না — শুধু পদ ও দপ্তর।
      </p>

      <form action={action} className="mt-8 space-y-6">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={label} htmlFor="division">বিভাগ</label>
            <select id="division" name="division" className={field} required>
              {DIVISIONS.map(d => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>
          <div>
            <label className={label} htmlFor="district">জেলা</label>
            <input id="district" name="district" className={field} required />
            <Err of="district" errors={errors} />
          </div>
        </div>

        <div>
          <label className={label} htmlFor="officeType">দপ্তরের ধরন</label>
          <select id="officeType" name="officeType" className={field} required>
            {OFFICE_TYPES.map(o => <option key={o} value={o}>{o}</option>)}
          </select>
        </div>

        <div>
          <label className={label} htmlFor="officeName">কোন দপ্তর</label>
          <input id="officeName" name="officeName" className={field} required
                 placeholder="যেমন: সদর ভূমি অফিস, সিরাজগঞ্জ" />
          <p className={note}>দপ্তরের নাম লিখুন, কোনো ব্যক্তির নাম নয়।</p>
          <Err of="officeName" errors={errors} />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={label} htmlFor="role">কার কাছ থেকে (পদ)</label>
            <input id="role" name="role" className={field} placeholder="যেমন: সচিব, দালাল, কেরানি" />
          </div>
          <div>
            <label className={label} htmlFor="service">কোন সেবা চেয়েছিলেন</label>
            <input id="service" name="service" className={field} required placeholder="যেমন: নামজারি" />
            <Err of="service" errors={errors} />
          </div>
        </div>

        <fieldset>
          <legend className={label}>কী ঘটেছে</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {CATEGORIES.map(c => (
              <label key={c.id} title={c.hint}
                     className="cursor-pointer rounded-full border border-line px-3 py-1 text-sm text-paper-dim has-checked:border-signal has-checked:text-signal">
                <input type="checkbox" name="categories" value={c.id} className="sr-only" />
                {c.bn}
              </label>
            ))}
          </div>
          <Err of="categories" errors={errors} />
        </fieldset>

        {/* ---- currency 1: টাকা ---- */}
        <fieldset className="rounded-md border border-line p-4">
          <legend className="px-2 text-sm font-medium text-signal">টাকা</legend>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className={label} htmlFor="officialFee">সরকারি ফি</label>
              <input id="officialFee" name="officialFee" type="number" min="0" className={field} />
            </div>
            <div>
              <label className={label} htmlFor="amountAsked">দাবি করা হয়</label>
              <input id="amountAsked" name="amountAsked" type="number" min="0" className={field} />
            </div>
            <div>
              <label className={label} htmlFor="amountPaid">আসলে দিয়েছেন</label>
              <input id="amountPaid" name="amountPaid" type="number" min="0" className={field} />
            </div>
          </div>
          <p className={note}>ছাপানো ফি-র চেয়ে যতটা বেশি নেওয়া হয়েছে, শুধু সেটুকুই হিসাবে যোগ হয়।</p>
          <Err of="amountPaid" errors={errors} />
        </fieldset>

        {/* ---- currency 2: দিন ---- */}
        <fieldset className="rounded-md border border-line p-4">
          <legend className="px-2 text-sm font-medium text-signal">দিন</legend>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={label} htmlFor="trips">কতবার যেতে হয়েছে</label>
              <input id="trips" name="trips" type="number" min="0" className={field} />
            </div>
            <div>
              <label className={label} htmlFor="daysLost">কত দিন নষ্ট হয়েছে</label>
              <input id="daysLost" name="daysLost" type="number" min="0" className={field} />
            </div>
          </div>
          <p className={note}>দিন না লিখলে প্রতিটি যাতায়াতকে এক দিন ধরা হবে।</p>
        </fieldset>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={label} htmlFor="outcome">শেষ পর্যন্ত</label>
            <select id="outcome" name="outcome" className={field} required>
              <option value="paid">টাকা দিয়েছি</option>
              <option value="refused">দিতে রাজি হইনি</option>
              <option value="pending">এখনো ঝুলে আছে</option>
            </select>
          </div>
          <div>
            <label className={label} htmlFor="occurredOn">কবে ঘটেছে</label>
            <input id="occurredOn" name="occurredOn" type="date" className={field} required />
            <Err of="occurredOn" errors={errors} />
          </div>
        </div>

        <div>
          <label className={label} htmlFor="narrative">কী হয়েছিল, নিজের ভাষায়</label>
          <textarea id="narrative" name="narrative" rows={6} className={field} required
                    placeholder="কোনো ব্যক্তির নাম লিখবেন না।" />
          <p className={note}>অন্তত {toBn(20)} অক্ষর।</p>
          <Err of="narrative" errors={errors} />
        </div>

        <button type="submit" disabled={pending}
                className="w-full rounded-md bg-signal px-5 py-3 font-medium text-ink transition hover:bg-signal/90 disabled:opacity-50">
          {pending ? 'জমা হচ্ছে…' : 'জমা দিন'}
        </button>
      </form>
    </main>
  )
}
