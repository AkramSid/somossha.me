import type { Metadata } from 'next'
import Link from 'next/link'
import '../globals.css'

/**
 * The US region's root layout. app/us is a sibling of app/[lang], routed to by
 * proxy.ts only for US readers (plus the operator allowlist). It owes nothing
 * to [lang]/layout.tsx's Bangladesh chrome: a US reader is on the Bangladesh
 * site's new face, not a translation of it, so the landing is its own page.
 *
 * Shares the same globals.css for the same reason the xtx tool does: the brand
 * tokens are the site's identity, not a palette invented per surface.
 */
export const metadata: Metadata = {
  title: 'somossha.me | US public agencies',
  robots: { index: true, follow: true },
}

const styles = `
  body {
    margin: 0;
    background: var(--color-paper);
    color: var(--color-ink);
    font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    font-size: 16px;
    line-height: 1.5;
  }
  .us-shell { max-width: 44rem; margin: 0 auto; padding: 4rem 1.25rem; }
  h1 { font-size: 1.75rem; line-height: 1.2; margin: 0 0 0.5rem; }
  h2 { margin: 1.8rem 0 0.5rem; font-size: 1.15rem; line-height: 1.25; }
  p { margin: 0 0 1rem; }
  p.lead { color: var(--color-ink-soft); font-size: 1.05rem; }
  p.soft { color: var(--color-ink-soft); }
  .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 0.75rem; margin: 1.25rem 0 2.5rem; }
  .card { border: 1px solid var(--color-line); border-radius: 0.5rem; padding: 1rem; text-decoration: none; display: block; }
  .card strong { display: block; color: var(--color-ink); }
  .card span { color: var(--color-ink-mute); font-size: 0.85rem; }
  .note { color: var(--color-ink-mute); font-size: 0.85rem; border-top: 1px solid var(--color-line); padding-top: 1rem; }
  ul.fee-list { list-style: none; padding: 0; margin: 1.25rem 0 2rem; }
  ul.fee-list li { border: 1px solid var(--color-line); border-radius: 0.5rem; margin: 0 0 0.75rem; }
  ul.fee-list a { display: block; padding: 1rem 1.25rem; text-decoration: none; color: var(--color-ink); }
  ul.fee-list a small { display: block; color: var(--color-ink-mute); margin-top: 0.25rem; font-size: 0.85rem; }
`

export default function UsLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="light">
      <head />
      <body>
        <style>{styles}</style>
        <header className="us-shell" style={{ paddingBottom: 0 }}>
          <nav>
            <Link href="/us" className="text-brand" style={{ textDecoration: 'none', fontWeight: 600 }}>
              somossha<span style={{ fontWeight: 600 }}>.me</span>
              <span style={{ color: 'var(--color-ink-mute)', fontWeight: 400 }}> · US edition</span>
            </Link>
            <span style={{ margin: '0 0.75rem', color: 'var(--color-line-firm)' }}>/</span>
            <Link href="/us/fee" style={{ textDecoration: 'none', color: 'var(--color-ink-soft)' }}>Fees</Link>
            <span style={{ margin: '0 0.75rem', color: 'var(--color-line-firm)' }}>/</span>
            <Link href="/us/offices" style={{ textDecoration: 'none', color: 'var(--color-ink-soft)' }}>Offices</Link>
          </nav>
        </header>
        {children}
      </body>
    </html>
  )
}