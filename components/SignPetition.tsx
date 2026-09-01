'use client'

import { useParams } from 'next/navigation'
import { useActionState } from 'react'
import { guarded, TRANSPORT_FAILED } from '@/lib/action-guard'
import { isLang, strings, type Lang } from '@/lib/i18n'
import { signPetition, type SignResult } from '@/app/[lang]/petition/actions'

/** See lib/action-guard.ts: a dropped POST must not render as an idle form. */
const guardedSignPetition = guarded(signPetition, { ok: false as const, message: TRANSPORT_FAILED })

/**
 * Signing carries optional figures, and that is the point of the whole feature.
 * "Two hundred people signed" is a headline. "Two hundred people signed, and
 * together they lost ৳৪,২০,০০০ and 900 days" is an argument an authority has to
 * answer in writing.
 */
export default function SignPetition({ petitionId }: { petitionId: string }) {
  const [res, action, pending] = useActionState<SignResult | null, FormData>(guardedSignPetition, null)
  const raw = String(useParams()?.lang ?? 'bn')
  const lang: Lang = isLang(raw) ? raw : 'bn'
  const s = strings(lang)

  if (res?.ok) {
    return (
      <div className="border border-brand bg-brand-tint p-5">
        <p className="mb-0 text-sm text-ink-soft">{res.message}</p>
      </div>
    )
  }

  return (
    <form action={action} className="border border-line p-5">
      <h2 className="text-lg">{s.act.signTitle}</h2>
      <p className="mt-1 mb-4 text-sm text-ink-mute">{s.act.signNote}</p>
      <input type="hidden" name="petitionId" value={petitionId} />
      <textarea name="note" rows={3} maxLength={600}
                placeholder={s.act.signNotePlaceholder}
                className="w-full border border-line px-3 py-2.5 text-sm outline-none focus:border-brand" />
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-sm text-ink-soft">{s.act.signTaka}</span>
          <input name="takaLost" inputMode="numeric" autoComplete="off"
                 className="w-full border border-line px-3 py-2.5 text-sm outline-none focus:border-brand" />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm text-ink-soft">{s.act.signDays}</span>
          <input name="daysLost" inputMode="numeric" autoComplete="off"
                 className="w-full border border-line px-3 py-2.5 text-sm outline-none focus:border-brand" />
        </label>
      </div>
      <button type="submit" disabled={pending}
              className="mt-4 bg-brand px-5 py-2.5 text-sm font-medium text-white transition hover:bg-brand-deep disabled:opacity-50">
        {pending ? s.act.signing : s.act.sign}
      </button>
      {res && !res.ok && <p className="mt-3 mb-0 text-sm text-brand">{res.message}</p>}
    </form>
  )
}
