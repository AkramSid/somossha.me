import { pick, type Lang } from '@/lib/i18n'
import { costById, resultById } from '@/lib/model/service'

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
