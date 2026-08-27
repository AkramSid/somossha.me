'use client'

import { useParams } from 'next/navigation'
import { useActionState } from 'react'
import { isLang, strings, type Lang } from '@/lib/i18n'
import { addEvidence, corroborate, type EvidenceResult, type VoteResult } from '@/app/[lang]/r/[id]/actions'
import EvidencePicker from './EvidencePicker'

/**
 * The two things a reader can do about a published report: say it happened to
 * them too, or add proof.
 *
 * This is the disinformation answer. A ledger that only ever hears from one
 * person per incident cannot tell a real complaint from an invented one. Letting
 * others confirm, dispute, and attach their own receipts is what turns a claim
 * into a record, and the dispute path matters as much as the confirm path.
 */
export function Corroborate({ reportId }: { reportId: string }) {
  const [res, action, pending] = useActionState<VoteResult | null, FormData>(corroborate, null)
  const raw = String(useParams()?.lang ?? 'bn')
  const lang: Lang = isLang(raw) ? raw : 'bn'
  const s = strings(lang)

  return (
    <form action={action} className="rounded-lg border border-line p-5">
      <h3 className="text-lg">{s.act.happenedTitle}</h3>
      <p className="mt-1 mb-4 text-sm text-ink-mute">{s.act.happenedNote}</p>
      <input type="hidden" name="reportId" value={reportId} />
      <textarea
        name="note" rows={3} maxLength={1000}
        placeholder={s.act.notePlaceholder}
        className="w-full rounded-md border border-line px-3 py-2.5 text-sm outline-none focus:border-brand"
      />
      <div className="mt-3 flex flex-wrap gap-3">
        <button
          type="submit" name="kind" value="confirm" disabled={pending}
          className="rounded-md bg-brand px-4 py-2.5 text-sm font-medium text-white transition hover:bg-brand-deep disabled:opacity-50"
        >
          {s.act.confirm}
        </button>
        <button
          type="submit" name="kind" value="dispute" disabled={pending}
          className="rounded-md border border-line px-4 py-2.5 text-sm font-medium text-ink-soft transition hover:border-brand hover:text-brand disabled:opacity-50"
        >
          {s.act.dispute}
        </button>
      </div>
      {res && (
        <p className={`mt-3 mb-0 text-sm ${res.ok ? 'text-ink-soft' : 'text-brand'}`}>{res.message}</p>
      )}
    </form>
  )
}

export function AddEvidence({ reportId }: { reportId: string }) {
  const [res, action, pending] = useActionState<EvidenceResult | null, FormData>(addEvidence, null)
  const raw = String(useParams()?.lang ?? 'bn')
  const lang: Lang = isLang(raw) ? raw : 'bn'
  const s = strings(lang)

  return (
    // No encType: React provides multipart automatically for a function
    // action, and setting it makes React warn and override it anyway.
    <form action={action} className="rounded-lg border border-line p-5">
      <h3 className="text-lg">{s.act.addEvTitle}</h3>
      <p className="mt-1 mb-4 text-sm text-ink-mute">{s.act.addEvNote}</p>
      <input type="hidden" name="reportId" value={reportId} />
      <EvidencePicker />
      <input
        name="caption" maxLength={300} placeholder={s.act.captionPlaceholder}
        className="mt-3 w-full rounded-md border border-line px-3 py-2.5 text-sm outline-none focus:border-brand"
      />
      <button
        type="submit" disabled={pending}
        className="mt-3 rounded-md bg-brand px-4 py-2.5 text-sm font-medium text-white transition hover:bg-brand-deep disabled:opacity-50"
      >
        {pending ? s.act.submittingEv : s.act.submitEv}
      </button>
      {res && (
        <p className={`mt-3 mb-0 text-sm ${res.ok ? 'text-ink-soft' : 'text-brand'}`}>{res.message}</p>
      )}
    </form>
  )
}
