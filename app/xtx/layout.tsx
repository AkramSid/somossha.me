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
 * data-theme="light" is forced rather than left to prefers-color-scheme: this
 * surface is meant to read the same way every time either of you opens it,
 * not flip with whatever the OS happens to be set to that day. White, because
 * this dashboard is read next to the exports it produces and the letters it
 * sends, and both of those are ink on paper.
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


  /* -----------------------------------------------------------------------
     THE INTERACTIVE OVERVIEW.

     Every control below is a real button, not a div with a click handler, so
     the whole dashboard is reachable from a keyboard and every active state is
     announced through aria-pressed rather than colour alone.

     The global 'button' rule above paints brand orange; each of these classes
     sets its own background, and a class beats an element selector, so none of
     them need !important. -------------------------------------------------- */

  .xtx-controls {
    display: flex; flex-wrap: wrap; gap: 10px; align-items: center;
    justify-content: space-between; margin: 0 0 16px;
  }
  .xtx-active { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }

  /* Segmented range picker. Filled dark for the active window: on white, the
     inverse is the one state that cannot be mistaken for a hover. */
  .xtx-seg { display: inline-flex; border: 1px solid var(--color-line); background: var(--color-paper); }
  .xtx-seg-b {
    background: transparent; color: var(--color-ink-mute); font-weight: 500;
    padding: 6px 13px; border-right: 1px solid var(--color-line);
    transition: background .15s ease, color .15s ease;
  }
  .xtx-seg-b:last-child { border-right: none; }
  .xtx-seg-b:hover { background: var(--color-hatch-a); color: var(--color-ink); }
  .xtx-seg-b.is-on { background: var(--color-ink); color: var(--color-paper); }

  /* A removable filter, wherever one is active. */
  .xtx-chip-x {
    align-self: flex-start; background: transparent; color: var(--color-ink-mute);
    border: 1px solid var(--color-line); font-size: 11px; font-weight: 500;
    padding: 3px 9px; margin: 0 0 9px; transition: color .15s ease, border-color .15s ease;
  }
  .xtx-active .xtx-chip-x { margin: 0; }
  .xtx-chip-x:hover { background: transparent; color: var(--color-brand); border-color: var(--color-brand); }

  /* The four headline metrics. Clicking one draws it in the chart below, which
     is why they are buttons and carry a pressed state. */
  .xtx-kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(168px, 1fr)); gap: 10px; }
  .xtx-kpi {
    display: flex; flex-direction: column; gap: 2px; align-items: flex-start; text-align: left;
    background: var(--color-paper-dim); color: var(--color-ink);
    border: 1px solid var(--color-line); border-top: 2px solid transparent;
    padding: 11px 14px 13px; font-weight: 400;
    transition: background .15s ease, border-color .15s ease;
  }
  .xtx-kpi:hover { background: var(--color-hatch-a); border-color: var(--color-ink-mute); }
  .xtx-kpi.is-on { background: var(--color-paper); border-color: var(--color-line); border-top-color: var(--color-brand); }

  /* THE CHART. Bars, because the site's public figures are bars and a second
     chart grammar on an internal page would be a second thing to maintain. */
  .xtx-chart { position: relative; margin: 16px 0 4px; }
  .xtx-chart-bars { display: flex; align-items: flex-end; gap: 2px; height: 132px; }
  .xtx-slot {
    flex: 1 1 0; min-width: 0; height: 100%;
    display: flex; align-items: flex-end; justify-content: center;
    transition: background .12s ease;
  }
  .xtx-slot:hover, .xtx-slot.is-on { background: var(--color-hatch-a); }
  /* 78% of the slot, so bars read as separate days at 30 and still resolve to
     a visible mark at 365. A full-width bar makes a month look like a block. */
  .xtx-cbar {
    width: 78%; min-width: 2px; margin: 0 auto; background: var(--color-brand); display: block;
    transition: height .35s cubic-bezier(.4, 0, .2, 1), background .15s ease;
  }
  /* A zero is drawn, not skipped: a missing bar and a bar of height zero are
     different claims, and only one of them is true here. */
  .xtx-cbar.is-zero { background: var(--color-nodata); }
  .xtx-slot.is-on .xtx-cbar { background: var(--color-brand-deep); }
  .xtx-chart-axis {
    display: flex; justify-content: space-between; font-size: 11px;
    color: var(--color-ink-mute); border-top: 1px solid var(--color-line);
    padding-top: 5px; margin-top: 5px; font-variant-numeric: tabular-nums;
  }
  .xtx-tip {
    position: absolute; top: -6px; transform: translate(-50%, -100%);
    background: var(--color-ink); color: var(--color-paper);
    padding: 5px 9px; font-size: 12px; line-height: 1.35; white-space: nowrap;
    pointer-events: none; z-index: 6; display: flex; flex-direction: column;
  }
  .xtx-tip span { color: color-mix(in srgb, var(--color-paper) 65%, transparent); font-size: 11px; }

  /* THE PANEL GRID. One card per axis the ledger can be counted along. */
  .xtx-panels {
    display: grid; grid-template-columns: repeat(auto-fit, minmax(286px, 1fr));
    gap: 12px; margin: 26px 0 4px;
  }
  .xtx-panel {
    display: flex; flex-direction: column; min-height: 216px;
    background: var(--color-paper-dim); border: 1px solid var(--color-line); padding: 12px 14px 13px;
  }
  .xtx-panel-head {
    display: flex; align-items: flex-start; justify-content: space-between; gap: 12px;
    border-bottom: 1px solid var(--color-line); margin-bottom: 10px;
  }
  .xtx-tabs { display: flex; gap: 15px; }
  .xtx-tab {
    display: inline-block; background: transparent; color: var(--color-ink-mute);
    font-size: 14px; font-weight: 600; padding: 0 0 8px;
    border-bottom: 2px solid transparent; margin-bottom: -1px;
    transition: color .15s ease, border-color .15s ease;
  }
  .xtx-tab:hover { background: transparent; color: var(--color-ink); }
  .xtx-tab.is-on { color: var(--color-ink); border-bottom-color: var(--color-ink); }
  .xtx-metrics { display: flex; gap: 12px; }
  .xtx-metric {
    background: transparent; color: var(--color-ink-mute); font-size: 11px; font-weight: 600;
    text-transform: uppercase; letter-spacing: .07em; padding: 2px 0 8px;
    border-bottom: 2px solid transparent; margin-bottom: -1px;
    transition: color .15s ease, border-color .15s ease;
  }
  .xtx-metric:hover { background: transparent; color: var(--color-ink); }
  .xtx-metric.is-on { color: var(--color-ink); border-bottom-color: var(--color-brand); }

  .xtx-rows { display: flex; flex-direction: column; gap: 2px; flex: 1; }
  .xtx-row {
    position: relative; display: flex; align-items: center; justify-content: space-between;
    gap: 10px; overflow: hidden; text-align: left;
    background: transparent; color: var(--color-ink);
    font-size: 13px; font-weight: 500; padding: 7px 9px;
  }
  .xtx-row:hover { background: transparent; }
  /* The bar IS the row. See the header of ui/Panel.tsx. */
  .xtx-row-fill {
    position: absolute; left: 0; top: 0; bottom: 0; background: var(--color-brand-tint);
    transition: width .4s cubic-bezier(.4, 0, .2, 1), background .15s ease;
  }
  .xtx-row:hover .xtx-row-fill { background: color-mix(in srgb, var(--color-brand) 20%, transparent); }
  .xtx-row-label {
    position: relative; z-index: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  }
  .xtx-row-value { position: relative; z-index: 1; font-variant-numeric: tabular-nums; color: var(--color-ink-soft); }

  .xtx-empty {
    flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center;
    gap: 7px; min-height: 92px; color: var(--color-ink-mute); font-size: 12px; text-align: center;
  }
  .xtx-panel-note {
    font-size: 11px; line-height: 1.45; color: var(--color-ink-mute);
    border-top: 1px solid var(--color-line); margin: 11px 0 0; padding-top: 8px;
  }


  /* THE TABLE TOOLBAR: search, facet pills, the match count, a reset. ------- */
  .xtx-tools {
    display: flex; flex-wrap: wrap; gap: 8px 14px; align-items: center; margin: 0 0 12px;
  }
  .xtx-facet { display: flex; flex-wrap: wrap; gap: 5px; align-items: center; }
  .xtx-facet .xtx-label { margin-right: 2px; }
  .xtx-pill {
    background: var(--color-paper); color: var(--color-ink-mute);
    border: 1px solid var(--color-line); font-size: 12px; font-weight: 500; padding: 4px 10px;
    transition: background .15s ease, color .15s ease, border-color .15s ease;
  }
  .xtx-pill:hover { background: var(--color-hatch-a); color: var(--color-ink); }
  .xtx-pill.is-on { background: var(--color-ink); color: var(--color-paper); border-color: var(--color-ink); }
  .xtx-count { margin-left: auto; font-variant-numeric: tabular-nums; }
  .xtx-ghost .xtx-sub { color: inherit; opacity: .7; }

  /* SORTABLE HEADERS. The caret is a middle dot until the column is the one
     doing the sorting, so an unsorted table does not draw eight arrows that
     all look like they mean something. */
  .xtx-sort {
    background: transparent; color: var(--color-ink-mute);
    font: inherit; font-weight: 600; text-transform: inherit; letter-spacing: inherit;
    padding: 0; display: inline-flex; align-items: center; gap: 5px;
    transition: color .15s ease;
  }
  .xtx-sort:hover { background: transparent; color: var(--color-ink); }
  .xtx-sort.is-on { color: var(--color-ink); }
  th.num .xtx-sort { flex-direction: row-reverse; }
  .xtx-caret { font-size: 9px; color: var(--color-ink-mute); }
  .xtx-sort.is-on .xtx-caret { color: var(--color-brand); }

  /* EXPANDING A ROW. The caret rotates rather than swapping glyph, which is
     the one part of this table where the motion carries the meaning. */
  .xtx-open-h, .xtx-open-c { width: 28px; padding-left: 6px; padding-right: 0; }
  .xtx-open {
    background: transparent; color: var(--color-ink-mute); padding: 2px 4px; line-height: 1;
  }
  .xtx-open:hover { background: transparent; color: var(--color-brand); }
  .xtx-open .xtx-caret {
    display: inline-block; font-size: 15px; transition: transform .2s ease;
  }
  .xtx-open .xtx-caret.is-open { transform: rotate(90deg); }
  tr.is-open { background: var(--color-hatch-a); }
  tr.xtx-detail > td { background: var(--color-hatch-b); padding: 12px 14px 14px; }

  /* Visually hidden, still announced. */
  .xtx-sr {
    position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
    overflow: hidden; clip-path: inset(50%); white-space: nowrap; border: 0;
  }

  /* THE EXPORT CARDS. Plain anchors, so a download needs no JavaScript. */
  .xtx-sets { display: grid; grid-template-columns: repeat(auto-fit, minmax(290px, 1fr)); gap: 12px; }
  .xtx-set {
    display: flex; flex-direction: column; gap: 7px;
    background: var(--color-paper-dim); border: 1px solid var(--color-line); padding: 14px 15px 15px;
  }
  .xtx-set-head { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; }
  .xtx-set p { margin: 0; font-size: 12.5px; line-height: 1.5; color: var(--color-ink-soft); }
  .xtx-set .xtx-not { color: var(--color-ink-mute); font-size: 11.5px; }
  .xtx-dl {
    align-self: flex-start; margin-top: 3px; background: var(--color-ink); color: var(--color-paper);
    font-size: 12px; font-weight: 600; padding: 7px 13px;
    transition: background .15s ease;
  }
  .xtx-dl:hover { background: var(--color-brand); }

  /* A detail grid: every column of one row, label left, value right. */
  .xtx-fields {
    display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 1px 18px;
  }
  .xtx-field {
    display: flex; gap: 10px; justify-content: space-between; font-size: 12px;
    border-bottom: 1px solid var(--color-line); padding: 4px 0;
  }
  .xtx-field span:first-child { color: var(--color-ink-mute); }
  .xtx-field span:last-child { text-align: right; word-break: break-word; }

  /* An operator's queue: the things on a page that want a decision today. */
  .xtx-queue {
    background: var(--color-brand-tint); border: 1px solid var(--color-brand);
    padding: 12px 14px; margin-bottom: 10px;
  }
  .xtx-queue.is-warn { background: var(--color-paper-dim); border-color: var(--color-line); }

  /* Nothing above is load-bearing motion: every transition is a nicety over a
     state that is already correct without it. */
  @media (prefers-reduced-motion: reduce) {
    .xtx-seg-b, .xtx-chip-x, .xtx-kpi, .xtx-slot, .xtx-cbar,
    .xtx-tab, .xtx-metric, .xtx-row-fill, .xtx-pill, .xtx-sort,
    .xtx-open .xtx-caret, .xtx-dl { transition: none; }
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
    .xtx-panels { grid-template-columns: 1fr; margin-top: 20px; }
    .xtx-controls { align-items: stretch; }
    .xtx-seg { overflow-x: auto; scrollbar-width: none; }
    .xtx-seg::-webkit-scrollbar { display: none; }
    .xtx-seg-b { white-space: nowrap; padding: 7px 12px; }
    .xtx-chart-bars { height: 108px; }
    .xtx-count { margin-left: 0; }
    .xtx-tools { gap: 8px 10px; }
  }
`

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="light">
      <head>
        <style dangerouslySetInnerHTML={{ __html: styles }} />
      </head>
      <body>{children}</body>
    </html>
  )
}
