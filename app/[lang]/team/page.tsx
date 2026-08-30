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

      {/* The one link on this site that sends a reader somewhere else. It gets
          the one animation, because it is a handover and should feel like one:
          the rule sweeps out from the left while the arrow steps right. */}
      <section className="mt-14 border-t border-line pt-9">
        <p className="mb-1 text-xs tracking-[0.08em] text-ink-mute uppercase">{s.team.buildLabel}</p>
        <p className="mb-1 text-xl">
          <a
            href="https://pliho.com"
            target="_blank"
            rel="noopener noreferrer"
            className="hand-off inline-flex items-baseline gap-1.5 font-semibold text-ink no-underline transition-colors hover:text-brand focus-visible:text-brand"
          >
            {s.team.buildName}
            <svg viewBox="0 0 20 20" width="13" height="13" fill="none" stroke="currentColor"
                 strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"
                 className="hand-off-arrow translate-y-[-1px]" aria-hidden="true">
              <path d="M4 10h11M10.5 5.5L15 10l-4.5 4.5" />
            </svg>
          </a>
        </p>
        <p className="mb-0 text-sm text-ink-mute">{s.team.buildNote}</p>
      </section>

      <Ask lang={lang} href={ASK_HREF} className="mt-12" />
    </main>
  )
}
