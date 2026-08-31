/**
 * The branded margin on a filed document.
 *
 * A brand rule around every printed sheet. `position: fixed` is what repeats it:
 * Chrome paints a fixed element once per page, while a border on the page
 * element stops after the first. A petition that runs to three pages has to
 * read as one document on all three.
 *
 * ---------------------------------------------------------------------------
 * WHY ONLY THE RULE REPEATS, AND NOT THE TAG
 * ---------------------------------------------------------------------------
 * A fixed element is clipped to the PAGE AREA, the box inside the @page margin,
 * and a negative offset does not lift it into that margin: it disappears, or
 * lands somewhere unrelated. Both were tried. So a repeating corner tag has
 * nowhere to sit except on top of the text, and on page two it did exactly
 * that, covering the first row of the summary table.
 *
 * Flowed content also cannot be given a per-page top padding, so there is no
 * way to reserve room for it either. The tag therefore lives in the document's
 * own header, in normal flow, where it cannot collide with anything; the rule
 * carries the branding on every sheet after that. See `.doc-frame` in
 * app/globals.css.
 */
export default function PrintFrame() {
  return (
    <div
      aria-hidden="true"
      className="rounded-surface doc-frame pointer-events-none absolute inset-0 border border-brand/60 print:border-brand"
    />
  )
}

/** The corner tag. Rendered in flow, at the head of the document. */
export function PrintTag() {
  return (
    <span className="rounded-surface print-ink inline-flex items-center gap-1.5 bg-brand px-2.5 py-1 text-[10px] font-bold tracking-wide text-white uppercase">
      {/* The mark, drawn as three blocks rather than loaded as an image: a print
          stylesheet cannot depend on an external file resolving. */}
      <svg viewBox="0 0 24 10" aria-hidden="true" className="h-2.5 w-6" fill="currentColor">
        <rect x="0" y="0" width="7" height="10" rx="1" />
        <rect x="8.5" y="0" width="7" height="10" rx="1" />
        <rect x="17" y="0" width="7" height="10" rx="1" />
      </svg>
      somossha.me
    </span>
  )
}
