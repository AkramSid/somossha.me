'use client'

import { strings, type Lang } from '@/lib/i18n'

export type StepDef = { id: string; label: string }

/**
 * The progress rail over a multi-step form.
 *
 * IT HAS TO FIT ON A PHONE, and six Bangla labels on one line do not. So the
 * rail carries labels only from `md` up, where there is room to put one under
 * each dot without wrapping into a paragraph. Below that the dots stay, at a
 * smaller size, and the step is named in a single line of text underneath:
 * "ধাপ ৩ / ৬ · ঘটনা". Nothing is hidden on a small screen, it is re-laid out,
 * which is the difference between responsive and truncated.
 *
 * The dots are circles on purpose, in a codebase where every other surface is
 * square. A progress rail is the same object as a radio ring: it is a control
 * showing state, not a panel, and squaring it would read as a row of checkboxes.
 *
 * A step already reached is a button back to itself. A step ahead of the
 * furthest one reached is disabled rather than absent, so the reader can see
 * how much is left, which is most of the reason a rail exists at all.
 */
export default function FormSteps({
  steps, current, furthest, onGo, lang,
}: {
  steps: StepDef[]
  current: number
  /** The highest step reached so far. Anything past it is not yet navigable. */
  furthest: number
  onGo: (i: number) => void
  lang: Lang
}) {
  const s = strings(lang)
  const f = lang === 'bn'
    ? (n: number) => String(n).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[+d])
    : String

  return (
    <nav aria-label={s.form.stepOf(f(current + 1), f(steps.length))}>
      <ol className="flex items-start">
        {steps.map((st, i) => {
          const done = i < current
          const now = i === current
          const open = i <= furthest
          return (
            <li key={st.id} className={`flex min-w-0 items-start ${i === 0 ? '' : 'flex-1'}`}>
              {/* The connector belongs to the step on its right, so the first
                  step has none and the rail cannot end in a dangling stub. */}
              {i > 0 && (
                <span
                  aria-hidden
                  className={`mt-2.5 h-0.5 flex-1 md:mt-3.5 ${i <= current ? 'bg-brand' : 'bg-line'}`}
                />
              )}
              <button
                type="button"
                disabled={!open}
                onClick={() => open && onGo(i)}
                aria-current={now ? 'step' : undefined}
                className="group flex shrink-0 flex-col items-center px-1.5 disabled:cursor-default md:px-2"
              >
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-full border-2 transition md:h-7 md:w-7 ${
                    done
                      ? 'border-brand bg-brand text-white'
                      : now
                        ? 'border-brand bg-paper'
                        : 'border-line bg-paper'
                  } ${open && !now ? 'group-hover:border-brand' : ''}`}
                >
                  {done ? (
                    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={2.6}
                         strokeLinecap="round" strokeLinejoin="round" aria-hidden
                         className="h-3 w-3 md:h-3.5 md:w-3.5">
                      <path d="M4.5 10.5l3.5 3.5 7.5-7.5" />
                    </svg>
                  ) : (
                    <span className={`h-1.5 w-1.5 rounded-full md:h-2 md:w-2 ${now ? 'bg-brand' : 'bg-line'}`} />
                  )}
                </span>
                <span
                  className={`mt-2 hidden max-w-24 text-center text-xs leading-tight md:block ${
                    now ? 'font-semibold text-ink' : done ? 'text-ink-soft' : 'text-ink-mute'
                  }`}
                >
                  {st.label}
                </span>
              </button>
            </li>
          )
        })}
      </ol>

      {/* The whole label set, for every width the rail cannot carry it at. */}
      <p className="mt-3 mb-0 text-sm text-ink-mute md:hidden">
        {s.form.stepOf(f(current + 1), f(steps.length))}
        {' · '}
        <span className="font-medium text-ink">{steps[current]?.label}</span>
      </p>
    </nav>
  )
}
