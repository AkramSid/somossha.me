'use client'

import { useActionState } from 'react'
import { guarded, TRANSPORT_FAILED } from '@/lib/action-guard'
import { submitReply, type ReplyResult } from './actions'
import { strings, type Lang } from '@/lib/i18n'

const cls = 'w-full border border-line bg-paper px-3 py-2 text-base outline-none focus:border-brand'

/** See lib/action-guard.ts: a dropped POST must not render as an idle form. */
const guardedSubmitReply = guarded(submitReply, { ok: false as const, message: TRANSPORT_FAILED })

export default function ReplyForm({ token, lang }: { token: string; lang: Lang }) {
  const [result, action, pending] = useActionState<ReplyResult | null, FormData>(guardedSubmitReply, null)
  const s = strings(lang)

  // No success branch. A successful submit redirects to the complaint, because
  // `revalidatePath` re-runs this route's loader and the loader would find the
  // token it had just burned. See the note on the redirect in actions.ts.

  return (
    <form action={action} className="mt-8 space-y-6">
      <input type="hidden" name="token" value={token} />
      {/* Decides only which language the redirect lands in. */}
      <input type="hidden" name="lang" value={lang} />

      <label className="block">
        <span className="mb-1 block text-sm font-medium">{s.reply.designation}</span>
        <input
          name="designation" required minLength={2} maxLength={120} className={cls}
          autoComplete="off"
        />
        <span className="mt-1 block text-xs text-ink-mute">{s.reply.designationHint}</span>
      </label>

      <label className="block">
        <span className="mb-1 block text-sm font-medium">{s.reply.body}</span>
        <textarea name="body" required minLength={20} maxLength={6000} rows={10} className={cls} />
        <span className="mt-1 block text-xs text-ink-mute">{s.reply.bodyHint}</span>
      </label>

      {/* The failure line is the only place a used or racing token surfaces, so
          it is not hidden behind a toast that a slow connection can outlive. */}
      {result && !result.ok && (
        <p className="mb-0 border border-line px-3 py-2 text-sm text-ink-soft">{result.message}</p>
      )}

      <button
        type="submit" disabled={pending}
        className="bg-brand px-5 py-2.5 text-paper disabled:opacity-60"
      >
        {pending ? s.reply.sending : s.reply.send}
      </button>
    </form>
  )
}
