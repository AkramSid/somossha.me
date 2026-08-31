'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { toBn } from '@/lib/format'
import { pick, strings, type Lang } from '@/lib/i18n'
import { GROUPS, categoriesIn, categoryById, type CategoryGroup, type LossClass } from '@/lib/registry/categories'

/**
 * "What kind of problem?", the first question the form asks.
 *
 * WHY THIS IS NOT A DROPDOWN AND A ROW OF WORD CHIPS ANY MORE. It was, and on a
 * phone the chips carried the category NAME and nothing else: the sentence that
 * explains what each kind means lived in a `title` attribute, which a touch
 * screen has no way to show. So the one question where a reporter is most
 * likely to be unsure -- is my problem ঘুষ or অতিরিক্ত ফি? -- was answered from a
 * two-word label, and picking wrong sends the whole report into the wrong
 * ledger. The hint is now on screen, under the name it belongs to.
 *
 * The groups became a scrolling strip of tabs rather than a select for the
 * same reason `components/Dropdown.tsx` exists: a list that opens over the
 * control hides the question being answered. Tabs put all eight kinds of
 * wrongdoing in view at once and cost one tap instead of two.
 *
 * FOUR CARDS, THEN AN EXPANDER. `service` holds ten kinds; ten cards is four
 * phone screens before the reporter has answered anything, and the form has
 * five more steps after this one. Four is enough to show the shape of the
 * group and to make the count in the button honest.
 *
 * Selection survives a tab change and every picked kind stays listed under the
 * cards, because the reporter who ticks something in সেবা and then goes looking
 * through ক্ষমতা must not have to remember what they already chose.
 */
export default function KindPicker({
  lang, cats, setCats,
}: {
  lang: Lang
  cats: string[]
  setCats: (fn: (prev: string[]) => string[]) => void
}) {
  const s = strings(lang)
  const [group, setGroup] = useState<CategoryGroup>('service')
  const [full, setFull] = useState(false)
  const strip = useRef<HTMLDivElement>(null)
  const [edge, setEdge] = useState({ start: false, end: false })

  /** Which edges still have tabs behind them. Drives the fade, which is the
   *  only thing telling a phone reader that the strip moves at all. */
  const measure = useCallback(() => {
    const el = strip.current
    if (!el) return
    setEdge({
      start: el.scrollLeft > 4,
      end: el.scrollLeft + el.clientWidth < el.scrollWidth - 4,
    })
  }, [])

  useEffect(() => {
    const el = strip.current
    if (!el) return
    measure()
    // Bring the chosen tab fully into view. Tapping a half-clipped tab at the
    // right edge otherwise selects it and leaves it half-clipped, which reads
    // as a tab that did not respond. scrollTo on the strip rather than
    // scrollIntoView, which would also move the page under the reader.
    const active = el.querySelector<HTMLElement>('[aria-selected="true"]')
    if (active) {
      const left = active.offsetLeft - (el.clientWidth - active.offsetWidth) / 2
      el.scrollTo({ left: Math.max(0, left), behavior: 'smooth' })
    }
  }, [group, measure])

  const lossLabel: Record<LossClass, string> = {
    citizen_money: s.cat.lossMoney,
    citizen_time: s.cat.lossTime,
    public_money: s.cat.lossPublic,
    people: s.cat.lossPeople,
  }
  const num = (n: number): string => (lang === 'bn' ? toBn(n) : String(n))

  const all = categoriesIn(group)
  const shown = full ? all : all.slice(0, 4)

  return (
    <div>
      {/* The strip scrolls sideways inside itself; the page never does.
          This only works because globals.css resets fieldset's UA
          `min-inline-size: min-content`. Without that line the fieldset around
          this refuses to shrink, the strip is never narrower than its content,
          it never becomes a scroll container, and the tabs are simply clipped
          by the page with nothing to swipe. */}
      <div
        ref={strip} onScroll={measure}
        role="tablist" aria-label={s.form.qKindGroup}
        className="scrollbar-none -mx-4 flex snap-x gap-0 overflow-x-auto border-b border-line px-4 sm:mx-0 sm:flex-wrap sm:px-0"
        style={edge.start || edge.end ? {
          // Both spellings: this audience is on phones old enough to predate
          // unprefixed mask-image.
          WebkitMaskImage: fade(edge),
          maskImage: fade(edge),
        } : undefined}
      >
        {GROUPS.map(g => {
          const on = g.id === group
          const picked = categoriesIn(g.id).filter(c => cats.includes(c.id)).length
          return (
            <button
              key={g.id} type="button" role="tab" aria-selected={on}
              onClick={() => { setGroup(g.id); setFull(false) }}
              className={`shrink-0 snap-start border-b-2 px-3.5 py-2.5 text-sm whitespace-nowrap transition ${
                on ? 'border-brand text-ink' : 'border-transparent text-ink-mute hover:text-ink'
              }`}
            >
              {pick(g, lang)}
              {/* A count on an inactive tab is the only way to see, from here,
                  that a pick is waiting in a group you are not looking at. */}
              {picked > 0 && <span className="ml-1.5 text-brand">{num(picked)}</span>}
            </button>
          )
        })}
      </div>

      {/* One column on a phone, two from sm up. Stacking full-width cards on a
          wide screen would make this step taller than the chip row it replaced,
          which is a regression paid for by desktop reporters. */}
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {shown.map(c => {
          const on = cats.includes(c.id)
          return (
            <label
              key={c.id}
              className={`rounded-surface block cursor-pointer border px-4 py-3.5 transition ${
                on ? 'border-brand bg-brand-tint' : 'border-line hover:border-brand'
              }`}
            >
              <input
                type="checkbox" value={c.id} checked={on}
                onChange={e => setCats(p => (e.target.checked ? [...p, c.id] : p.filter(x => x !== c.id)))}
                className="sr-only"
              />
              {/* No `name`: the form submits `cats` through hidden inputs, so a
                  name here would send every pick twice and would drop any card
                  not currently mounted. */}
              <span className={`block text-[15px] font-semibold ${on ? 'text-brand' : 'text-ink'}`}>
                {pick(c, lang)}
              </span>
              <span className="mt-1 block text-sm text-ink-soft">{pick(c.hint, lang)}</span>
              <span className="mt-2.5 flex flex-wrap gap-1.5">
                {c.losses.map(l => (
                  <span key={l} className="rounded-surface border border-line px-2 py-0.5 text-xs text-ink-mute">
                    {lossLabel[l]}
                  </span>
                ))}
              </span>
            </label>
          )
        })}
      </div>

      {all.length > 4 && (
        <button
          type="button" onClick={() => setFull(v => !v)}
          className="rounded-surface mt-2 w-full border border-line px-4 py-3 text-xs tracking-[0.12em] text-ink-mute uppercase transition hover:border-brand hover:text-ink"
        >
          {full ? s.form.showFewer : s.form.showAllKinds(num(all.length))}
        </button>
      )}

      {cats.length > 0 && (
        <div className="rounded-surface mt-5 border border-line bg-paper-dim px-4 py-3">
          <p className="mb-2 text-xs tracking-wide text-ink-mute uppercase">{s.form.selected}</p>
          <ul className="flex flex-wrap gap-2">
            {cats.map(id => (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => setCats(p => p.filter(x => x !== id))}
                  className="rounded-surface flex items-center gap-1.5 bg-brand px-3 py-1.5 text-sm text-white"
                >
                  {pick(categoryById(id), lang) || id}
                  <span aria-hidden className="text-white/70">&times;</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

/** A soft edge wherever there are more tabs in that direction. */
function fade({ start, end }: { start: boolean; end: boolean }): string {
  return `linear-gradient(to right, ${start ? 'transparent' : '#000'} 0, #000 1.5rem, #000 calc(100% - 1.5rem), ${end ? 'transparent' : '#000'} 100%)`
}
