'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useActionState } from 'react'
import { guarded, TRANSPORT_FAILED } from '@/lib/action-guard'
import { trackReport, type TrackResult } from './actions'
import { isLang, path, strings, type Lang } from '@/lib/i18n'
import { STATES } from '@/lib/model/report-fields'

/** See lib/action-guard.ts: a dropped POST must not render as an idle form. */
const guardedTrackReport = guarded(trackReport, { ok: false as const, message: TRANSPORT_FAILED })

export default function TrackPage() {
  const [result, action, pending] = useActionState<TrackResult | null, FormData>(guardedTrackReport, null)
  // A client component cannot take route params as props, so it reads the
  // segment directly. Same source of truth as the server pages.
  const raw = String(useParams()?.lang ?? 'bn')
  const lang: Lang = isLang(raw) ? raw : 'bn'
  const s = strings(lang)

  // The legend reads the same STATES map the lookup answers from, so a state
  // this page explains cannot drift from a state the database can return.
  const legend: { label: string; note: string }[] = [
    { label: pickState('DOCUMENTED'), note: s.track.stateDocumented },
    { label: pickState('CORROBORATED'), note: s.track.stateCorroborated },
    { label: pickState('REPLIED'), note: s.track.stateReplied },
    { label: pickState('HIDDEN'), note: s.track.stateHidden },
    { label: pickState('UNVERIFIED'), note: s.track.stateHeld },
  ]
  function pickState(k: keyof typeof STATES): string {
    return lang === 'bn' ? STATES[k].bn : STATES[k].en
  }

  return (
    <main className="shell py-12">
      <h1 className="text-3xl">{s.track.title}</h1>
      <p className="mt-3 max-w-3xl text-ink-soft">{s.track.lead}</p>

      {/* The form keeps a narrow measure; the page does not. A single input in
          a 1500px column reads as a page that failed to load. */}
      <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
      <div>
      <form action={action} className="space-y-5">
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
          {/* No copy control here, unlike the confirmation screen. There the
              number is being shown for the first and only time and has to be
              kept. Here the reader arrived by TYPING that number into the box
              above, so they already have it, and a button offering to hand back
              what they just supplied is furniture. */}
          <p className="mb-4 font-mono text-2xl font-bold tracking-widest text-brand">{result.id}</p>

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
      </div>

      <aside className="max-w-2xl space-y-6">
        <section className="border border-line bg-paper-dim p-5">
          <h2 className="text-lg">{s.track.statesTitle}</h2>
          <dl className="mt-3 space-y-3">
            {legend.map(l => (
              <div key={l.label}>
                <dt className="text-sm font-semibold">{l.label}</dt>
                <dd className="mt-0.5 mb-0 text-sm leading-relaxed text-ink-soft">{l.note}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="border border-line bg-paper-dim p-5">
          <h2 className="text-lg">{s.track.lostTitle}</h2>
          <p className="mt-2 mb-0 text-sm leading-relaxed text-ink-soft">{s.track.lostNote}</p>
        </section>

        <section className="border border-line bg-paper-dim p-5">
          <h2 className="text-lg">{s.track.publicTitle}</h2>
          <p className="mt-2 mb-4 text-sm leading-relaxed text-ink-soft">{s.track.publicNote}</p>
          <p className="mb-0 text-sm">
            <Link href={path(lang, '/')} className="text-brand underline">{s.nav.ledger}</Link>
            {' · '}
            <Link href={path(lang, '/transparency')} className="text-brand underline">{s.nav.grid}</Link>
            {' · '}
            <Link href={path(lang, '/report')} className="text-brand underline">{s.nav.report}</Link>
          </p>
        </section>
      </aside>
      </div>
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
