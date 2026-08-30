import Link from 'next/link'
import Ask from '@/components/Ask'
import ThemeSwitch from '@/components/ThemeSwitch'
import { Mark } from '@/components/Logo'
import { ASK_HREF } from '@/lib/contact'
import { nf, path, pick, strings, type Lang } from '@/lib/i18n'
import { navLinks } from '@/lib/nav'
import { CATEGORIES, GROUPS, categoriesIn } from '@/lib/registry/categories'
import { BRANCHES } from '@/lib/registry/offices'

/**
 * One footer, holding what used to be two things stacked.
 *
 * The taxonomy directory and the footer proper were separate blocks, one after
 * the other, each with its own heading, its own rules and its own idea of what
 * a link looks like: forty-three bordered chips in eight labelled groups, then
 * a horizontal rule, then a creed, then a rule, then three columns of plain
 * text links. Two site maps on top of each other, and a reader scrolling to the
 * bottom met the same information twice in two visual languages.
 *
 * It is now a single directory in one language: a masthead rail on the left and
 * a grid of link columns on the right, which is the shape a site with this many
 * destinations has converged on everywhere it is done well. Fifty-three links
 * fit in the height the old taxonomy alone used to take.
 *
 * THE SECTIONS ARE PACKED INTO COLUMNS, not laid out as a grid of equal rows.
 *
 * The grid was tried and reverted. Its argument was that a heading partway down
 * a column reads as a continuation of the list above it, so every heading should
 * sit on the baseline of its neighbours. The argument is wrong about how these
 * are read: a heading is set in ink and semibold above a run of muted links, and
 * that contrast is what separates two sections, not their altitude. Nobody scans
 * a footer along a row. They scan down a column until the subject they want.
 *
 * What the grid actually costs is a row as tall as its tallest section, so a
 * ten-item group beside a two-item one leaves a hole under the short one, and
 * ten sections of very different lengths make several of those. This is a
 * directory of forty-three kinds, and packing it is why it fits in the height
 * the taxonomy alone used to take. It is also, checked against how sites with
 * this many destinations actually build the bottom of a page, the ordinary
 * shape: stacked headed groups per column, at whatever altitude the group above
 * leaves them.
 *
 * CHIPS BECAME TEXT, and the tap target came with them. The chips were bordered
 * boxes because a border is a thumb-sized target; the rows here keep `py-1.5`
 * and go full width for the same reason, so the target survived losing its
 * outline. What it drops is forty-three competing rectangles, which at this
 * count read as a control panel rather than an index.
 *
 * THE RAIL CARRIES THE PROSE, the columns carry only links, so neither has to
 * set type at two widths. The creed leads it, still: a footer that opens with a
 * legal disclaimer tells the reader what the project is afraid of.
 */

type Section = { id: string; label: string; links: { href: string; label: string }[] }

/**
 * Pack sections into `count` columns of the most even height achievable, in
 * order.
 *
 * Height is counted in rows, a heading being worth about two, which is roughly
 * what it costs in the rendered grid. Order is preserved rather than sorted by
 * size: these are eight named subjects plus two navigation blocks, and a reader
 * scanning for one expects them in the order the site names them everywhere
 * else. So the columns are a partition into CONTIGUOUS runs, and the only
 * freedom is where the breaks fall.
 *
 * The breaks are found by binary search on the tallest column: for a candidate
 * height, fill greedily and count how many columns that needs; the smallest
 * height needing no more than `count` is the answer. A greedy walk against a
 * running average was tried first and is what a footer of this shape usually
 * ships with. It is wrong in a way that is easy to miss: it spends its budget
 * early, and once one column is left it has nowhere to put the remainder, so it
 * either overloads the last column or, as it did here, leaves it empty and puts
 * ten sections in three columns.
 *
 * At ten sections and four columns the search is instant, and it means adding a
 * forty-fourth kind rebalances the footer with nobody deciding anything.
 */
function columns(sections: Section[], count: number): Section[][] {
  const weigh = (s: Section) => s.links.length + 2
  const weights = sections.map(weigh)

  /** Columns needed if none may exceed `cap`. */
  const needed = (cap: number): number => {
    let used = 1
    let filled = 0
    for (const w of weights) {
      if (filled + w > cap && filled > 0) { used += 1; filled = 0 }
      filled += w
    }
    return used
  }

  let lo = Math.max(...weights)
  let hi = weights.reduce((a, b) => a + b, 0)
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2)
    if (needed(mid) <= count) hi = mid
    else lo = mid + 1
  }

  const out: Section[][] = Array.from({ length: count }, () => [])
  let at = 0
  let filled = 0
  for (const [i, s] of sections.entries()) {
    if (filled + weights[i] > lo && filled > 0 && at < count - 1) { at += 1; filled = 0 }
    out[at].push(s)
    filled += weights[i]
  }
  return out
}

export default function SiteFooter({ lang }: { lang: Lang }) {
  const s = strings(lang)
  const num = nf(lang)
  const p = (href: string) => path(lang, href)

  const sections: Section[] = [
    ...GROUPS.map(g => ({
      id: g.id,
      label: pick(g, lang),
      links: categoriesIn(g.id).map(c => ({ href: `/c/${c.id}`, label: pick(c, lang) })),
    })),
    { id: '_browse', label: s.footer.browse, links: navLinks(s).map(n => ({ href: n.href, label: n.label })) },
    {
      id: '_take', label: s.footer.take,
      links: [
        { href: '/report', label: s.nav.report },
        { href: '/petition/new', label: s.petition.startNew },
        { href: '/flagged', label: s.nav.flagged },
        { href: '/suggest', label: s.nav.suggest },
        { href: '/team', label: s.nav.team },
        { href: '/privacy', label: s.nav.privacy },
      ],
    },
  ]

  const packed = columns(sections, 4)

  return (
    <footer className="no-print mt-12 border-t border-line bg-paper-dim">
      {/* scroll-mt clears the sticky header: category pages link here by anchor. */}
      <div id="kinds" className="shell scroll-mt-24 py-14 lg:py-16">
        <div className="lg:grid lg:grid-cols-[minmax(0,19rem)_1fr] lg:gap-x-14">

          {/* ---- the rail ---- */}
          <div className="lg:pr-4">
            <Mark className="h-14 w-auto text-brand/70" />

            <p className="mt-6 mb-2 text-xl leading-snug font-extrabold tracking-tight text-ink">
              {s.footer.creed}
            </p>
            <p className="mb-0 text-sm leading-relaxed text-ink-soft">{s.footer.creedNote}</p>

            <p className="mt-7 mb-3 text-sm leading-relaxed text-ink-mute">{s.footer.disclaimer}</p>
            <p className="mb-0 text-sm leading-relaxed text-ink-mute">{s.footer.privacy}</p>

            {/* The question sits ABOVE the wordmark, not below it, because the
                wordmark and the coverage count are where the rail ends. A line
                after the signature reads as small print, and this is the one
                thing on the page addressed to the reader personally. */}
            <Ask lang={lang} href={ASK_HREF} className="mt-8" />

            {/* The domain is the wordmark in Latin, so it gets the brand split:
                the name in ink, the TLD in brand orange. */}
            <p className="mt-8 mb-0 text-sm tracking-tight">
              <span className="font-semibold text-ink">somossha</span>
              <span className="font-semibold text-brand">.me</span>
            </p>
            <p className="mt-1.5 mb-0 text-xs text-ink-mute">
              {s.home.coverageCount(num(CATEGORIES.length), num(BRANCHES.length))}
            </p>
          </div>

          {/* ---- the directory ----
              The rule is the rail's edge, drawn on the grid rather than between
              the columns, so the four link columns stay evenly spaced whatever
              the packing puts in them. It only exists once the two sit side by
              side; stacked, the gap is the separation. */}
          <div className="mt-12 grid grid-cols-2 gap-x-8 gap-y-10 border-t border-line pt-10 sm:grid-cols-3 lg:mt-0 lg:grid-cols-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-14">
            {packed.map((column, i) => (
              <div key={i} className="space-y-9">
                {column.map(sec => (
                  <nav key={sec.id} aria-label={sec.label}>
                    <h2 className="mb-1 text-sm font-semibold text-ink">{sec.label}</h2>
                    <ul>
                      {sec.links.map(l => (
                        <li key={l.href}>
                          <Link
                            href={p(l.href)}
                            className="block py-1.5 text-sm leading-snug text-ink-mute transition hover:text-brand"
                          >
                            {l.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </nav>
                ))}
              </div>
            ))}
          </div>
        </div>

        {/* ---- the colophon rail ----
            The last line of the site, under its own rule: where the work was
            done on the left, and the one control that changes how the page
            looks on the right.

            THE THEME SWITCH LIVES DOWN HERE rather than in the header, and that
            is a judgement about how often it is used. A reader sets it once, or
            never, and a control in the masthead competes for attention with
            seven navigation items and the button that files a complaint. The
            bottom of the page is where a setting belongs; it is also where a
            reader who has just finished reading in the wrong colours will look
            for it.

            The place line is a city and not a name. This ledger is about
            Bangladeshi offices rather than about whoever keeps it, and nothing
            here identifies a person. */}
        <div className="mt-14 flex flex-wrap items-center justify-between gap-x-6 gap-y-5 border-t border-line pt-8">
          <p className="mb-0 flex flex-wrap items-baseline gap-x-2 text-xs text-ink-mute">
            {/* Tracked and upper-cased in English only. Bangla has no upper
                case and letter-spacing prises the parts of a conjunct apart,
                so the same rule that makes a Latin label read as a label makes
                a Bangla one read as broken. Same reasoning as the colophon
                label on /team. */}
            <span className={lang === 'en' ? 'tracking-[0.14em] uppercase' : undefined}>
              {s.theme.setIn}
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-ink-soft italic">{s.theme.withCare}</span>
          </p>
          <ThemeSwitch lang={lang} />
        </div>
      </div>
    </footer>
  )
}
