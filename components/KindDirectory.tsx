import Link from 'next/link'
import { path, pick, strings, type Lang } from '@/lib/i18n'
import { nf } from '@/lib/i18n'
import { CATEGORIES, GROUPS, categoriesIn } from '@/lib/registry/categories'
import { BRANCHES } from '@/lib/registry/offices'

/**
 * The full taxonomy, as a directory of links.
 *
 * It lived at the bottom of the front page, which is the one page that already
 * has fourteen other things on it, and it was invisible from everywhere else.
 * As a footer block it is reachable from all 43 category pages, every complaint
 * page and every form, which is where a reader is most likely to want a
 * different kind than the one they are looking at.
 *
 * Chips rather than columns of text. The groups hold between two and ten kinds,
 * so a column per group leaves the short ones as stubs beside the long ones,
 * and the only way to level that is to truncate. Chips wrap, so a group is as
 * wide as the row and as tall as it needs to be, and all 43 fit.
 *
 * Bordered boxes, not underlined text: every one of these is a link, and a
 * bordered box is a target a thumb can hit. A hover underline on a list this
 * long also drew a rule under one item at a time, which read as an error state.
 */
export default function KindDirectory({ lang }: { lang: Lang }) {
  const s = strings(lang)
  const num = nf(lang)
  const p = (href: string) => path(lang, href)

  return (
    <section id="kinds" className="scroll-mt-24 border-b border-line pb-10">
      <h2 className="text-xl font-extrabold tracking-tight sm:text-2xl">{s.home.coverage}</h2>
      <p className="mt-2 mb-0 max-w-3xl text-sm leading-relaxed text-ink-soft">{s.home.coverageNote}</p>

      <div className="mt-8 grid gap-y-10 lg:grid-cols-2 lg:gap-x-0">
        {[GROUPS.slice(0, 4), GROUPS.slice(4)].map((column, i) => (
          <div key={i} className={i === 0 ? 'lg:pr-10' : 'lg:border-l lg:border-line lg:pl-10'}>
            <div className="space-y-7">
              {column.map(g => (
                <div key={g.id}>
                  <h3 className="text-xs tracking-[0.12em] text-ink-mute uppercase">{pick(g, lang)}</h3>
                  <ul className="mt-2.5 flex flex-wrap gap-2">
                    {categoriesIn(g.id).map(c => (
                      <li key={c.id}>
                        <Link
                          href={p(`/c/${c.id}`)}
                          className="block border border-line bg-paper px-3 py-1.5 text-sm text-ink-soft transition hover:border-brand hover:bg-brand-tint hover:text-brand"
                        >
                          {pick(c, lang)}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <p className="mt-8 mb-0 text-sm text-ink-mute">
        {s.home.coverageCount(num(CATEGORIES.length), num(BRANCHES.length))}
      </p>
    </section>
  )
}
