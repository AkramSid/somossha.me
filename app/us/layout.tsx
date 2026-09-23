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
      <head />
      <body>
        <style>{styles}</style>
        <main className="us-shell">
          <h1>Somossha.me — US edition</h1>
          <p className="lead">
            The ledger for how much it costs to deal with a public office — from
            this side of the border. The Bangladesh ledger stays at
            somossha.me; this is its US counterpart.
          </p>
          <div className="cards">
            <Link className="card" href="/us/offices">
              <strong>Offices</strong>
              <span>Federal and state agencies being tracked.</span>
            </Link>
            <Link className="card" href="/us/report">
              <strong>Report</strong>
              <span>Record a fee, a delay, or a refusal.</span>
            </Link>
          </div>
          <p className="note">
            Skeleton of the regional split: routing, geo-force, and the
            allowlist. The office registry and the report form land next.
          </p>
        </main>
      </body>
    </html>
  )
}