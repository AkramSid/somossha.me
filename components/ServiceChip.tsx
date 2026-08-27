import { pick, type Lang } from '@/lib/i18n'
import { abuseById, costById, resultById, wasAbused } from '@/lib/model/service'

/**
 * "Did they get served, and what did it cost" as a chip.
 *
 * COLOUR RULE, inherited from the brand system in globals.css: green, red and
 * blue are the three Bangladeshi party palettes and this project stays out of
 * all of them. So a good outcome is not green. It is unmarked: plain ink on a
 * hairline, the visual default. Only the bad outcome takes the brand orange,
 * which already means "flagged" everywhere else on the site.
 *
 * That inversion is also the honest one. A citizen receiving the service they
 * are entitled to is the baseline, not an achievement worth a badge.
 */
export function ResultChip({ id, lang, size = 'sm' }: { id: string | null; lang: Lang; size?: 'sm' | 'xs' }) {
  const r = resultById(id ?? '')
  if (!r) return null
  const bad = !r.got
  return (
    <span
      className={[
        'inline-flex shrink-0 items-center gap-1.5 rounded-full border font-medium whitespace-nowrap',
        size === 'xs' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs',
        bad
          ? 'border-brand/30 bg-brand-tint text-brand'
          : 'border-line bg-paper/70 text-ink-soft',
      ].join(' ')}
    >
      <span
        aria-hidden="true"
        className={`h-1.5 w-1.5 rounded-full ${bad ? 'bg-brand' : 'bg-ink-mute'}`}
      />
      {pick(r, lang)}
    </span>
  )
}

/** What it took. Same colour rule: only a price worth flagging is flagged. */
export function CostChip({ id, lang, size = 'sm' }: { id: string | null; lang: Lang; size?: 'sm' | 'xs' }) {
  const c = costById(id ?? '')
  if (!c) return null
  return (
    <span
      className={[
        'inline-flex shrink-0 items-center rounded-full border font-medium whitespace-nowrap',
        size === 'xs' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs',
        c.clean
          ? 'border-line bg-paper/70 text-ink-soft'
          : 'border-brand/25 bg-brand-tint/60 text-brand',
      ].join(' ')}
    >
      {pick(c, lang)}
    </span>
  )
}

/**
 * What was done to the reporter.
 *
 * Rendered ONLY when something was. `none` and null both mean "no" and produce
 * nothing: a chip reading "not mistreated" on every card would turn the absence
 * of harm into a badge and drown the cards where it matters.
 *
 * Always brand orange. This is the one fact on a card that should stop a reader,
 * and unlike the service outcome there is no benign value of it to render calmly.
 */
export function AbuseChip({ id, lang, size = 'sm' }: { id: string | null; lang: Lang; size?: 'sm' | 'xs' }) {
  if (!wasAbused(id)) return null
  const a = abuseById(id ?? '')
  if (!a) return null
  return (
    <span
      className={[
        'inline-flex shrink-0 items-center gap-1 rounded-full border border-brand/40 bg-brand-tint font-semibold whitespace-nowrap text-brand',
        size === 'xs' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs',
      ].join(' ')}
    >
      <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" className="h-3 w-3">
        <path fillRule="evenodd" d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.63-1.516 2.63H3.72c-1.347 0-2.189-1.463-1.515-2.63L8.485 2.495zM10 5a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-3.5A.75.75 0 0110 5zm0 9a1 1 0 100-2 1 1 0 000 2z" clipRule="evenodd" />
      </svg>
      {pick(a, lang)}
    </span>
  )
}
