import { notFound } from 'next/navigation'
import { replyState } from './actions'
import ReplyForm from './ReplyForm'
import { isLang, path, pick, strings, type Lang } from '@/lib/i18n'
import { fmt } from '@/lib/format'
import { districtById } from '@/lib/registry/geography'
import { officeById } from '@/lib/registry/offices'

/** A bearer token in the URL. Never cached, never prerendered, never indexed. */
export const dynamic = 'force-dynamic'
export const metadata = { robots: { index: false, follow: false } }

/**
 * Where an office answers a complaint about it.
 *
 * This page is the other half of a promise the site has been making in print
 * since it launched: "the office concerned always has the right of reply, and
 * any reply is added to this page". Until this existed the sentence was false,
 * and the transparency index was scoring every office in the country on a reply
 * rate whose denominator was every published report and whose numerator could
 * never move.
 *
 * The reply publishes immediately and unedited, exactly like the complaint it
 * answers. Publish-then-verify already governs the accusation; holding the
 * response to a stricter standard than the charge would be its own dishonesty.
 */
export default async function Reply({ params }: { params: Promise<{ lang: string; token: string }> }) {
  const { lang: rawLang, token } = await params
  if (!isLang(rawLang)) notFound()
  const lang: Lang = rawLang
  const s = strings(lang)
  const f = fmt(lang)

  const state = await replyState(token)

  // Already answered. This is its own state and not an error: the officer who
  // clicks the link in the mail a second time, or hits back, has done nothing
  // wrong and their reply is published. Telling them the link is broken would
  // invite a second attempt and a support mail about a reply that landed.
  if (state.kind === 'used') {
    return (
      <main className="mx-auto max-w-2xl px-5 py-20">
        <h1 className="text-3xl">{s.reply.thanks}</h1>
        <p className="mt-4 text-ink-soft">{s.reply.received}</p>
        <p className="mt-6 mb-0">
          <a href={path(lang, `/r/${state.reportId}`)} className="text-brand underline">
            {s.reply.complaint}
          </a>
        </p>
      </main>
    )
  }

  // One message for a bad token, a withdrawn report and a hidden one. Telling
  // those apart helps nobody who is not probing.
  if (state.kind === 'invalid') {
    return (
      <main className="mx-auto max-w-2xl px-5 py-20">
        <h1 className="text-3xl">{s.reply.invalid}</h1>
        <p className="mt-4 mb-0 text-ink-soft">{s.reply.invalidLead}</p>
      </main>
    )
  }

  const target = state.target

  const office = officeById(target.officeId)
  const district = districtById(target.districtId)

  const facts: [string, string][] = [
    [s.reply.office, office ? pick(office, lang) : target.officeId],
    [s.reply.district, district ? pick(district, lang) : target.districtId],
    [s.reply.occurred, f.date(target.occurredOn)],
    ...(target.deadline ? [[s.reply.deadline, f.date(target.deadline)] as [string, string]] : []),
  ]

  return (
    <main className="mx-auto max-w-2xl px-5 py-12">
      <h1 className="text-3xl">{s.reply.title}</h1>
      <p className="mt-3 text-ink-soft">{s.reply.lead}</p>

      <section className="rounded-surface mt-8 border border-line p-4">
        <h2 className="text-sm font-semibold">{s.reply.complaint}</h2>
        <p className="mt-2 mb-3 text-lg leading-snug">{target.subject}</p>
        <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          {facts.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-3 sm:block">
              <dt className="text-ink-mute">{k}</dt>
              <dd className="m-0 sm:mt-0.5">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 mb-0 text-xs text-ink-mute">
          <a href={path(lang, `/r/${target.reportId}`)} className="text-brand underline">
            {target.reportId}
          </a>
        </p>
      </section>

      <ReplyForm token={token} lang={lang} />

      <p className="mt-8 mb-0 text-xs leading-relaxed text-ink-mute">{s.reply.disclaimer}</p>
    </main>
  )
}
