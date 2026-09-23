import Link from 'next/link'
import { Mark } from '@/components/Logo'
import { US_SERVICES } from '@/lib/registry/us-charter'

/**
 * The US edition landing: the whole US surface, one screen. Same shape as the
 * BD front page's pre-launch state (see `app/[lang]/page.tsx`'s `preLaunch`
 * banner) because the two are in the same position for the same reason: zero
 * rows so far. The charters are the useful part at zero reports (see the
 * header of `lib/registry/us-charter.ts`), so they lead; the office directory
 * is the browse; the report promise is last.
 */
export default function UsLanding() {
  return (
    <main className="shell py-12">
      <p className="mb-6 border border-brand/30 bg-brand-tint px-4 py-2.5 text-sm leading-relaxed text-ink-soft">
        <strong className="text-brand">This edition is new.</strong> The official
        figures below are live; the report ledger is not yet, because the US
        report form is still being built. Zero US reports exist today.
      </p>

      <section className="relative mb-12 overflow-hidden border border-brand/30 bg-brand-tint px-6 py-8 sm:px-8">
        <Mark
          aria-hidden
          faceFill="none"
          className="pointer-events-none absolute -top-10 -right-6 hidden h-44 w-auto rotate-6 text-brand/20 select-none sm:block"
        />
        <div className="relative">
          <h1 className="text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
            somossha.me — US edition
          </h1>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-ink-soft">
            The ledger for how much it really costs to deal with a federal or
            state office. The official numbers are published here, with their
            sources. The real numbers, what people actually paid and waited,
            are the missing half — that is what this site exists to collect.
          </p>
        </div>
      </section>

      <section>
        <h2 className="text-2xl">Official fees &amp; timelines</h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-soft">
          What a service is supposed to cost and how long it is supposed to
          take, taken from the office&rsquo;s own published figures. Every
          number carries its source and the source&rsquo;s own date.
        </p>
        <ul className="mt-6 space-y-4">
          {US_SERVICES.map(svc => (
            <li key={svc.id}>
              <Link
                href={`/us/fee/${svc.id}`}
                className="block border border-line p-6 transition hover:border-brand"
              >
                <h3 className="text-xl font-semibold tracking-tight text-ink">{svc.en}</h3>
                <p className="mt-2 mb-0 text-sm leading-relaxed text-ink-soft">{svc.leadEn}</p>
                <p className="tnum mt-3 mb-0 text-sm text-brand">{svc.daysEn}</p>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-14 grid gap-4 sm:grid-cols-2">
        <Link href="/us/offices" className="border border-line p-6 transition hover:border-brand">
          <h3 className="text-lg font-semibold text-ink">Offices</h3>
          <p className="mt-1 mb-0 text-sm text-ink-mute">
            Federal, state and local agencies a report can name, by branch.
          </p>
        </Link>
        <Link href="/us/report" className="border border-line p-6 transition hover:border-brand">
          <h3 className="text-lg font-semibold text-ink">Report</h3>
          <p className="mt-1 mb-0 text-sm text-ink-mute">
            A fee, a delay, or a refusal. The US form is the next milestone.
          </p>
        </Link>
      </section>

      <p className="mt-12 border-t border-line pt-6 text-sm text-ink-mute">
        US edition of somossha.me. The Bangladesh ledger keeps its own home at{' '}
        <a href="https://somossha.me" className="text-brand underline">somossha.me</a>.
        Region-routed by geo; this side serves US readers.
      </p>
    </main>
  )
}
