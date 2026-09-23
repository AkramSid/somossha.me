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
 * THE SECTIONS SIT IN A STRICT GRID MATRIX, one heading per cell, and every row
 * of headings shares a horizontal grid line.
 *
 * This is the layout the grid-matrix request demands and it is deliberate about
 * the trade. A column-packed directory lets a long group's links run to the
 * foot of the column, so the next group's heading lands partway down that
 * column, at whatever altitude the previous list left it. Scanning down a
 * column, the separation has to carry the read. A strict matrix gives that job
 * to a fixed line instead: "Abuse of power", "Recruitment & exams",
 * "Environment & commons" and their row-mates each start on the same baseline,
 * because no cell may begin below where its row began. The cost of that
 * alignment is the space a shorter group leaves at the bottom of its row; the
 * matrix rows are sized by their tallest cell. That is a real cost, and it is
 * the cost of the invariant the request specifies: a heading at an altitude
 * dictated by the list above it is exactly what this layout refuses to show.
 *
 * Each ROW is its own grid, `repeat(4, 1fr)`, so a row never inherits the
 * height of the row above it either. Every header in a row sits on the top
 * grid line of that row, synchronised regardless of the lists beneath it.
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
 * Chunk sections into explicit horizontal rows of `per`.
 *
 * The directory is a strict grid matrix: every row is its own grid and every
 * heading sits on its row's top grid line. Chunking here is what makes that
 * true — the first `per` sections form the first row, the next `per` the next,
 * and a section can never spill into the row below to bury its neighbour's
 * heading at a list-height altitude. Order is preserved: these are eight named
 * subjects plus two navigation blocks, and a reader scanning for one expects
 * them in the order the site names them everywhere else.
 *
 * Grid auto-placement would also fill row by row, but only while every cell has
 * the same declared span; wrapping the rows in their own grid containers makes
 * the "one row, one grid" invariant structural instead of incidental, so a
 * future editor who adds a section or reorders the rows cannot silently return
 * the footer to column packing.
 */
function rowsOf<T>(items: readonly T[], per: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += per) out.push(items.slice(i, i + per))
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

  const rows = rowsOf(sections, 4)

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
              the rows put in them. It only exists once the two sit side by
              side; stacked, the gap is the separation.

              STRICT GRID MATRIX: each row below is its own grid of four equal
              columns. Every heading in a row starts on the row's top grid line,
              so "Abuse of power", "Recruitment & exams" and "Environment &
              commons" all share the same baseline in their rows — a heading is
              never pushed down to where the list above it happens to end. That
              is the whole point of rows over packed columns. */}
          <div className="mt-12 border-t border-line pt-10 lg:mt-0 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-14">
            <div className="space-y-10">
              {rows.map((row, i) => (
                <div key={i} className="grid grid-cols-2 items-start gap-x-8 sm:grid-cols-3 lg:grid-cols-4">
                  {row.map(sec => (
                    <nav key={sec.id} aria-label={sec.label} className="self-start">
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
            {/* Tracked in English only. Bangla has no upper case and letter-spacing
                prises the parts of a conjunct apart, so the same rule that
                makes a Latin label read as a label makes a Bangla one read as
                broken. The line is set in sentence case: "Made in New York
                City", not a caption. Same reasoning as the colophon label on
                /team. */}
            <span className={lang === 'en' ? 'tracking-[0.14em]' : undefined}>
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
