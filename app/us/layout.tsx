import type { Metadata } from 'next'
import { Analytics } from '@vercel/analytics/next'
import Link from 'next/link'
import { Lockup, Mark } from '@/components/Logo'
import ThemeSwitch from '@/components/ThemeSwitch'
import CopyGuard from '@/components/CopyGuard'
import '../globals.css'

/**
 * The US region's root layout. app/us is a sibling of app/[lang], routed to by
 * proxy.ts only for US readers (plus the operator allowlist).
 *
 * IT SHARES THE REAL CHROME NOW, not a bespoke inline stylesheet. The header,
 * footer and theming are the same `glass-bar`/`shell`/`.glass-soft` primitives
 * and the same Logo/ThemeSwitch/CopyGuard components [lang]/layout.tsx uses,
 * because "US edition" was read as a second, unfinished site the moment it
 * looked like one — see the session-33 handoff. What it does NOT share is the
 * BD-specific content: `SiteFooter` and `navLinks` are wired to Bangladesh's
 * category taxonomy, petitions and team page, none of which exist here, so
 * this file keeps its own small header/footer built from the same parts
 * rather than importing that BD-shaped structure.
 *
 * The Bangla wordmark in the header is deliberate, not a leftover: the BD
 * `/en` pages show the same Bangla cube logotype regardless of language, so a
 * US reader sees the identical brand mark an English-reading BD visitor does.
 *
 * The theme script and its `somossha-theme` key are byte-for-byte the one in
 * `app/[lang]/layout.tsx` — ThemeSwitch reads the same key, so a reader's
 * light/dark choice carries across both editions of the site, not just pages
 * within one.
 */
export const metadata: Metadata = {
  title: 'somossha.me | US public agencies',
  description: 'The ledger for how much it really costs to deal with a federal or state office, and what the government itself says it should cost.',
  robots: { index: true, follow: true },
}

const NAV = [
  { href: '/us/fee', label: 'Fees' },
  { href: '/us/offices', label: 'Offices' },
]

export default function UsLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{ __html:
            "try{var t=localStorage.getItem('somossha-theme');" +
            "if(t==='dark'||t==='light')document.documentElement.setAttribute('data-theme',t)}catch(e){}",
          }}
        />
      </head>
      <body className="min-h-dvh bg-paper text-ink antialiased">
        <CopyGuard />
        <header className="glass-bar no-print sticky top-0 z-30">
          <div className="shell flex flex-wrap items-center gap-x-4 gap-y-2 py-3 sm:gap-x-6 sm:gap-y-3">
            <Link href="/us" className="shrink-0">
              <Lockup motto={false} />
            </Link>
            <span className="hidden text-sm text-ink-mute sm:inline">US edition</span>
            <nav className="hidden flex-wrap items-center gap-x-4 gap-y-1 text-sm sm:flex sm:gap-x-5">
              {NAV.map(n => (
                <Link key={n.href} href={n.href} className="text-ink-soft transition hover:text-brand">
                  {n.label}
                </Link>
              ))}
            </nav>
            <div className="ml-auto flex items-center gap-3">
              <Link
                href="https://somossha.me"
                className="hidden text-sm text-ink-mute underline transition hover:text-brand sm:inline"
              >
                বাংলা edition
              </Link>
              <Link
                href="/us/report"
                className="bg-brand px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-deep"
              >
                Report
              </Link>
            </div>
          </div>
        </header>

        {children}

        <footer className="no-print mt-12 border-t border-line bg-paper-dim">
          <div className="shell py-14 lg:py-16">
            <div className="lg:grid lg:grid-cols-[minmax(0,19rem)_1fr] lg:gap-x-14">
              <div className="lg:pr-4">
                <Mark className="h-14 w-auto text-brand/70" />
                <p className="mt-6 mb-2 text-xl leading-snug font-extrabold tracking-tight text-ink">
                  One ledger, two editions.
                </p>
                <p className="mb-0 text-sm leading-relaxed text-ink-soft">
                  somossha.me began as a public ledger for Bangladeshi government
                  offices. This is the same ledger&rsquo;s US edition: what a federal
                  or state service is supposed to cost, and what it actually cost you.
                </p>
                <p className="mt-7 mb-0 text-sm leading-relaxed text-ink-mute">
                  Every fee published here is cited to the office&rsquo;s own page,
                  with the date it was checked.
                </p>
                <p className="mt-8 mb-0 text-sm tracking-tight">
                  <span className="font-semibold text-ink">somossha</span>
                  <span className="font-semibold text-brand">.me</span>
                </p>
              </div>

              <div className="mt-12 border-t border-line pt-10 lg:mt-0 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-14">
                <nav aria-label="US edition" className="self-start">
                  <h2 className="mb-1 text-sm font-semibold text-ink">Browse</h2>
                  <ul>
                    {[...NAV, { href: '/us/report', label: 'Report' }].map(n => (
                      <li key={n.href}>
                        <Link
                          href={n.href}
                          className="block py-1.5 text-sm leading-snug text-ink-mute transition hover:text-brand"
                        >
                          {n.label}
                        </Link>
                      </li>
                    ))}
                    <li>
                      <a
                        href="https://somossha.me"
                        className="block py-1.5 text-sm leading-snug text-ink-mute transition hover:text-brand"
                      >
                        Bangladesh edition
                      </a>
                    </li>
                  </ul>
                </nav>
              </div>
            </div>

            <div className="mt-14 flex flex-wrap items-center justify-between gap-x-6 gap-y-5 border-t border-line pt-8">
              <p className="mb-0 flex flex-wrap items-baseline gap-x-2 text-xs text-ink-mute">
                <span className="tracking-[0.14em]">Made in New York City</span>
                <span aria-hidden="true">·</span>
                <span className="text-ink-soft italic">with care.</span>
              </p>
              <ThemeSwitch lang="en" />
            </div>
          </div>
        </footer>

        <Analytics />
      </body>
    </html>
  )
}
