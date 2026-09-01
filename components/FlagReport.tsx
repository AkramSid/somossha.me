'use client'

import { useActionState, useState } from 'react'
import { guarded, TRANSPORT_FAILED } from '@/lib/action-guard'
import { useParams } from 'next/navigation'
import { flagReport, type FlagCount, type FlagResult } from '@/app/[lang]/r/[id]/actions'
import { FLAG_REASONS, flagById } from '@/lib/flags'
import { fmt } from '@/lib/format'
import { isLang, pick, strings, type Lang } from '@/lib/i18n'

/** See lib/action-guard.ts: a dropped POST must not render as an idle form. */
const guardedFlagReport = guarded(flagReport, { ok: false as const, message: TRANSPORT_FAILED })

/**
 * Flagging a report: one click to open, one click to pick a reason.
 *
 * This replaces a moderator. There isn't one, so the crowd is the moderation
 * layer and the thresholds are enforced by a database trigger rather than by
 * anyone being on duty.
 *
 * Two things are deliberately public. The tally is shown to every reader, so a
 * challenged report announces that it is challenged instead of relying on an
 * invisible process. And a flag that pulls a report is listed on /flagged with
 * its reason, so a takedown is visible rather than a silent disappearance,
 * which is the failure mode this whole project exists to complain about.
 */
export default function FlagReport({
  reportId, counts,
}: { reportId: string; counts: FlagCount[] }) {
  const [res, action, pending] = useActionState<FlagResult | null, FormData>(guardedFlagReport, null)
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState<string>('')

  const raw = String(useParams()?.lang ?? 'bn')
  const lang: Lang = isLang(raw) ? raw : 'bn'
  const s = strings(lang)
  const f = fmt(lang)
  const needsNote = !!flagById(reason)?.needsNote

  return (
    <section className="no-print mt-10 border border-line p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-xl">
          <h2 className="text-lg">{s.flag.title}</h2>
          <p className="mt-1 mb-0 text-sm text-ink-mute">{s.flag.note}</p>
        </div>
        {!open && (
          <button
            type="button" onClick={() => setOpen(true)}
            className="border border-line px-4 py-2 text-sm font-medium text-ink-soft transition hover:border-brand hover:text-brand"
          >
            {s.flag.cta}
          </button>
        )}
      </div>

      {/* The standing tally, visible whether or not anyone is flagging now. */}
      {counts.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-2">
          {counts.map(c => {
            const spec = flagById(c.reason)
            return (
              <li key={c.reason} className="tnum border border-brand/40 bg-brand-tint px-3 py-1 text-xs text-ink-soft">
                {spec ? pick(spec, lang) : c.reason}: <strong className="text-brand">{f.num(c.flaggers)}</strong>/{f.num(c.threshold)}
              </li>
            )
          })}
        </ul>
      )}

      {open && !res?.ok && (
        <form action={action} className="mt-5 border-t border-line pt-5">
          <input type="hidden" name="reportId" value={reportId} />

          <div className="flex flex-wrap gap-2">
            {FLAG_REASONS.map(r => (
              <label
                key={r.id}
                className={`cursor-pointer border px-3.5 py-2 text-sm transition ${
                  reason === r.id ? 'border-brand bg-brand text-white' : 'border-line text-ink-soft hover:border-brand'
                }`}
              >
                <input
                  type="radio" name="reason" value={r.id} checked={reason === r.id}
                  onChange={() => setReason(r.id)} className="sr-only" required
                />
                {pick(r, lang)}
              </label>
            ))}
          </div>

          {reason && (
            <p className="mt-3 mb-0 text-xs text-ink-mute">
              {s.flag.threshold(f.num(flagById(reason)?.threshold ?? 0))}
            </p>
          )}

          <textarea
            name="note" rows={3} maxLength={1000}
            required={needsNote}
            placeholder={needsNote ? s.flag.notePlaceholderRequired : s.flag.notePlaceholder}
            className="mt-3 w-full border border-line px-3 py-2.5 text-sm outline-none focus:border-brand"
          />
          <input
            type="url" name="link" maxLength={500} placeholder="https://..."
            className="mt-2 w-full border border-line px-3 py-2.5 text-sm outline-none focus:border-brand"
          />

          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button
              type="submit" disabled={pending || !reason}
              className="bg-brand px-4 py-2.5 text-sm font-medium text-white transition hover:bg-brand-deep disabled:opacity-50"
            >
              {pending ? s.flag.sending : s.flag.submit}
            </button>
            <button
              type="button" onClick={() => setOpen(false)}
              className="text-sm text-ink-mute underline"
            >
              {s.common.back}
            </button>
          </div>
          {res && !res.ok && <p className="mt-3 mb-0 text-sm text-brand">{res.message}</p>}
        </form>
      )}

      {res?.ok && <p className="mt-4 mb-0 text-sm text-ink-soft">{res.message}</p>}
    </section>
  )
}
