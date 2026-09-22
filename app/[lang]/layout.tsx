import type { Metadata, Viewport } from 'next'
import { Analytics } from '@vercel/analytics/next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Noto_Sans_Bengali } from 'next/font/google'
import { Lockup } from '@/components/Logo'
import LangSwitch from '@/components/LangSwitch'
import CopyGuard from '@/components/CopyGuard'
import MobileReportMenu from '@/components/MobileReportMenu'
import SiteFooter from '@/components/SiteFooter'
import StructuredData from '@/components/StructuredData'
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
    // Opened at launch. `noindex, nofollow` sat here through fifteen sessions
    // and was the right default while the ledger was a fixture: a half-built
    // accusation about a named public office is not a thing to hand a crawler.
    //
    // What is still closed is closed per route, not here: /reply/[token] sets
    // its own noindex because its URL is a bearer credential, and app/robots.ts
    // keeps crawlers off that, /data, /track and the print duplicates.
    robots: { index: true, follow: true },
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
    <html lang={lang === 'bn' ? 'bn' : 'en'} className={bengali.variable} suppressHydrationWarning>
      <head>
        {/* BEFORE THE FIRST PAINT, and that is the whole reason it is here as a
            blocking inline script rather than an effect in a component. The
            page is served with no data-theme, so a reader who chose dark would
            otherwise get a full white page for as long as React takes to boot,
            which on the phones this site is built for is most of a second of
            flash in a dark room.

            It writes ONLY what the reader explicitly chose. `system` is stored
            as the absence of the key, and the absence of the attribute is what
            lets the prefers-color-scheme block in globals.css decide, so this
            script does nothing at all for most readers and the theme still
            works with JavaScript off.

            The key string is duplicated in components/ThemeSwitch.tsx. The two
            must agree or the page paints one theme and the control marks
            another. It is four lines and it has to run before React exists, so
            there is nowhere shared to put it. */}
        <script
          dangerouslySetInnerHTML={{ __html:
            "try{var t=localStorage.getItem('somossha-theme');" +
            "if(t==='dark'||t==='light')document.documentElement.setAttribute('data-theme',t)}catch(e){}",
          }}
        />
        {/* The visit beacon. One fire-and-forget POST, no response read, every
            failure swallowed. It is deferred so it never competes with the
            page's own bytes on a 2G connection, and it is a separate request
            rather than work done during render because reading headers in a
            page opts the whole route out of ISR. See app/hit/route.ts.

            IT NOW CARRIES `src`, held in sessionStorage rather than read from
            the current URL, because the marker is on the inbound link and the
            report is filed two or three pages later. Reading location.search
            here would credit the landing page and then lose the campaign the
            moment the visitor clicked anything.

            sessionStorage, not localStorage: the attribution should die with
            the tab. A marker that survives for weeks would still be crediting a
            campaign to someone who came back later by typing the address, and
            on a shared phone it would outlive the person it belonged to. */}
        <script
          defer
          dangerouslySetInnerHTML={{ __html:
            "try{var s='';" +
            "try{var q=new URLSearchParams(location.search).get('src');" +
            "if(q)sessionStorage.setItem('somossha-src',q);" +
            "s=sessionStorage.getItem('somossha-src')||''}catch(e){}" +
            "fetch('/hit',{method:'POST',keepalive:true," +
            "headers:{'content-type':'application/json'}," +
            "body:JSON.stringify({src:s,step:/\\/report\\/quick$/.test(location.pathname)?'quick':/\\/report$/.test(location.pathname)?'report':'land'})" +
            "}).catch(function(){})}catch(e){}",
          }}
        />
      </head>
      <body className="min-h-dvh bg-paper text-ink antialiased">
        {/* What this site IS, for a crawler. See components/StructuredData. */}
        <StructuredData lang={lang} />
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

        <SiteFooter lang={lang} />

        {/* Page counts only. Served first-party from /_vercel/insights, which is
            why the CSP needs no host added and why the privacy page can still
            say no third party sees a visit. If this component ever gains an
            option that identifies a reader, the privacy page is wrong. */}
        <Analytics />
      </body>
    </html>
  )
}
