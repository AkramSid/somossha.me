'use client'

import { useActionState } from 'react'
import { submitReply, type ReplyResult } from './actions'
import { strings, type Lang } from '@/lib/i18n'

const cls = 'w-full border border-line bg-paper px-3 py-2 text-base outline-none focus:border-brand'

export default function ReplyForm({ token, lang }: { token: string; lang: Lang }) {
  const [result, action, pending] = useActionState<ReplyResult | null, FormData>(submitReply, null)
  const s = strings(lang)

  if (result?.ok) {
    return (
      <section className="mt-8 border border-brand p-5">
        <h2 className="mt-0 text-2xl">{s.reply.thanks}</h2>
        <p className="mt-3 mb-0 text-ink-soft">{s.reply.received}</p>
      </section>
    )
  }

  return (
    <form action={action} className="mt-8 space-y-6">
      <input type="hidden" name="token" value={token} />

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
