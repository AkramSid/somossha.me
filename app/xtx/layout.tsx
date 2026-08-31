import type { Metadata } from 'next'
import '../globals.css'

/**
 * Its own root layout. app/xtx is a sibling of app/[lang], not a child of it:
 * proxy.ts only ever routes here on xtx.somossha.me, and that host never
 * renders a citizen-facing page, so this owes nothing to [lang]/layout.tsx's
 * i18n or chrome. It DOES import the same globals.css, though -- the brand
 * tokens (--color-brand, the dark-mode paper/ink pair) are the site's actual
 * identity, not a palette invented for one internal tool two people use.
 *
 * data-theme="dark" is forced rather than left to prefers-color-scheme: this
 * surface is meant to read the same way every time either of you opens it,
 * not flip with whatever the OS happens to be set to that day.
 */
export const metadata: Metadata = {
  title: 'somossha.me admin',
  robots: { index: false, follow: false },
}

const styles = `
  body {
    margin: 0;
    background: var(--color-paper);
    color: var(--color-ink);
    font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    font-size: 14px;
    line-height: 1.5;
    -webkit-font-smoothing: antialiased;
  }
  a { color: inherit; text-decoration: none; }

  /* THE SHELL. Sidebar on a desktop, a scrolling row of tabs under the header
     on a phone. Both read the same list in ui/Nav.tsx. */
  .xtx-shell { display: grid; grid-template-columns: 232px 1fr; min-height: 100vh; }
  .xtx-side {
    border-right: 1px solid var(--color-line); background: var(--color-paper-dim);
    position: sticky; top: 0; height: 100vh; overflow-y: auto; padding: 18px 0;
  }
  .xtx-main { min-width: 0; }
  .xtx-bar {
    display: flex; align-items: center; justify-content: space-between; gap: 12px;
    padding: 12px 22px; border-bottom: 1px solid var(--color-line);
    position: sticky; top: 0; background: color-mix(in srgb, var(--color-paper) 88%, transparent);
    backdrop-filter: blur(8px); z-index: 10;
  }
  .xtx-body { padding: 22px 22px 90px; }

  .xtx-nav { display: flex; flex-direction: column; gap: 1px; padding: 0 10px; }
  .xtx-nav-item {
    padding: 7px 12px; color: var(--color-ink-mute); font-size: 14px;
    border-left: 2px solid transparent;
  }
  .xtx-nav-item:hover { color: var(--color-ink); background: var(--color-hatch-a); }
  .xtx-nav-item.is-active {
    color: var(--color-ink); background: var(--color-hatch-a);
    border-left-color: var(--color-brand); font-weight: 600;
  }

  /* Square, per the site's own rule. A rounded card with a soft shadow is
     product-tile grammar; this surface reads filed complaints. */
  .xtx-card { background: var(--color-paper-dim); border: 1px solid var(--color-line); padding: 12px 14px; }
  .xtx-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(148px, 1fr)); gap: 10px; }
  .xtx-label { font-size: 11px; text-transform: uppercase; letter-spacing: .07em; color: var(--color-ink-mute); }
  .xtx-num { font-size: 26px; font-weight: 700; font-variant-numeric: tabular-nums; line-height: 1.25; }
  .xtx-sub { font-size: 12px; color: var(--color-ink-mute); }
  .xtx-h { font-size: 12px; text-transform: uppercase; letter-spacing: .08em; color: var(--color-ink-mute);
           border-bottom: 1px solid var(--color-line); padding-bottom: 7px; margin: 30px 0 12px; }

  table { border-collapse: collapse; width: 100%; font-size: 13px; }
  th, td { text-align: left; padding: 7px 10px; border-bottom: 1px solid var(--color-line); vertical-align: top; }
  th { color: var(--color-ink-mute); font-weight: 600; font-size: 11px; text-transform: uppercase; letter-spacing: .05em;
       position: sticky; top: 0; background: var(--color-paper); }
  td.num, th.num { text-align: right; font-variant-numeric: tabular-nums; }
  tbody tr:hover { background: var(--color-hatch-a); }
  /* A wide table scrolls inside its own box; the page never scrolls sideways. */
  .xtx-scroll { overflow-x: auto; border: 1px solid var(--color-line); max-height: 70vh; overflow-y: auto; }

  .xtx-chip {
    display: inline-block; font-size: 11px; padding: 1px 7px; border: 1px solid var(--color-line);
    color: var(--color-ink-soft); white-space: nowrap; font-variant-numeric: tabular-nums;
  }
  /* Delivered is unmarked: receiving what you were sent is the baseline, not an
     achievement. Only the bad state takes brand. Same rule as the public charts. */
  .xtx-chip.bad { border-color: var(--color-brand); color: var(--color-brand); }
  .xtx-chip.unknown { border-style: dashed; color: var(--color-ink-mute); }

  button, input[type="submit"] {
    background: var(--color-brand); color: #fff; border: none;
    padding: 8px 16px; font-size: 13px; font-weight: 600; cursor: pointer;
  }
  button:hover { background: var(--color-brand-deep); }
  .xtx-ghost {
    background: transparent; color: var(--color-ink-mute); border: 1px solid var(--color-line);
    display: inline-flex; align-items: center; gap: 7px; padding: 6px 12px; font-weight: 500;
  }
  .xtx-ghost:hover { background: var(--color-hatch-a); color: var(--color-ink); }
  .xtx-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--color-ink-mute); display: inline-block; }
  .xtx-dot.is-live { background: var(--color-brand); animation: xtx-pulse 2s ease-in-out infinite; }
  @keyframes xtx-pulse { 50% { opacity: .35; } }

  input[type="date"], input[type="text"], input[type="search"], select, textarea {
    background: var(--color-paper); color: var(--color-ink);
    border: 1px solid var(--color-line); padding: 7px 10px; font-size: 13px; font-family: inherit;
  }

  /* PHONE. The sidebar becomes a horizontal strip of tabs, which is the one
     shape that survives a 360px viewport without a hamburger nobody opens. */
  @media (max-width: 820px) {
    .xtx-shell { grid-template-columns: 1fr; }
    .xtx-side {
      position: static; height: auto; border-right: none;
      border-bottom: 1px solid var(--color-line); padding: 0;
    }
    .xtx-nav { flex-direction: row; overflow-x: auto; padding: 0; scrollbar-width: none; }
    .xtx-nav::-webkit-scrollbar { display: none; }
    .xtx-nav-item {
      border-left: none; border-bottom: 2px solid transparent; white-space: nowrap; padding: 11px 15px;
    }
    .xtx-nav-item.is-active { border-left: none; border-bottom-color: var(--color-brand); }
    .xtx-body { padding: 16px 14px 80px; }
    .xtx-bar { padding: 10px 14px; }
  }
`

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="dark">
      <head>
        <style dangerouslySetInnerHTML={{ __html: styles }} />
      </head>
      <body>{children}</body>
    </html>
  )
}
