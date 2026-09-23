import type { Metadata } from 'next'
import '../globals.css'

/**
 * The US region's root layout. app/us is a sibling of app/[lang], routed to by
 * proxy.ts only for US readers (plus the operator allowlist). It owes nothing
 * to [lang]/layout.tsx's Bangladesh chrome: a US reader is on the Bangladesh
 * site's new face, not a translation of it, so the landing is its own page.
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
  p.lead { color: var(--color-ink-soft); margin: 0 0 2rem; font-size: 1.05rem; }
  .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 0.75rem; margin-bottom: 2.5rem; }
  .card { border: 1px solid var(--color-line); border-radius: 0.5rem; padding: 1rem; text-decoration: none; display: block; }
  .card strong { display: block; color: var(--color-ink); }
  .card span { color: var(--color-ink-mute); font-size: 0.85rem; }
  .note { color: var(--color-ink-mute); font-size: 0.85rem; border-top: 1px solid var(--color-line); padding-top: 1rem; }
`

export default function UsLanding() {
  return (
    <html lang="en" data-theme="light">
      <body>
        <style>{styles}</style>
        <main className="us-shell">
          <h1>Somossha.me — US edition</h1>
          <p className="lead">
            The ledger for what it actually costs to deal with a public office.
            The Bangladesh ledger stays at somossha.me; this is the US
            counterpart.
          </p>
          <p className="note">
            Skeleton of the regional split: routing, geo-force, allowlist. The
            office registry and the report form land next.
          </p>
        </main>
      </body>
    </html>
  )
}