import Link from 'next/link'
import { Mark } from '@/components/Logo'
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
 * THE HEADINGS LINE UP ACROSS THE ROW, and getting there meant throwing away a
 * working algorithm. The sections were packed into four columns of equal total
 * height, which balances the block beautifully and puts every heading after the
 * first at a different altitude, because the section above it in each column is
 * a different length. Scanning across the footer for a subject then means
 * reading four ragged columns instead of a grid, and the second heading in a
 * column reads as a continuation of the list above rather than a new subject.
 *
 * So the sections are grid items in one flow, four to a row, and the row's
 * height is its tallest section. Every heading sits on the baseline of its
 * neighbours. The cost is real and is the right cost to pay: a row containing a
 * ten-item group and a two-item group leaves white space under the short one.
 * Ragged bottoms are what a directory looks like; ragged tops are what a
 * mistake looks like.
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
        { href: '/privacy', label: s.nav.privacy },
      ],
    },
  ]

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
          <div className="mt-12 grid grid-cols-2 items-start gap-x-8 gap-y-10 border-t border-line pt-10 sm:grid-cols-3 lg:mt-0 lg:grid-cols-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-14">
            {sections.map(sec => (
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
        </div>
      </div>
    </footer>
  )
}
