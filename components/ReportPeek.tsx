'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { fetchReport, type FeedRow, type FullReport } from '@/lib/db'
import { fmt } from '@/lib/format'
import { path, pick, strings, type Lang } from '@/lib/i18n'
import { categoryById } from '@/lib/registry/categories'
import { districtById } from '@/lib/registry/geography'
import { officeById } from '@/lib/registry/offices'

/**
 * A report read in place, over the front page.
 *
 * The feed is the hook and the report is the payoff, so sending the reader to
 * another route to find out what happened loses most of them at the click. The
 * summary is already in hand from the feed row and draws immediately; only the
 * narrative is fetched, and a failed fetch still leaves a usable card rather
 * than an empty box.
 *
 * The surface is glass on purpose: the ledger stays visible and blurred behind
 * it, so the reader can see they have not left the page they were on.
 */
export default function ReportPeek({
  row, lang, onClose,
}: { row: FeedRow; lang: Lang; onClose: () => void }) {
  const s = strings(lang)
  const f = fmt(lang)
  const [full, setFull] = useState<FullReport | null>(null)
  const [state, setState] = useState<'loading' | 'done' | 'gone'>('loading')

  const office = officeById(row.officeId)
  const district = districtById(row.districtId)

  useEffect(() => {
    // Mounted per report (LiveFeed keys on the id), so the initial state is
    // already the loading state and there is nothing to reset here.
    let live = true
    fetchReport(row.id)
      .then(r => { if (!live) return; setFull(r); setState(r ? 'done' : 'gone') })
      .catch(() => { if (live) setState('gone') })
    return () => { live = false }
  }, [row.id])

  // Escape closes, and the page behind must not scroll under the overlay.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [onClose])

  const figures = [
    row.takaLost > 0     && { k: s.rv.citizenLoss,     v: `${f.cur}${f.taka(row.takaLost)}` },
    row.daysCounted > 0  && { k: s.rv.timeLost,        v: `${f.days(row.daysCounted)} ${s.common.days}` },
    row.publicAmount > 0 && { k: s.rv.publicEstimate,  v: `${f.cur}${f.taka(row.publicAmount)}` },
    row.peopleAffected > 0 && { k: s.rv.peopleAffected, v: `${f.people(row.peopleAffected)} ${s.common.people}` },
  ].filter(Boolean) as { k: string; v: string }[]

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={row.subject}
    >
      {/* Scrim. The blur is what makes the page behind read as "still there". */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-ink/25 backdrop-blur-md backdrop-saturate-150"
        style={{ animation: 'peek-fade 220ms ease-out' }}
        aria-hidden="true"
      />

      <div
        className="relative flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-white/70 bg-paper/75 shadow-[0_24px_70px_-12px_rgba(17,17,17,0.35)] backdrop-blur-2xl backdrop-saturate-200 sm:rounded-3xl"
        style={{ animation: 'peek-rise 320ms cubic-bezier(0.16, 1, 0.3, 1)' }}
      >
        {/* Specular sheen along the top edge, the thing that separates glass
            from a plain translucent box. Purely decorative, never hit-tested. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-white/80 via-white/25 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-16 h-56 w-56 rounded-full bg-brand/15 blur-3xl"
        />

        {/* Grab handle: this opens as a sheet from the bottom on a phone. */}
        <div aria-hidden="true" className="relative mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-ink/15 sm:hidden" />

        <div className="relative flex items-start gap-3 px-5 pt-4 pb-3 sm:px-7 sm:pt-6">
          <div className="min-w-0 flex-1">
            <p className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-mute">
              <span>{[pick(office, lang), pick(district, lang)].filter(Boolean).join(' · ')}</span>
              {row.hasEvidence && (
                <span className="rounded-full border border-brand/30 bg-brand-tint/70 px-2 py-0.5 text-brand">
                  {s.rv.evidence}
                </span>
              )}
            </p>
            <h3 className="mb-0 text-lg leading-snug font-semibold text-ink sm:text-xl">{row.subject}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={s.home.peekClose}
            className="shrink-0 rounded-full border border-white/70 bg-paper/60 p-2 text-ink-soft shadow-sm transition hover:bg-paper hover:text-brand"
          >
            <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" className="h-4 w-4">
              <path d="M5 5l10 10M15 5L5 15" />
            </svg>
          </button>
        </div>

        <div className="relative min-h-0 flex-1 overflow-y-auto px-5 pb-5 sm:px-7 sm:pb-6">
          {row.categories.length > 0 && (
            <ul className="mb-4 flex flex-wrap gap-1.5">
              {row.categories.map(c => (
                <li key={c} className="rounded-full border border-line/80 bg-paper/60 px-2.5 py-1 text-xs text-ink-soft">
                  {pick(categoryById(c), lang) || c}
                </li>
              ))}
            </ul>
          )}

          {figures.length > 0 && (
            <dl className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {figures.map(x => (
                <div key={x.k} className="rounded-xl border border-white/60 bg-paper/50 px-3 py-2.5">
                  <dt className="text-[11px] text-ink-mute">{x.k}</dt>
                  <dd className="tnum mb-0 text-base font-semibold text-brand">{x.v}</dd>
                </div>
              ))}
            </dl>
          )}

          <h4 className="mb-2 text-xs font-semibold tracking-wide text-ink-mute uppercase">{s.rv.whatHappened}</h4>
          {state === 'loading' && <p className="text-sm text-ink-mute">{s.home.peekLoading}</p>}
          {state === 'gone' && <p className="text-sm text-ink-mute">{s.home.peekGone}</p>}
          {state === 'done' && full && (
            <p className="text-sm leading-relaxed whitespace-pre-line text-ink-soft">{full.narrative}</p>
          )}

          <p className="mt-4 mb-0 text-xs text-ink-mute">
            {s.rv.supportLine(f.num(row.confirms), f.num(row.disputes))}
          </p>
        </div>

        <div className="relative border-t border-white/60 bg-paper/40 px-5 py-3 sm:px-7">
          <Link
            href={path(lang, `/r/${row.id}`)}
            className="flex items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-medium text-white transition hover:bg-brand-deep"
          >
            {s.home.peekFull}
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
              <path d="M7.22 4.22a.75.75 0 011.06 0l5 5a.75.75 0 010 1.06l-5 5a.75.75 0 11-1.06-1.06L11.69 10 7.22 5.28a.75.75 0 010-1.06z" />
            </svg>
          </Link>
        </div>
      </div>

      <style>{`
        @keyframes peek-fade { from { opacity: 0 } to { opacity: 1 } }
        @keyframes peek-rise {
          from { opacity: 0; transform: translateY(24px) scale(0.97) }
          to   { opacity: 1; transform: translateY(0) scale(1) }
        }
        @media (prefers-reduced-motion: reduce) {
          [style*="peek-rise"], [style*="peek-fade"] { animation: none !important }
        }
      `}</style>
    </div>
  )
}
