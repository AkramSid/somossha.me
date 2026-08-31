import Link from 'next/link'
import type { GridRow } from '@/lib/db'
import { path, pick, strings, type Lang } from '@/lib/i18n'
import { fmt } from '@/lib/format'
import {
  MIN_FOR_RATE, SERVICE_COSTS, SERVICE_RESULTS,
  rateIsShowable, serviceRates,
  type Rate, type ServiceTotals,
} from '@/lib/model/service'
import { SegmentBar } from '@/components/Charts'

/**
 * "Did people actually get served, and what did it cost them."
 *
 * ---------------------------------------------------------------------------
 * THE DENOMINATOR IS THE WHOLE ARGUMENT
 * ---------------------------------------------------------------------------
 * Every share on this panel divides by `attempts`, which is complaints plus
 * volunteered service records, and that pool is SELF-SELECTED. It is not a
 * measurement of Bangladesh and this component is built so it cannot be read as
 * one:
 *
 *   1. The N is rendered beside every percentage, never underneath a heading
 *      where it can be cropped out of a screenshot.
 *   2. `denominatorNote` is printed in full, not tucked into a tooltip, and it
 *      names TIB's household figures so a reader can see what a real population
 *      rate looks like next to ours.
 *   3. Below MIN_FOR_RATE observations no percentage is drawn at all. A share
 *      computed over three reports is noise wearing a number's clothes.
 *
 * Removing any of the three turns an honest register statistic into a claim the
 * project cannot defend, which is the same failure the three-ledger rule in
 * lib/model/ledger.ts exists to prevent.
 */
export default function ServiceOutcomes({
  totals, grid, lang,
}: { totals: ServiceTotals; grid: GridRow[]; lang: Lang }) {
  const s = strings(lang)
  const f = fmt(lang)
  const r = serviceRates(totals)
  // Occupied cells only come back from the view, so build a lookup and let
  // every unoccupied combination read as a genuine zero.
  const cells = new Map(grid.map(g => [`${g.result}:${g.cost}`, g.n]))
  const cellAt = (result: string, cost: string) => cells.get(`${result}:${cost}`) ?? 0
  const busiest = Math.max(1, ...grid.map(g => g.n))

  if (totals.attempts === 0) {
    return (
      <section className="mt-24">
        <h2>{s.svc.title}</h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-ink-mute">{s.svc.lead}</p>
        <div className="rounded-surface mt-8 flex flex-col items-center gap-3 border border-dashed border-line px-6 py-12 text-center">
          <p className="mb-0 text-sm text-ink-mute">{s.svc.empty}</p>
          <Link
            href={path(lang, '/served')}
            className="rounded-surface bg-brand px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-deep"
          >
            {s.svc.addYours}
          </Link>
        </div>
      </section>
    )
  }

  const headline = [
    { key: 'clean',       rate: r.clean,       label: s.svc.clean,       note: s.svc.cleanNote,       good: true },
    { key: 'notReceived', rate: r.notReceived, label: s.svc.notReceived, note: s.svc.notReceivedNote, good: false },
    { key: 'hadToGive',   rate: r.hadToGive,   label: s.svc.hadToGive,   note: s.svc.hadToGiveNote,   good: false },
  ] as const

  return (
    <section className="mt-24">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <h2 className="mb-0">{s.svc.title}</h2>
          <p className="mt-2 mb-0 max-w-2xl text-sm leading-relaxed text-ink-mute">{s.svc.lead}</p>
        </div>
        <p className="tnum mb-0 shrink-0 text-sm font-medium text-ink-soft">
          {s.svc.among(f.num(totals.attempts))}
        </p>
      </div>

      {/* Every attempt lands in exactly one of these three, so unlike the
          Stat cards below (which overlap: someone can be counted in both
          hadToGive and notReceived) these sum to the denominator and can
          honestly be drawn as one bar. servedWithCost is derived rather than
          queried, because attempts minus clean minus notReceived IS the
          definition and a separate column could drift from it.

          Clean takes no colour. Receiving the service you are entitled to is
          the baseline, not an achievement worth a badge, and only the
          shortfall is marked. See ARCHITECTURE.md. */}
      <div className="mt-8">
        <SegmentBar
          lang={lang}
          denominator={totals.attempts}
          denominatorLabel={s.svc.attempts}
          minForRate={MIN_FOR_RATE}
          caption={s.svc.splitCaption}
          segments={[
            { id: 'clean', label: s.svc.clean, note: s.svc.cleanNote, value: totals.clean, neutral: true },
            {
              id: 'servedWithCost',
              label: s.svc.servedWithCost,
              note: s.svc.servedWithCostNote,
              value: Math.max(0, totals.attempts - totals.clean - totals.notReceived),
            },
            { id: 'notReceived', label: s.svc.notReceived, note: s.svc.notReceivedNote, value: totals.notReceived },
          ]}
        />
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        {headline.map(h => (
          <Stat key={h.key} rate={h.rate} label={h.label} note={h.note} good={h.good} lang={lang} />
        ))}
      </div>

      {/* The question ghush.site raises and cannot settle. Shown only once
          enough people have actually refused for the share to mean anything. */}
      {rateIsShowable(r.refusingWorks) && (
        <div className="rounded-surface mt-4 border border-brand/30 bg-brand-tint p-5 sm:p-6">
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <p className="tnum mb-0 text-3xl font-extrabold text-brand">
              {f.num(Math.round(r.refusingWorks.pct ?? 0))}%
            </p>
            <p className="mb-0 font-semibold text-ink">{s.svc.refusingWorks}</p>
          </div>
          <p className="mt-1.5 mb-0 text-sm text-ink-soft">
            {s.svc.refusingWorksNote} {f.num(r.refusingWorks.n)} / {f.num(r.refusingWorks.of)}
          </p>
        </div>
      )}

      {/* The grid. Two axes that used to be one conflated field. */}
      <h3 className="mt-10 text-base">{s.svc.gridTitle}</h3>
      <p className="mt-1.5 mb-4 max-w-3xl text-sm leading-relaxed text-ink-mute">{s.svc.gridNote}</p>
      <div className="rounded-surface overflow-x-auto border border-line">
        <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-line bg-paper-dim">
              <th scope="col" className="px-4 py-3 text-xs font-semibold tracking-wide text-ink-mute uppercase" />
              {SERVICE_COSTS.map(c => (
                <th key={c.id} scope="col" className="px-3 py-3 text-center text-xs font-semibold text-ink-mute">
                  {pick(c, lang)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {SERVICE_RESULTS.map(res => (
              <tr key={res.id} className="border-b border-line/70 last:border-0">
                <th scope="row" className="px-4 py-3 text-sm font-medium whitespace-nowrap text-ink-soft">
                  {pick(res, lang)}
                </th>
                {SERVICE_COSTS.map(c => {
                  const n = cellAt(res.id, c.id)
                  const isClean = res.id === 'received' && c.id === 'nothing'
                  // Weight rather than colour carries the density, because the
                  // palette rule forbids a good-is-green scale here (green, red
                  // and blue are the three party palettes). The clean corner is
                  // the only cell that gets its own treatment, because it is the
                  // only one the copy makes a claim about.
                  const heat = n === 0 ? 0 : Math.max(0.12, n / busiest)
                  return (
                    <td
                      key={c.id}
                      className={`px-3 py-3 text-center tnum ${
                        isClean
                          ? 'bg-brand-tint font-bold text-brand'
                          : n > 0 ? 'font-medium text-ink' : 'text-ink-mute/40'
                      }`}
                      style={!isClean && n > 0 ? { backgroundColor: `rgb(17 17 17 / ${heat * 0.07})` } : undefined}
                    >
                      {n > 0 ? f.num(n) : <span aria-hidden="true">0</span>}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Marginals, which are exact. Rendered as counts, never as a pie: the
          cost axis and the result axis are independent and a pie of one of them
          invites the reader to treat the other as its complement. */}
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Marginal
          title={s.form.svcResult}
          rows={SERVICE_RESULTS.map(x => ({
            label: pick(x, lang),
            n: x.id === 'received' ? totals.received
              : x.id === 'pending' ? totals.pending
              : x.id === 'denied' ? totals.denied
              : totals.abandoned,
            bad: !x.got,
          }))}
          total={totals.attempts}
          lang={lang}
        />
        <Marginal
          title={s.form.svcCost}
          rows={SERVICE_COSTS.map(x => ({
            label: pick(x, lang),
            n: x.id === 'nothing' ? totals.costNothing
              : x.id === 'runaround' ? totals.costRunaround
              : x.id === 'refused' ? totals.costRefused
              : x.id === 'money' ? totals.costMoney
              : totals.costOther,
            bad: !x.clean,
          }))}
          total={totals.attempts}
          lang={lang}
        />
      </div>

      {/* Not decoration. See the header comment. */}
      <div className="rounded-surface mt-6 border border-line bg-paper-dim p-5">
        <p className="mb-2 text-sm leading-relaxed text-ink-soft">{s.svc.denominatorNote}</p>
        <p className="mb-0 text-xs text-ink-mute">
          {s.svc.fromWhere(f.num(totals.fromReports), f.num(totals.fromLogs))}
        </p>
      </div>

      <div className="mt-5">
        <Link
          href={path(lang, '/served')}
          className="rounded-surface inline-flex items-center gap-2 border border-line px-4 py-2.5 text-sm font-medium text-ink-soft transition hover:border-brand hover:text-brand"
        >
          {s.svc.addYours}
        </Link>
      </div>
    </section>
  )
}

function Stat({
  rate, label, note, good, lang,
}: { rate: Rate; label: string; note: string; good: boolean; lang: Lang }) {
  const s = strings(lang)
  const f = fmt(lang)
  const show = rateIsShowable(rate)
  return (
    <div className={`rounded-surface border p-5 ${good ? 'border-line bg-paper' : 'border-brand/25 bg-brand-tint/50'}`}>
      <p className="mb-0 text-xs tracking-wide text-ink-mute uppercase">{label}</p>
      {show ? (
        <>
          <p className={`tnum mt-2 mb-0 text-3xl leading-none font-extrabold ${good ? 'text-ink' : 'text-brand'}`}>
            {f.num(Math.round(rate.pct ?? 0))}%
          </p>
          <p className="tnum mt-1.5 mb-0 text-xs text-ink-mute">
            {f.num(rate.n)} / {f.num(rate.of)}
          </p>
        </>
      ) : (
        <>
          {/* Below the threshold the count is still true, so it is shown; only
              the share is withheld. */}
          <p className={`tnum mt-2 mb-0 text-3xl leading-none font-extrabold ${good ? 'text-ink' : 'text-brand'}`}>
            {f.num(rate.n)}
          </p>
          <p className="mt-1.5 mb-0 text-xs text-ink-mute">{s.svc.tooFew}</p>
        </>
      )}
      <p className="mt-3 mb-0 text-xs leading-relaxed text-ink-mute">{note}</p>
    </div>
  )
}

function Marginal({
  title, rows, total, lang,
}: { title: string; rows: { label: string; n: number; bad: boolean }[]; total: number; lang: Lang }) {
  const f = fmt(lang)
  const max = Math.max(1, ...rows.map(r => r.n))
  return (
    <div className="rounded-surface border border-line bg-paper p-5">
      <h4 className="mb-4 text-[11px] leading-none font-semibold tracking-[0.08em] text-ink-mute uppercase">
        {title}
      </h4>
      <ul className="space-y-3">
        {rows.map(r => (
          <li key={r.label}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 text-ink-soft">{r.label}</span>
              <span className="tnum shrink-0 font-semibold text-ink">{f.num(r.n)}</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden bg-line/70">
              {/* Scaled to the largest bar, not to the total, so a small
                  category is still visible. The number beside it is the truth. */}
              <div
                className={`h-full ${r.bad ?'bg-brand' :'bg-ink-mute'}`}
                style={{ width: `${total > 0 ? Math.max(2, (r.n / max) * 100) : 0}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
