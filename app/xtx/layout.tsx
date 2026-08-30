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
    font-size: 15px;
    line-height: 1.5;
  }
  a { color: var(--color-brand); }
  table { border-collapse: collapse; width: 100%; }
  th, td { text-align: left; padding: 6px 10px; border-bottom: 1px solid var(--color-line); }
  th { color: var(--color-ink-mute); font-weight: 600; font-size: 12px; text-transform: uppercase; letter-spacing: .04em; }
  button, input[type="submit"] {
    background: var(--color-brand); color: #fff; border: none; border-radius: 8px;
    padding: 12px 22px; font-size: 15px; font-weight: 600; cursor: pointer;
  }
  button:hover { background: var(--color-brand-deep); }
  input[type="date"] {
    background: var(--color-paper-dim); color: var(--color-ink);
    border: 1px solid var(--color-line); border-radius: 6px; padding: 8px 10px;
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
