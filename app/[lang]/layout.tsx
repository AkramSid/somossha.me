import type { Metadata, Viewport } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Noto_Sans_Bengali } from 'next/font/google'
import { Lockup, Mark } from '@/components/Logo'
import LangSwitch from '@/components/LangSwitch'
import CopyGuard from '@/components/CopyGuard'
import MobileReportMenu from '@/components/MobileReportMenu'
import { LANGS, isLang, path, strings, type Lang } from '@/lib/i18n'
import '../globals.css'

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
}

const bengali = Noto_Sans_Bengali({
  subsets: ['bengali', 'latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-bengali',
  display: 'swap',
})

// Both languages are prerendered. Neither is generated on demand.
export function generateStaticParams() {
  return LANGS.map(lang => ({ lang }))
}

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params
  const s = strings(isLang(lang) ? lang : 'bn')
  return {
    title: `${s.brand.name} | ${s.brand.aCitizensLedger}`,
    description: s.brand.tagline,
    robots: { index: false, follow: false }, // opened at launch, not before
    alternates: {
      canonical: lang === 'en' ? '/en' : '/',
      languages: { 'bn-BD': '/', en: '/en' },
    },
  }
}

const NAV = (s: ReturnType<typeof strings>) => [
  { href: '/',         label: s.nav.ledger },
  { href: '/explore',  label: s.nav.data },
  { href: '/offices',  label: s.nav.offices },
  { href: '/petition', label: s.nav.petitions },
  { href: '/track',    label: s.nav.track },
]

export default async function RootLayout({
  children, params,
}: { children: React.ReactNode; params: Promise<{ lang: string }> }) {
  const { lang: raw } = await params
  if (!isLang(raw)) notFound()
  const lang: Lang = raw
  const s = strings(lang)
  const p = (href: string) => path(lang, href)

  return (
    <html lang={lang === 'bn' ? 'bn' : 'en'} className={bengali.variable}>
      <body className="min-h-dvh bg-paper text-ink antialiased">
        <CopyGuard />
        <header className="no-print sticky top-0 z-20 border-b border-line bg-paper/90 backdrop-blur">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-5 sm:gap-x-6 sm:gap-y-3">
            <Link href={p('/')} className="shrink-0">
              <Lockup motto={false} />
            </Link>
            <nav className="hidden flex-wrap items-center gap-x-4 gap-y-1 text-sm sm:flex sm:gap-x-5">
              {NAV(s).map(n => (
                <Link key={n.href} href={p(n.href)} className="text-ink-soft transition hover:text-brand">
                  {n.label}
                </Link>
              ))}
            </nav>
            <div className="ml-auto flex items-center gap-3">
              <LangSwitch lang={lang} />
              {/* Mobile: dropdown with quick actions. Desktop: plain link. */}
              <MobileReportMenu />
              <Link
                href={p('/report')}
                className="hidden rounded-md bg-brand px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-deep sm:inline-block"
              >
                {s.nav.report}
              </Link>
            </div>
          </div>
          {/* Mobile nav: horizontal scroll instead of wrapping */}
          <nav className="flex overflow-x-auto gap-x-4 gap-y-1 px-4 pb-2 text-sm scrollbar-none sm:hidden">
            {NAV(s).map(n => (
              <Link key={n.href} href={p(n.href)} className="shrink-0 text-ink-soft transition hover:text-brand">
                {n.label}
              </Link>
            ))}
          </nav>
        </header>

        {children}

        <footer className="no-print mt-24 border-t border-line bg-paper-dim">
          <div className="mx-auto max-w-6xl px-5 py-14">

            {/* The creed leads. A footer that opens with a legal disclaimer tells
                the reader what the project is afraid of; this one says what it is for. */}
            <div className="flex flex-wrap items-start gap-x-10 gap-y-6 border-b border-line pb-10">
              <Mark className="h-16 w-auto shrink-0 text-brand/70" />
              <div className="max-w-2xl flex-1">
                <p className="mb-2 text-xl leading-snug font-extrabold tracking-tight text-ink sm:text-2xl">
                  {s.footer.creed}
                </p>
                <p className="mb-0 text-sm leading-relaxed text-ink-soft">{s.footer.creedNote}</p>
              </div>
            </div>

            <div className="grid gap-10 py-10 sm:grid-cols-2 lg:grid-cols-4">
              <div className="lg:col-span-2">
                <h2 className="mb-3 text-xs font-semibold tracking-wider text-ink-mute uppercase">
                  {s.footer.about}
                </h2>
                <p className="mb-3 text-sm leading-relaxed text-ink-soft">{s.footer.disclaimer}</p>
                <p className="mb-0 text-sm leading-relaxed text-ink-mute">{s.footer.privacy}</p>
              </div>

              <nav>
                <h2 className="mb-3 text-xs font-semibold tracking-wider text-ink-mute uppercase">
                  {s.footer.browse}
                </h2>
                <ul className="space-y-2 text-sm">
                  {NAV(s).map(n => (
                    <li key={n.href}>
                      <Link href={p(n.href)} className="text-ink-soft transition hover:text-brand">{n.label}</Link>
                    </li>
                  ))}
                </ul>
              </nav>

              <nav>
                <h2 className="mb-3 text-xs font-semibold tracking-wider text-ink-mute uppercase">
                  {s.footer.take}
                </h2>
                <ul className="space-y-2 text-sm">
                  {[{ href: '/report', label: s.nav.report },
                    { href: '/petition/new', label: s.petition.startNew },
                    { href: '/flagged', label: s.nav.flagged },
                  { href: '/suggest', label: s.nav.suggest }].map(n => (
                    <li key={n.href}>
                      <Link href={p(n.href)} className="text-ink-soft transition hover:text-brand">{n.label}</Link>
                    </li>
                  ))}
                </ul>
              </nav>
            </div>

            {/* The domain is the wordmark in Latin, so it gets the brand split:
                the name in ink, the TLD in brand orange. */}
            <p className="mb-0 border-t border-line pt-6 text-sm tracking-tight">
              <span className="font-semibold text-ink">somossha</span><span className="font-semibold text-brand">.me</span>
            </p>
          </div>
        </footer>
      </body>
    </html>
  )
}
