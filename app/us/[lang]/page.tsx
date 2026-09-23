import Link from 'next/link'
import { notFound } from 'next/navigation'
import { fetchTotalsUs } from '@/lib/db'
import { fmt } from '@/lib/us-format'
import { isUsLang, path, strings, type UsLang } from '@/lib/us-i18n'
import { US_SERVICES } from '@/lib/registry/us-charter'
import { Mark } from '@/components/Logo'
import LiveCount from '@/components/LiveCount'

/**
 * The US homepage, same section order as `app/[lang]/page.tsx`: a hero with
 * the live viewer count, the pre-launch banner (real, not decorative —
 * `t.reports === 0` today, exactly BD's own state before its first report),
 * the three ledgers read from the real `public_totals_us` view (0031), the
 * live-feed section (chrome only — see below), the service-outcomes section
 * (chrome only), then the fee charter and the offices/report cards.
 *
 * `LiveFeed`/`ServiceOutcomes`/`TopReports`/`Charts` are NOT forked in here
 * yet, only their CHROME is (the "Live" badge, the section headings, the
 * exact empty-state copy pattern). Every one of the real components pulls
 * its copy from BD's `lib/i18n.ts` and reaches into BD-only registries
 * (categories, districts, BD offices) three or four calls deep, so forking
 * them honestly is its own piece of work — and with zero US reports today
 * they would render the identical empty state this page already shows. They
 * are the next slice once the report form (now real, pending 0030-0033
 * applied live) gives them something real to render.
 */
export const revalidate = 60

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  const { lang: raw } = await params
  const lang: UsLang = isUsLang(raw) ? raw : 'en'
  const s = strings(lang)
  return { title: `${s.brand.name} | ${s.brand.titleLine}`, description: s.home.heroLead }
}

export default async function UsHome({ params }: { params: Promise<{ lang: string }> }) {
  const { lang: raw } = await params
  if (!isUsLang(raw)) notFound()
  const lang: UsLang = raw
  const s = strings(lang)
  const f = fmt(lang)
  const p = (href: string) => path(lang, href)

  const { totals: t, ok } = await fetchTotalsUs()
  const preLaunch = t.reports === 0

  return (
    <main className="shell py-12">
      {preLaunch && (
        <p className="mb-6 border border-brand/30 bg-brand-tint px-4 py-2.5 text-sm leading-relaxed text-ink-soft">
          <strong className="text-brand">{s.home.preLaunchLead}</strong> {s.home.preLaunch}
        </p>
      )}

      <section className="relative mb-12 overflow-hidden border border-brand/30 bg-brand-tint px-6 py-8 sm:px-8">
        <Mark
          aria-hidden
          faceFill="none"
          className="pointer-events-none absolute -top-10 -right-6 hidden h-44 w-auto rotate-6 text-brand/20 select-none sm:block"
        />
        <div className="relative flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">{s.home.heroTitle}</h1>
            <p className="mt-4 max-w-2xl text-lg leading-relaxed text-ink-soft">{s.home.heroLead}</p>
          </div>
          <LiveCount className="mt-1 text-sm text-ink-soft" lang={lang} />
        </div>
      </section>

      {/* Three ledgers, real data, never summed. Same rule as the BD homepage
          (lib/model/ledger.ts): a receipt-backed citizen figure and an
          estimated public figure answer different questions and combining
          them makes both less trustworthy. */}
      <section className="grid gap-4 sm:grid-cols-3">
        <Ledger label={s.home.ledgerCitizen} figure={`${f.cur}${f.dollars(t.citizenDollars)}`} note={s.home.ledgerCitizenNote} />
        <Ledger
          label={s.home.ledgerPublic}
          figure={`${f.cur}${f.dollars(t.publicDollars)}`}
          second={t.publicReports > 0 ? `${f.count(t.publicReports)}` : null}
          note={s.home.ledgerPublicNote}
        />
        <Ledger label={s.home.ledgerPeople} figure={f.count(t.peopleAffected)} note={s.home.ledgerPeopleNote} />
      </section>

      {!ok && <p className="mt-3 text-sm text-brand">{s.home.unavailable}</p>}

      <div className="mt-8 flex flex-wrap gap-3">
        <Link href={p('/report')} className="bg-brand px-5 py-3 font-medium text-white transition hover:bg-brand-deep">
          {s.home.ctaReport}
        </Link>
        <Link href={p('/fee')} className="border border-line px-5 py-3 font-medium text-ink-soft transition hover:border-brand hover:text-brand">
          {s.home.ctaFees}
        </Link>
      </div>

      {/* The feed's future home. Same position and chrome as BD's LiveFeed
          (the "Live" tag, the same empty-state weight) — not the component
          itself: LiveFeed's filters, cards/table toggle and row enrichment
          all reach several calls into BD-only registries, and with zero US
          reports the honest output is identical to this prose either way.
          See ARCHITECTURE.md for the full list of what is deferred and why. */}
      <section className="mt-14">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 className="mb-0">{s.home.liveTitle}</h2>
          <span className="inline-flex items-center gap-1.5 border border-brand/30 bg-brand-tint px-2 py-0.5 text-xs font-medium text-brand">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand opacity-70" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-brand" />
            </span>
            {s.home.liveTag}
          </span>
        </div>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-ink-mute">{s.home.liveNote}</p>
        <div className="mt-4 border border-line p-8 text-center">
          <p className="mb-0 text-sm text-ink-mute">{s.home.liveEmpty}</p>
        </div>
      </section>

      <section className="mt-14">
        <h2 className="text-2xl">{s.service.title}</h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-soft">{s.service.lead}</p>
        <div className="mt-4 border border-line p-8 text-center">
          <p className="mb-4 text-sm text-ink-mute">{s.service.empty}</p>
          <Link href={p('/report')} className="inline-block bg-brand px-5 py-2.5 text-sm font-medium text-white transition hover:bg-brand-deep">
            {s.service.addYours}
          </Link>
        </div>
      </section>

      <section className="mt-14">
        <h2 className="text-2xl">{s.home.feeTitle}</h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-soft">{s.home.feeLead}</p>
        <ul className="mt-6 space-y-4">
          {US_SERVICES.map(svc => (
            <li key={svc.id}>
              <Link
                href={p(`/fee/${svc.id}`)}
                className="block border border-line p-6 transition hover:border-brand"
              >
                <h3 className="text-xl font-semibold tracking-tight text-ink">
                  {lang === 'es' ? svc.es : svc.en}
                </h3>
                <p className="mt-2 mb-0 text-sm leading-relaxed text-ink-soft">
                  {lang === 'es' ? svc.leadEs : svc.leadEn}
                </p>
                <p className="tnum mt-3 mb-0 text-sm text-brand">
                  {lang === 'es' ? svc.daysEs : svc.daysEn}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-14 grid gap-4 sm:grid-cols-2">
        <Link href={p('/offices')} className="border border-line p-6 transition hover:border-brand">
          <h3 className="text-lg font-semibold text-ink">{s.home.officesTitle}</h3>
          <p className="mt-1 mb-0 text-sm text-ink-mute">{s.home.officesLead}</p>
        </Link>
        <Link href={p('/report')} className="border border-line p-6 transition hover:border-brand">
          <h3 className="text-lg font-semibold text-ink">{s.home.reportTitle}</h3>
          <p className="mt-1 mb-0 text-sm text-ink-mute">{s.home.reportLead}</p>
        </Link>
      </section>
    </main>
  )
}

function Ledger({
  label, figure, second, note,
}: { label: string; figure: string; second?: string | null; note: string }) {
  return (
    <div className="border border-line p-5">
      <p className="mb-1 text-sm font-medium text-ink-mute">{label}</p>
      <p className="tnum mb-0 text-2xl font-extrabold text-ink">{figure}</p>
      {second && <p className="tnum mt-1 mb-0 text-sm text-ink-soft">{second}</p>}
      <p className="mt-3 mb-0 text-xs leading-relaxed text-ink-mute">{note}</p>
    </div>
  )
}
