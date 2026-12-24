import Link from 'next/link'
import { notFound } from 'next/navigation'
import { fetchOfficeTotals } from '@/lib/db'
import { fmt } from '@/lib/format'
import { isLang, path, pick, strings, type Lang } from '@/lib/i18n'
import { pageMeta } from '@/lib/seo'
import { MIN_REPORTS, band, transparencyIndex } from '@/lib/model/transparency'
import { BRANCHES, OFFICES, childrenOf } from '@/lib/registry/offices'

export const revalidate = 60

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params
  const l: Lang = isLang(lang) ? lang : 'bn'
  const s = strings(l)
  return pageMeta(l, '/offices', `${s.offices.title} | ${s.brand.name}`)
}

export default async function Offices({ params }: { params: Promise<{ lang: string }> }) {
  const { lang: raw } = await params
  if (!isLang(raw)) notFound()
  const lang: Lang = raw
  const s = strings(lang)
  const f = fmt(lang)
  const p = (href: string) => path(lang, href)

  const totals = await fetchOfficeTotals()
  const byId = new Map(totals.map(t => [t.officeId, t]))

  return (
    <main className="shell py-12">
      <h1 className="text-3xl">{s.offices.title}</h1>
      <p className="mt-3 max-w-3xl text-ink-soft">{s.offices.lead(f.num(OFFICES.length), f.num(BRANCHES.length))}</p>

      <div className="mt-6 border border-line bg-paper-dim p-5">
        <h2 className="text-lg">{s.offices.howTitle}</h2>
        <p className="mt-2 mb-0 text-sm leading-relaxed text-ink-soft">{s.offices.how}</p>
        <p className="mt-3 mb-0 text-sm leading-relaxed text-ink-soft">
          <strong className="text-brand">{s.offices.guardLead}</strong> {s.offices.guard(f.num(MIN_REPORTS))}
        </p>
        {/* The same index over places rather than offices. Linked from here and
            not only from the nav, because this is the page where a reader has
            just met the score and is most likely to want the other cut of it. */}
        <p className="mt-3 mb-0 text-sm">
          <Link href={p('/transparency')} className="text-brand underline">{s.grid.title}</Link>
          <span className="text-ink-mute"> · {s.nav.desc.grid}</span>
        </p>
      </div>

      {BRANCHES.map(b => {
        const offices = OFFICES.filter(o => o.branch === b.id && !o.parent)
        return (
          <section key={b.id} className="mt-14">
            <h2 className="text-2xl">{pick(b, lang)}</h2>
            <p className="mt-1 mb-5 text-sm text-ink-mute">{lang === 'bn' ? b.blurb : b.blurbEn}</p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {offices.map(o => {
                const t = byId.get(o.id)
                const kids = childrenOf(o.id)
                const idx = transparencyIndex({
                  id: o.id,
                  reports: t?.reports ?? 0,
                  // Notices sent, never report count. An office nobody wrote
                  // to is unmeasured on this domain, not failing it.
                  repliesRequested: t?.noticesSent ?? 0,
                  repliesReceived: t?.replied ?? 0,
                  medianReplyDays: t?.replyDays ?? null,
                  resolved: t?.resolved ?? 0,
                  withReceipt: t?.withEvidence ?? 0,
                  overcharged: 0,
                  publishesFeeList: null, publishesCharter: null, publishesTenders: null,
                  rtiRequests: 0, rtiAnswered: 0,
                })
                return (
                  <article key={o.id} className="border border-line p-4">
                    <h3 className="text-sm font-semibold">{pick(o, lang)}</h3>
                    {/* The secondary name is a reading aid for the Bangla page.
                        On the English page it would just be untranslated text. */}
                    {lang === 'bn' && <p className="mt-0.5 mb-2 text-xs text-ink-mute">{o.en}</p>}
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-xs">
                      <span className="text-ink-mute">
                        {f.num(t?.reports ?? 0)} {s.offices.reportsUnit}
                      </span>
                      {(t?.citizenTaka ?? 0) > 0 && (
                        <span className="text-brand">{f.cur}{f.taka(t!.citizenTaka)}</span>
                      )}
                      {kids.length > 0 && (
                        <span className="text-ink-mute">{f.num(kids.length)} {s.offices.subUnits}</span>
                      )}
                    </div>
                    <p className="mt-2 mb-0 text-xs">
                      {idx.sufficient && idx.score !== null ? (
                        <span className={
                          band(idx.score).tone === 'good' ? 'text-green-700'
                          : band(idx.score).tone === 'mid' ? 'text-amber-700' : 'text-brand'
                        }>
                          {s.offices.score} {f.num(idx.score)} · {pick(band(idx.score), lang)}
                        </span>
                      ) : (
                        <span className="text-ink-mute">{s.offices.insufficient}</span>
                      )}
                    </p>
                  </article>
                )
              })}
            </div>
          </section>
        )
      })}

      <p className="mt-16 text-sm text-ink-mute">
        {s.offices.missing}{' '}
        <Link href={p('/suggest')} className="text-brand underline">{s.offices.suggestLink}</Link>
      </p>
    </main>
  )
}
