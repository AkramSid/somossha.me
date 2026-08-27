import Link from 'next/link'
import { notFound } from 'next/navigation'
import { fetchReport } from '@/lib/db'
import { fmt, daysSince } from '@/lib/format'
import { isLang, path, pick, strings, type Lang } from '@/lib/i18n'
import { AMOUNT_BASIS, EVIDENCE_KINDS, STATES } from '@/lib/model/report'
import { categoryById, gravityOf } from '@/lib/registry/categories'
import { districtById, divisionById } from '@/lib/registry/geography'
import { ancestry, escalationPath, officeById } from '@/lib/registry/offices'
import { evidenceFor, flagsFor } from './actions'
import FlagReport from '@/components/FlagReport'
import { AddEvidence, Corroborate } from '@/components/ReportActions'
import { basisConfidence, evidenceScore } from '@/lib/model/report'
import { explain, rank } from '@/lib/model/severity'

export const revalidate = 60

export default async function ReportView({ params }: { params: Promise<{ lang: string; id: string }> }) {
  const { lang: rawLang, id } = await params
  if (!isLang(rawLang)) notFound()
  const lang: Lang = rawLang
  const s = strings(lang)
  const f = fmt(lang)
  const p = (href: string) => path(lang, href)
  const [r, evidence, flags] = await Promise.all([fetchReport(id), evidenceFor(id), flagsFor(id)])
  // RLS hides unreviewed rows from the anonymous key, so an unpublished report is
  // indistinguishable from a nonexistent one. That is deliberate: it stops the
  // review queue being enumerated by guessing ids.
  if (!r) notFound()

  const office = officeById(r.officeId)
  const district = districtById(r.districtId)
  const state = Object.values(STATES).find(s => s.id === r.state)

  const scorable = {
    gravity: gravityOf(r.categories),
    takaLost: r.takaLost, daysCounted: r.daysCounted,
    publicAmount: r.publicAmount, basisConfidence: basisConfidence(r.publicBasis ?? undefined),
    peopleAffected: r.peopleAffected, evidenceScore: evidenceScore(r.evidenceKinds),
    confirms: r.confirms, disputes: r.disputes, ageDays: daysSince(r.occurredOn),
  }
  const parts = explain(scorable)
  const totalScore = rank(scorable)

  return (
    <main className="mx-auto max-w-3xl px-5 py-12">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="shrink-0 rounded-full border border-brand px-3 py-1 text-brand">{pick(state, lang)}</span>
        <span className="font-mono text-ink-mute">{r.id}</span>
        <span className="text-ink-mute">{f.date(r.occurredOn)}{r.ongoing && `, ${s.rv.ongoing}`}</span>
      </div>

      <h1 className="mt-4 text-3xl">{r.subject}</h1>

      <p className="mt-3 text-ink-soft">
        {pick(office, lang)}
        {r.officeDetail && <> · {r.officeDetail}</>}
        {r.role && <> · {r.role}</>}
        {', '}
        {r.upazila && <>{r.upazila}, </>}
        {pick(district, lang)}, {pick(divisionById(r.divisionId), lang)}
      </p>

      <ul className="mt-4 flex flex-wrap gap-2">
        {r.categories.map(c => (
          <li key={c} className="rounded-full border border-line px-3 py-1 text-sm text-ink-soft">
            {pick(categoryById(c), lang) || c}
          </li>
        ))}
      </ul>

      {/* The ledgers, kept apart on the report page exactly as on the homepage. */}
      <section className="mt-8 grid gap-3 sm:grid-cols-2">
        {r.takaLost > 0 && (
          <Figure label={s.rv.citizenLoss} value={`${f.cur}${f.taka(r.takaLost)}`}
                  note={r.officialFee ? s.rv.paidAgainst(`${f.cur}${f.taka(r.amountPaid ?? 0)}`, `${f.cur}${f.taka(r.officialFee)}`) : undefined} />
        )}
        {r.daysCounted > 0 && (
          <Figure label={s.rv.timeLost} value={`${f.days(r.daysCounted)} ${s.common.days}`}
                  note={r.trips ? s.rv.tripsMade(f.num(r.trips)) : undefined} />
        )}
        {r.publicAmount > 0 && (
          <Figure label={s.rv.publicEstimate} value={`${f.cur}${f.taka(r.publicAmount)}`}
                  note={pick(AMOUNT_BASIS.find(b => b.id === r.publicBasis), lang)} estimate estimateLabel={s.home.estimate} />
        )}
        {r.peopleAffected > 0 && (
          <Figure label={s.rv.peopleAffected} value={f.people(r.peopleAffected)} />
        )}
      </section>

      {r.projectRef && (
        <p className="mt-4 rounded-md border border-line bg-paper-dim px-4 py-3 text-sm">
          <span className="text-ink-mute">{s.rv.projectRef} </span>
          <span className="font-mono">{r.projectRef}</span>
        </p>
      )}

      <section className="mt-10">
        <h2 className="text-xl">{s.rv.whatHappened}</h2>
        <div className="mt-3 whitespace-pre-wrap leading-relaxed text-ink-soft">{r.narrative}</div>
      </section>

      {evidence.length > 0 && (
        <section className="mt-10">
          <h2 className="text-xl">{s.rv.evidence}</h2>
          <p className="mt-1 mb-4 text-sm text-ink-mute">{s.rv.evidenceNote}</p>
          <ul className="grid gap-4 sm:grid-cols-2">
            {evidence.map(e => (
              <li key={e.id} className="overflow-hidden rounded-lg border border-line">
                {e.kind === 'image' && e.url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={e.url} alt={e.caption ?? s.rv.evidence} loading="lazy"
                       className="block w-full bg-paper-dim object-contain" />
                ) : (
                  <a href={e.url ?? '#'} target="_blank" rel="noopener noreferrer"
                     className="flex h-32 items-center justify-center bg-paper-dim text-sm text-brand">
                    {s.rv.viewPdf}
                  </a>
                )}
                <div className="px-3 py-2">
                  {e.caption && <p className="mb-1 text-sm text-ink-soft">{e.caption}</p>}
                  <p className="mb-0 font-mono text-[10px] break-all text-ink-mute">sha256 {e.sha256.slice(0, 32)}…</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-10 grid gap-8 sm:grid-cols-2">
        <div>
          <h2 className="text-lg">{s.rv.evidenceKinds}</h2>
          <ul className="mt-3 space-y-1 text-sm text-ink-soft">
            {r.evidenceKinds.map(k => (
              <li key={k}>{pick(EVIDENCE_KINDS.find(e => e.id === k), lang) || k}</li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="text-lg">{s.rv.support}</h2>
          <p className="mt-3 mb-0 text-sm text-ink-soft">{s.rv.supportLine(f.num(r.confirms), f.num(r.disputes))}</p>
          {r.resolved && <p className="mt-1 mb-0 text-sm text-brand">{s.rv.resolved}</p>}
        </div>
      </section>

      {/* If the ranking cannot be explained on the page it should not be used. */}
      <section className="mt-10 rounded-lg border border-line bg-paper-dim p-5">
        <h2 className="text-lg">{s.rv.rankTitle}</h2>
        <ul className="mt-3 space-y-1.5 text-sm">
          {parts.map(part => (
            <li key={part.label} className="flex justify-between gap-4">
              <span className="text-ink-soft">{part.label}</span>
              <span className="tnum text-ink">{f.num(part.value.toFixed(2))}</span>
            </li>
          ))}
          <li className="flex justify-between gap-4 border-t border-line pt-1.5 font-semibold">
            <span>{s.rv.rankTotal}</span>
            <span className="tnum text-brand">{f.num(totalScore.toFixed(2))}</span>
          </li>
        </ul>
        <p className="mt-3 mb-0 text-xs leading-relaxed text-ink-mute">
          {s.rv.rankNote} <span className="font-mono">lib/model/severity.ts</span>
        </p>
      </section>

      {r.reviewNote && (
        <section className="mt-8 rounded-lg border border-brand/30 bg-brand-tint p-5">
          <h2 className="text-lg">{s.rv.reviewNote}</h2>
          <p className="mt-2 mb-0 text-sm leading-relaxed text-ink-soft">{r.reviewNote}</p>
        </section>
      )}

      {/* The ladder. A report that names a remedy is worth more than one that
          only records a grievance. */}
      {escalationPath(r.officeId).length > 0 && (
        <section className="no-print mt-10 rounded-lg border border-brand/30 bg-brand-tint p-5">
          <h2 className="text-lg">{s.rv.escalateTitle}</h2>
          
          <ol className="flex flex-wrap items-center gap-x-2 gap-y-2 text-sm">
            <li className="max-w-full truncate rounded-full border border-line bg-paper px-3 py-1 text-ink-mute">
              {pick(office, lang)}
            </li>
            {escalationPath(r.officeId).map((o, i) => (
              <li key={o.id} className="flex items-center gap-2">
                <span className="shrink-0 text-brand">›</span>
                <span className={`max-w-full truncate rounded-full border px-3 py-1 ${i === 0 ? 'border-brand bg-brand text-white' : 'border-line bg-paper text-ink-soft'}`}>
                  {pick(o, lang)}
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-4 mb-0 text-sm text-ink-soft">
            {s.rv.escalateNote}{' '}
            <Link href={p(`/petition/new?report=${r.id}`)} className="font-medium text-brand underline">{s.rv.startPetition}</Link>
          </p>
        </section>
      )}

      <section className="no-print mt-10 grid gap-4 lg:grid-cols-2">
        <Corroborate reportId={r.id} />
        <AddEvidence reportId={r.id} />
      </section>

      <FlagReport reportId={r.id} counts={flags} />

      <div className="no-print mt-10 flex flex-wrap gap-3">
        <Link href={p(`/r/${r.id}/print`)}
              className="rounded-md bg-brand px-5 py-3 font-medium text-white transition hover:bg-brand-deep">
          {s.rv.makePdf}
        </Link>
        <Link href={p('/explore')} className="rounded-md border border-line px-5 py-3 font-medium text-ink-soft transition hover:border-brand hover:text-brand">
          {s.explore.title}
        </Link>
      </div>

      <p className="mt-8 text-xs leading-relaxed text-ink-mute">{s.rv.disclaimer}</p>

      <p className="mt-2 text-xs text-ink-mute">
        {s.rv.officePosition} {ancestry(r.officeId).map(o => pick(o, lang)).reverse().join(' > ')}
      </p>
    </main>
  )
}

function Figure({ label, value, note, estimate = false, estimateLabel = '' }: {
  label: string; value: string; note?: string; estimate?: boolean; estimateLabel?: string
}) {
  return (
    <div className="rounded-lg border border-line p-5">
      <div className="flex items-center gap-2">
        <p className="mb-0 text-xs tracking-wide text-ink-mute uppercase">{label}</p>
        {estimate && <span className="rounded-full border border-line px-1.5 py-0.5 text-[10px] text-ink-mute">{estimateLabel}</span>}
      </div>
      <p className="tnum mt-2 mb-0 text-2xl font-extrabold text-brand">{value}</p>
      {note && <p className="mt-1 mb-0 text-xs text-ink-mute">{note}</p>}
    </div>
  )
}
