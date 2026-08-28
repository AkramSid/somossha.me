import type { Metadata, Viewport } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Noto_Sans_Bengali } from 'next/font/google'
import { Lockup, Mark } from '@/components/Logo'
import LangSwitch from '@/components/LangSwitch'
import CopyGuard from '@/components/CopyGuard'
import MobileReportMenu from '@/components/MobileReportMenu'
import KindDirectory from '@/components/KindDirectory'
import { LANGS, isLang, path, strings, type Lang } from '@/lib/i18n'
import { navLinks } from '@/lib/nav'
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
  const bn = !isLang(lang) || lang === 'bn'
  const s = strings(bn ? 'bn' : 'en')
  const title = `${s.brand.name} | ${s.brand.titleLine}`
  const url = bn ? '/' : '/en'

  return {
    metadataBase: new URL('https://somossha.me'),
    title,
    description: s.brand.tagline,
    robots: { index: false, follow: false }, // opened at launch, not before
    alternates: {
      canonical: url,
      languages: { 'bn-BD': '/', en: '/en' },
    },
    // A link pasted into a group chat is how most people will first meet this
    // site, so the card is treated as a page of its own: the block wordmark on
    // paper white, the same orange, and the sentence that says what the ledger
    // is for. Drawn once at 1200x630 with the real fonts rather than generated
    // per request, because Bangla conjuncts need a shaping engine and a wrong
    // one turns সমস্যা into boxes on the one surface nobody can correct.
    openGraph: {
      type: 'website',
      siteName: s.brand.name,
      title,
      description: s.brand.tagline,
      url,
      locale: bn ? 'bn_BD' : 'en_US',
      images: [{
        url: bn ? '/og.png' : '/og-en.png',
        width: 1200, height: 630,
        alt: `${s.brand.name}, ${s.brand.titleLine}`,
      }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description: s.brand.tagline,
      images: [bn ? '/og.png' : '/og-en.png'],
    },
  }
}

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
        <header className="glass-bar no-print sticky top-0 z-30">
          <div className="shell flex flex-wrap items-center gap-x-4 gap-y-2 py-3 sm:gap-x-6 sm:gap-y-3">
            <Link href={p('/')} className="shrink-0">
              <Lockup motto={false} />
            </Link>
            <nav className="hidden flex-wrap items-center gap-x-4 gap-y-1 text-sm sm:flex sm:gap-x-5">
              {navLinks(s).map(n => (
                <Link key={n.href} href={p(n.href)} className="text-ink-soft transition hover:text-brand">
                  {n.label}
                </Link>
              ))}
            </nav>
            <div className="ml-auto flex items-center gap-3">
              <LangSwitch lang={lang} />
              {/* Mobile: the menu is the nav. Desktop: plain link, nav sits inline. */}
              <MobileReportMenu />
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
          <div className="shell py-14">

            {/* The directory first, the creed second. The taxonomy is the
                site's map: forty-three ways in, and it used to exist on the
                front page only. */}
            <KindDirectory lang={lang} />

            {/* The creed leads. A footer that opens with a legal disclaimer tells
                the reader what the project is afraid of; this one says what it is for. */}
            <div className="mt-10 flex flex-wrap items-start gap-x-10 gap-y-6 border-b border-line pb-10">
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
                  {navLinks(s).map(n => (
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
                  { href: '/suggest', label: s.nav.suggest },
                    { href: '/privacy', label: s.nav.privacy }].map(n => (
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
