import type { Metadata } from 'next'

/**
 * Its own root layout. app/xtx is a sibling of app/[lang], not a child of it:
 * proxy.ts only ever routes here on xtx.somossha.me, and that host never
 * renders a citizen-facing page, so this owes nothing to [lang]/layout.tsx's
 * fonts, chrome, or i18n. Deliberately minimal -- this is read by two people.
 */
export const metadata: Metadata = {
  title: 'somossha.me admin',
  robots: { index: false, follow: false },
}

const styles = `
  * { box-sizing: border-box; }
  body {
    margin: 0;
    background: #0b0d12;
    color: #e6e8ee;
    font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    font-size: 15px;
    line-height: 1.5;
  }
  a { color: #7dd3fc; }
  table { border-collapse: collapse; width: 100%; }
  th, td { text-align: left; padding: 6px 10px; border-bottom: 1px solid #22262f; }
  th { color: #9aa2b1; font-weight: 600; font-size: 12px; text-transform: uppercase; letter-spacing: .04em; }
  button, input[type="submit"] {
    background: #2563eb; color: #fff; border: none; border-radius: 6px;
    padding: 10px 16px; font-size: 15px; cursor: pointer;
  }
  button:hover { background: #1d4ed8; }
`

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <style dangerouslySetInnerHTML={{ __html: styles }} />
      </head>
      <body>{children}</body>
    </html>
  )
}
