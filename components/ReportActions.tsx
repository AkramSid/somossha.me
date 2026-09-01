'use client'

import { useParams } from 'next/navigation'
import { useActionState } from 'react'
import { guarded, TRANSPORT_FAILED } from '@/lib/action-guard'
import { isLang, strings, type Lang } from '@/lib/i18n'
import { respond, type RespondResult } from '@/app/[lang]/r/[id]/actions'
import EvidencePicker from './EvidencePicker'

/** See lib/action-guard.ts: a dropped POST must not render as an idle form. */
const guardedRespond = guarded(respond, { ok: false as const, message: TRANSPORT_FAILED })

/**
 * What a reader can do about a published report: say it happened to them too,
 * or dispute it, and attach whatever paper they kept.
 *
 * This is the disinformation answer. A ledger that only ever hears from one
 * person per incident cannot tell a real complaint from an invented one. Letting
 * others confirm, dispute, and attach their own receipts is what turns a claim
 * into a record, and the dispute path matters as much as the confirm path.
 *
 * ONE FORM, ONE SUBMISSION. This was two panels side by side, and the split
 * asked the wrong question of the one reader who matters most: the person who
 * stood in the same queue AND kept the receipt. They had to vote in the left
 * box, submit, then find the right box and submit again, as though the two were
 * unrelated acts by unrelated people. Most people did the first and left, and
 * the ledger lost the evidence.
 *
 * The proof is subordinate to the answer, not equal to it, which is why it sits
 * under a quiet sub-heading rather than its own titled panel: almost nobody has
 * a receipt, and the ones who do will find it. Both halves are optional, and
 * `respond` records whichever of them lands.
 */
export function Respond({ reportId }: { reportId: string }) {
  const [res, action, pending] = useActionState<RespondResult | null, FormData>(guardedRespond, null)
  const raw = String(useParams()?.lang ?? 'bn')
  const lang: Lang = isLang(raw) ? raw : 'bn'
  const s = strings(lang)

  return (
    // No encType: React provides multipart automatically for a function action,
    // and setting it makes React warn and override it anyway.
    <form action={action} className="border border-line p-5 sm:p-6">
      <h3 className="text-lg">{s.act.happenedTitle}</h3>
      <p className="mt-1 mb-4 text-sm text-ink-mute">{s.act.happenedNote}</p>
      <input type="hidden" name="reportId" value={reportId} />

      <textarea
        name="note" rows={3} maxLength={1000}
        placeholder={s.act.notePlaceholder}
        className="w-full border border-line px-3 py-2.5 text-sm outline-none focus:border-brand"
      />

      <div className="mt-5 border-t border-line pt-4">
        <p className="mb-1 text-sm font-medium">{s.act.evOptional}</p>
        <p className="mb-3 text-sm text-ink-mute">{s.act.addEvNote}</p>
        <EvidencePicker />
        <input
          name="caption" maxLength={300} placeholder={s.act.captionPlaceholder}
          className="mt-3 w-full border border-line px-3 py-2.5 text-sm outline-none focus:border-brand"
        />
      </div>

      {/* Both buttons submit the whole form. `kind` is carried by whichever one
          was pressed, so the note and the files ride along with either answer:
          somebody disputing a complaint may well have the paper that disproves
          it, and that is worth as much as the paper that confirms one. */}
      <div className="mt-5 flex flex-wrap gap-3">
        <button
          type="submit" name="kind" value="confirm" disabled={pending}
          className="bg-brand px-4 py-2.5 text-sm font-medium text-white transition hover:bg-brand-deep disabled:opacity-50"
        >
          {pending ? s.act.sending : s.act.confirm}
        </button>
        <button
          type="submit" name="kind" value="dispute" disabled={pending}
          className="border border-line px-4 py-2.5 text-sm font-medium text-ink-soft transition hover:border-brand hover:text-brand disabled:opacity-50"
        >
          {s.act.dispute}
        </button>
      </div>

      {res && (
        <p className={`mt-4 mb-0 text-sm ${res.ok ? 'text-ink-soft' : 'text-brand'}`}>{res.message}</p>
      )}
    </form>
  )
}
