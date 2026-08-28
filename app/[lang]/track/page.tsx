'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useActionState } from 'react'
import CopyId from '@/components/CopyId'
import { trackReport, type TrackResult } from './actions'
import { isLang, path, strings, type Lang } from '@/lib/i18n'

export default function TrackPage() {
  const [result, action, pending] = useActionState<TrackResult | null, FormData>(trackReport, null)
  // A client component cannot take route params as props, so it reads the
  // segment directly. Same source of truth as the server pages.
  const raw = String(useParams()?.lang ?? 'bn')
  const lang: Lang = isLang(raw) ? raw : 'bn'
  const s = strings(lang)

  return (
    <main className="mx-auto max-w-2xl px-5 py-12">
      <h1 className="text-3xl">{s.track.title}</h1>
      <p className="mt-3 text-ink-soft">{s.track.lead}</p>

      <form action={action} className="mt-8 space-y-5">
        <label className="block">
          <span className="mb-1 block text-sm font-medium">{s.track.idLabel}</span>
          <input
            name="id" required placeholder="a1b2c3" maxLength={6} autoComplete="off" spellCheck={false}
            className="w-full max-w-56 border border-line px-3 py-2.5 font-mono tracking-widest outline-none focus:border-brand"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium">{s.track.emailLabel}</span>
          <span className="mb-2 block text-sm text-ink-mute">{s.track.emailHint}</span>
          <input
            type="email" name="email" placeholder="you@example.com"
            className="w-full max-w-md border border-line px-3 py-2.5 outline-none focus:border-brand"
          />
        </label>
        <button
          type="submit" disabled={pending}
          className="bg-brand px-5 py-3 font-medium text-white transition hover:bg-brand-deep disabled:opacity-50"
        >
          {pending ? s.track.searching : s.track.search}
        </button>
      </form>

      {result && !result.ok && (
        <p className="mt-8 border border-brand bg-brand-tint px-4 py-3 text-sm">{result.message}</p>
      )}

      {result?.ok && (
        <section className="mt-8 border border-line bg-paper-dim p-6">
          <p className="mb-1 text-sm text-ink-mute">{s.track.id}</p>
          {/* Same card, same number, same control as the confirmation screen.
              The two surfaces showing a complaint number have disagreed before
              and it cost a session to find. */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <p className="mb-0 font-mono text-2xl font-bold tracking-widest text-brand">{result.id}</p>
            <CopyId
              id={result.id}
              lang={lang}
              label={s.rv.copyId}
              mono={false}
              className="border border-line bg-paper px-4 py-2.5 text-sm font-medium text-ink-soft hover:border-brand"
            />
          </div>

          <dl className="space-y-2 text-sm">
            <Row k={s.track.state} v={lang === 'bn' ? result.stateBn : result.stateEn} />
            <Row k={s.track.submittedOn} v={result.submittedOn} />
            {result.subject && <Row k={s.track.subject} v={result.subject} />}
            {result.claimed !== null && (
              <Row k={s.track.ownership}
                   v={result.claimed ? s.track.matched : s.track.notMatched} />
            )}
          </dl>

          {result.published ? (
            <Link href={path(lang, `/r/${result.id}`)}
                  className="mt-6 inline-block bg-brand px-5 py-2.5 text-sm font-medium text-white transition hover:bg-brand-deep">
              {s.track.viewPublished}
            </Link>
          ) : (
            <p className="mt-5 mb-0 text-sm leading-relaxed text-ink-soft">{s.track.awaiting}</p>
          )}
        </section>
      )}
    </main>
  )
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-4 border-b border-line pb-2">
      <dt className="text-ink-mute">{k}</dt>
      <dd className="mb-0 text-right font-medium text-ink">{v}</dd>
    </div>
  )
}
