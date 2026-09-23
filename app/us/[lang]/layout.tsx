import type { Metadata } from 'next'
import { Analytics } from '@vercel/analytics/next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Lockup, Mark } from '@/components/Logo'
import ThemeSwitch from '@/components/ThemeSwitch'
import CopyGuard from '@/components/CopyGuard'
import { LANGS_US, isUsLang, path, strings, type UsLang } from '@/lib/us-i18n'
import '../../globals.css'

/**
 * The US region's root layout, one level down from `app/us/[lang]`. Same
 * shape as `app/[lang]/layout.tsx`: this file owns <html>/<body>, both
 * languages are prerendered, and nothing above it (there is no `app/us/
 * layout.tsx`) wraps it, the same way BD has no root `app/layout.tsx` above
 * `app/[lang]`.
 *
 * It shares the real chrome — Logo, Mark, ThemeSwitch, CopyGuard, the same
 * `glass-bar`/`shell` primitives BD uses — but reads `lib/us-i18n.ts`, not
 * `lib/i18n.ts`. See that file's header for why the two catalogs are siblings
 * rather than one union: BD's `Lang` is threaded through the whole Bangladesh
 * site and cannot safely grow a third value.
 *
 * "US edition" does not appear anywhere in this tree on purpose — this is not
 * introduced as a lesser or separate product, it is the same ledger serving a
 * different geography, exactly the way BD's English pages are not called
 * "the English edition" anywhere in their own copy.
 */
export function generateStaticParams() {
  return LANGS_US.map(lang => ({ lang }))
}

export async function generateMetadata(
  { params }: { params: Promise<{ lang: string }> },
): Promise<Metadata> {
  const { lang: raw } = await params
  const lang: UsLang = isUsLang(raw) ? raw : 'en'
  const s = strings(lang)
  return {
    metadataBase: new URL('https://somossha.me'),
    title: `${s.brand.name} | ${s.brand.titleLine}`,
    description: s.brand.tagline,
    robots: { index: true, follow: true },
    alternates: {
      canonical: path(lang, '/'),
      languages: { en: '/us', es: '/us/es' },
    },
  }
}

const NAV = (lang: UsLang) => {
  const s = strings(lang)
  return [
    { href: path(lang, '/fee'), label: s.nav.fees },
    { href: path(lang, '/offices'), label: s.nav.offices },
  ]
}

export default async function UsLayout(
  { children, params }: { children: React.ReactNode; params: Promise<{ lang: string }> },
) {
  const { lang: raw } = await params
  if (!isUsLang(raw)) notFound()
  const lang: UsLang = raw
  const s = strings(lang)
  const p = (href: string) => path(lang, href)
  const otherLang: UsLang = lang === 'en' ? 'es' : 'en'

  return (
    <html lang={lang} suppressHydrationWarning>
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
            <Link href={p('/')} className="shrink-0">
              <Lockup motto={false} />
            </Link>
            <nav className="hidden flex-wrap items-center gap-x-4 gap-y-1 text-sm sm:flex sm:gap-x-5">
              {NAV(lang).map(n => (
                <Link key={n.href} href={n.href} className="text-ink-soft transition hover:text-brand">
                  {n.label}
                </Link>
              ))}
            </nav>
            <div className="ml-auto flex items-center gap-3">
              <Link href={path(otherLang, '/')} className="text-sm text-ink-mute underline transition hover:text-brand">
                {s.nav.otherLang}
              </Link>
              <Link
                href={p('/report')}
                className="hidden bg-brand px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-deep sm:inline-block"
              >
                {s.nav.report}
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
                  {s.footer.about}
                </p>
                <p className="mt-7 mb-0 text-sm leading-relaxed text-ink-mute">
                  {s.footer.disclaimer}
                </p>
                <p className="mt-8 mb-0 text-sm tracking-tight">
                  <span className="font-semibold text-ink">somossha</span>
                  <span className="font-semibold text-brand">.me</span>
                </p>
              </div>

              <div className="mt-12 border-t border-line pt-10 lg:mt-0 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-14">
                <nav aria-label={s.footer.browse} className="self-start">
                  <h2 className="mb-1 text-sm font-semibold text-ink">{s.footer.browse}</h2>
                  <ul>
                    {[...NAV(lang), { href: p('/report'), label: s.nav.report }].map(n => (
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
                        {s.footer.otherEdition}
                      </a>
                    </li>
                    <li>
                      <Link
                        href={path(otherLang, '/')}
                        className="block py-1.5 text-sm leading-snug text-ink-mute transition hover:text-brand"
                      >
                        {s.nav.otherLang}
                      </Link>
                    </li>
                  </ul>
                </nav>
              </div>
            </div>

            <div className="mt-14 flex flex-wrap items-center justify-between gap-x-6 gap-y-5 border-t border-line pt-8">
              <p className="mb-0 flex flex-wrap items-baseline gap-x-2 text-xs text-ink-mute">
                <span className="tracking-[0.14em]">{s.footer.madeIn}</span>
                <span aria-hidden="true">·</span>
                <span className="text-ink-soft italic">{s.footer.withCare}</span>
              </p>
              <ThemeSwitch lang={lang} />
            </div>
          </div>
        </footer>

        <Analytics />
      </body>
    </html>
  )
}
