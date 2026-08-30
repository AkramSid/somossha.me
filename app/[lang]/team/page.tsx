import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import ThreadMark from '@/components/ThreadMark'
import Ask from '@/components/Ask'
import { ASK_HREF } from '@/lib/contact'
import { isLang, strings, type Lang } from '@/lib/i18n'

/**
 * Who runs this.
 *
 * THE HARDEST PAGE ON THE SITE TO WRITE HONESTLY. Every other page asks a
 * reader to trust a record; this one asks them to trust the people keeping it,
 * while telling them those people will not give their names. That is a real
 * thing to ask, and the only way to ask it is to say why plainly and then show
 * that nothing here depends on trusting us: reports publish unreviewed, offices
 * answer in their own words, flags are counted in public, and every figure is
 * derived from rows anyone can pull. The page is short for the same reason. A
 * long one would be a case for our character, which is not evidence.
 *
 * NO PHOTOGRAPHS, NO NAMES, NO ROLES ATTACHED TO PEOPLE. The section on the
 * work lists four JOBS, not four posts, because a post implies a person and a
 * person can be found. This is the same rule the ledger itself runs on: the
 * role and the office, never the individual.
 *
 * The mark is the whole design, and it is CSS. See components/ThreadMark.
 */
export const revalidate = 3600

/** Written once, shown twice: the href and the words under it must not drift. */
const PLIHO = 'https://pliho.com'
const PLIHO_HOST = 'pliho.com'

export async function generateMetadata(
  { params }: { params: Promise<{ lang: string }> },
): Promise<Metadata> {
  const { lang: raw } = await params
  const lang: Lang = isLang(raw) ? raw : 'bn'
  const s = strings(lang)
  return { title: s.team.title, description: s.team.lead }
}

export default async function TeamPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang: raw } = await params
  if (!isLang(raw)) notFound()
  const lang: Lang = raw
  const s = strings(lang)

  return (
    <main className="mx-auto max-w-2xl px-5 py-14 sm:px-6">
      {/* The mark leads, and it is the only ornament on the page. It is sized in
          rem rather than filling the column: a hero that fills the width reads
          as a splash screen, and this is a page about restraint. */}
      <div className="flex justify-center">
        <ThreadMark className="h-40 w-40 sm:h-48 sm:w-48" />
      </div>

      <h1 className="mt-8 text-center">{s.team.title}</h1>
      <p className="mx-auto mt-3 mb-0 max-w-lg text-center text-lg leading-relaxed text-ink-soft">
        {s.team.lead}
      </p>

      <div className="mt-14 space-y-9">
        {s.team.sections.map(sec => (
          <section key={sec.h}>
            <h2 className="text-lg">{sec.h}</h2>
            <p className="mt-2.5 mb-0 leading-[1.85] text-ink-soft">{sec.p}</p>
          </section>
        ))}
      </div>

      {/* The colophon: the one link on this site that sends a reader somewhere
          else, so it is set as a record rather than as a sentence.
          A LABEL COLUMN, NOT A STACK. Three lines of different sizes left
          aligned under each other read as an afterthought at the bottom of a
          page. Setting the label in its own column turns the same three lines
          into an entry: the reader's eye lands on the name, and the label is
          there for whoever wants to know what the name is doing there.
          NO ARROW. It was carrying two jobs, "this leaves the site" and
          "hover me", and doing both faintly at 13px. The domain underneath says
          where the link goes in words, which is the more useful half, and the
          rule sweeping out from the left on hover is the other half. */}
      <section className="mt-14 border border-line p-6 sm:grid sm:grid-cols-[minmax(0,8.5rem)_1fr] sm:gap-x-8 sm:p-8">
        {/* No uppercase and no letter-spacing. Both are Latin devices for
            making a small label read as a label, and Bangla has no upper case
            at all: tracking just prises a conjunct's parts away from each
            other. Size and colour do the same job in either script. */}
        <p className="mb-3 text-xs leading-relaxed font-medium text-ink-mute sm:mt-2 sm:mb-0">
          {s.team.buildLabel}
        </p>
        <div>
          <a
            href={PLIHO}
            target="_blank"
            rel="noopener noreferrer"
            className="hand-off text-2xl font-semibold tracking-tight text-ink no-underline transition-colors hover:text-brand focus-visible:text-brand"
          >
            {s.team.buildName}
          </a>
          <p className="mt-3 mb-0 text-sm leading-relaxed text-ink-soft">{s.team.buildNote}</p>
          <p className="mt-3 mb-0 font-mono text-[13px] text-ink-mute">{PLIHO_HOST}</p>
        </div>
      </section>

      <Ask lang={lang} href={ASK_HREF} className="mt-12" />
    </main>
  )
}
