'use client'

import { useParams } from 'next/navigation'
import { useActionState, useState } from 'react'
import { guarded, TRANSPORT_FAILED } from '@/lib/action-guard'
import { submitSuggestion, type SuggestResult } from './actions'
import { KIND_LABELS, KIND_LABELS_EN } from '@/lib/suggest-kinds'
import Dropdown from '@/components/Dropdown'
import EvidencePicker from '@/components/EvidencePicker'
import { isLang, strings, type Lang } from '@/lib/i18n'

/** See lib/action-guard.ts: a dropped POST must not render as an idle form. */
const guardedSubmitSuggestion = guarded(submitSuggestion, { ok: false as const, message: TRANSPORT_FAILED })

export default function Suggest() {
  const [result, action, pending] = useActionState<SuggestResult | null, FormData>(guardedSubmitSuggestion, null)
  const raw = String(useParams()?.lang ?? 'bn')
  const lang: Lang = isLang(raw) ? raw : 'bn'
  const s = strings(lang)
  const kinds = lang === 'bn' ? KIND_LABELS : KIND_LABELS_EN
  const [kind, setKind] = useState(Object.keys(KIND_LABELS)[0])

  if (result?.ok) {
    return (
      <main className="mx-auto max-w-2xl px-5 py-20">
        <h1 className="text-3xl">{s.suggest.thanks}</h1>
        <p className="mt-4 text-ink-soft">{s.suggest.received}</p>
      </main>
    )
  }

  return (
    <main className="mx-auto max-w-2xl px-5 py-12">
      <h1 className="text-3xl">{s.suggest.title}</h1>
      <p className="mt-3 text-ink-soft">{s.suggest.lead}</p>

      {/* No encType: React sets multipart itself for a function action, and
          specifying one makes it warn and override. */}
      <form action={action} className="mt-8 space-y-6">
        <div>
          <span className="mb-1 block text-sm font-medium">{s.suggest.kind}</span>
          <Dropdown
            name="kind" value={kind} onChange={setKind} className={cls} label={s.suggest.kind}
            options={Object.entries(kinds).map(([k, label]) => ({ value: k, label }))}
          />
        </div>
        <label className="block">
          <span className="mb-1 block text-sm font-medium">{s.suggest.oneLine}</span>
          <input name="subject" required minLength={4} maxLength={160} className={cls}
                 placeholder={s.suggest.oneLinePlaceholder} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium">{s.suggest.detail}</span>
          <textarea name="body" required minLength={20} maxLength={3000} rows={6} className={`${cls} resize-y`}
                    placeholder={s.suggest.detailPlaceholder} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium">{s.suggest.link}</span>
          <span className="mb-2 block text-sm text-ink-mute">{s.suggest.linkHint}</span>
          <input type="url" name="link" maxLength={500} className={cls}
                 placeholder="https://..." />
        </label>

        <div>
          <span className="mb-1 block text-sm font-medium">{s.suggest.attach}</span>
          <span className="mb-3 block text-sm text-ink-mute">{s.suggest.attachHint}</span>
          <EvidencePicker />
        </div>

        <label className="block">
          <span className="mb-1 block text-sm font-medium">{s.suggest.ref}</span>
          <input name="ref" maxLength={200} className={cls} placeholder={s.suggest.refPlaceholder} />
        </label>

        {result && !result.ok && (
          <p className="border border-brand bg-brand-tint px-4 py-3 text-sm">{result.message}</p>
        )}

        <button type="submit" disabled={pending}
                className="bg-brand px-5 py-3 font-medium text-white transition hover:bg-brand-deep disabled:opacity-50">
          {pending ? s.suggest.sending : s.suggest.send}
        </button>
      </form>
    </main>
  )
}

const cls ='w-full border border-line bg-paper px-3 py-2.5 outline-none transition placeholder:text-ink-mute focus:border-brand'
