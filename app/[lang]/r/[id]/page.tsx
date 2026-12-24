import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { fetchReport } from '@/lib/db'
import { fetchPetitionTotals, fetchPetitionsForReport } from '@/lib/petitions'
import { duration, fmt, daysSince, stamp } from '@/lib/format'
import { isLang, path, pick, strings, type Lang } from '@/lib/i18n'
import { AMOUNT_BASIS, EVIDENCE_KINDS, STATES } from '@/lib/model/report'
import { categoryById, gravityOf } from '@/lib/registry/categories'
import { districtById, divisionById } from '@/lib/registry/geography'
import { upazilaLabel } from '@/lib/registry/upazilas'
import { ancestry, escalationPath, officeById } from '@/lib/registry/offices'
import { evidenceFor, flagsFor } from './actions'
import CopyId from '@/components/CopyId'
import EvidenceGallery from '@/components/EvidenceGallery'
import FlagReport from '@/components/FlagReport'
import { Respond } from '@/components/ReportActions'
import { ReportData } from '@/components/StructuredData'
import { AbuseChip, CostChip, ResultChip } from '@/components/ServiceChip'
import { basisConfidence, evidenceScore } from '@/lib/model/report'
import { explain, rank } from '@/lib/model/severity'

export const revalidate = 60

/**
 * A complaint is a page, and it has to be findable as one.
 *
 * Every report shared the site's own title and description until now, so 110
 * distinct pages presented one identity to a crawler and none of them could
 * rank for the thing they are actually about. Somebody searching for their own
 * union parishad, or for an office they are about to deal with, is the single
 * most valuable reader this site can reach, and they arrive through a search
 * engine or not at all.
 *
 * THE TITLE IS THE SUBJECT, TRIMMED. A Bangla complaint subject runs long and a
 * result snippet cuts near 60 characters, so it is trimmed on a word boundary
 * with the office and district appended: those two are what a searcher actually
 * typed, and they are the difference between this page and the other 109.
 *
 * THE DESCRIPTION IS THE NARRATIVE, not a template. A generated sentence would
 * read as boilerplate to a person scanning results and, since Google rewrites
 * descriptions it judges unhelpful, would probably be discarded anyway. The
 * account in the reporter's own words is the honest summary.
 *
 * NOTHING NEW IS EXPOSED. Subject, narrative, office and district are already
 * rendered on this page in full. This adds no field that was not public, which
 * is the only version of this change that is safe to make: `/privacy` promises
 * that no personal identity is published, and the content rules already keep
 * names out of the subject and body.
 */
export async function generateMetadata(
  { params }: { params: Promise<{ lang: string; id: string }> },
): Promise<Metadata> {
  const { lang: raw, id } = await params
  const lang: Lang = isLang(raw) ? raw : 'bn'
  const s = strings(lang)
  const r = await fetchReport(id)
  // A missing or pulled report gets the site's own identity rather than an
  // invented one, and `notFound()` in the page body is what actually answers.
  if (!r) return { title: `${s.brand.name} | ${s.brand.titleLine}` }

  const office = officeById(r.officeId)
  const district = districtById(r.districtId)
  const place = [office && pick(office, lang), district && pick(district, lang)]
    .filter(Boolean).join(', ')

  const url = path(lang, `/r/${r.id}`)
  const title = `${clip(r.subject, 62)}${place ? ` · ${place}` : ''}`
  const description = clip(r.narrative, 155)

  return {
    title,
    description,
    alternates: {
      canonical: url,
      languages: { 'bn-BD': `/r/${r.id}`, en: `/en/r/${r.id}` },
    },
    // The image is restated because openGraph replaces the layout's whole: a
    // shared report used to arrive with no picture at all.
    openGraph: { type: 'article', title, description, url, images: [{ url: lang === 'bn' ? '/og.png' : '/og-en.png', width: 1200, height: 630 }] },
    twitter: { card: 'summary_large_image', title, description, images: [lang === 'bn' ? '/og.png' : '/og-en.png'] },
  }
}

/** Trim on a word boundary, so a Bangla conjunct is never cut in half. */
function clip(text: string, max: number): string {
  const t = String(text ?? '').replace(/\s+/g, ' ').trim()
  if (t.length <= max) return t
  const cut = t.slice(0, max)
  const space = cut.lastIndexOf(' ')
  return (space > max * 0.6 ? cut.slice(0, space) : cut).trimEnd() + '…'
}

/**
 * One report, laid out as a document rather than a stack of boxes.
 *
 * The structure follows how the page is actually read: WHAT happened, then the
 * facts a reader checks first (which office, where exactly, when, how much),
 * then the account, then the proof, then what can be done about it. Everything
 * that is machinery rather than content, the ranking breakdown and the
 * corroboration widgets, sits below that line.
 *
 * On a wide screen the actions move into a sticky rail so the PDF and the
 * petition are reachable from anywhere in a long report. On a phone they fall
 * back to the end of the flow, which is where someone who has finished reading
 * will look for them.
 */
export default async function ReportView({ params, searchParams }: {
  params: Promise<{ lang: string; id: string }>
  searchParams: Promise<{ replied?: string }>
}) {
  const { lang: rawLang, id } = await params
  // Set by the redirect at the end of the reply action. Presentation only: the
  // reply itself is rendered from the report's own columns either way, so a
  // shared or bookmarked link with this parameter shows a stale banner and
  // nothing more.
  const justReplied = (await searchParams).replied === '1'
  if (!isLang(rawLang)) notFound()
  const lang: Lang = rawLang
  const s = strings(lang)
  const f = fmt(lang)
  const p = (href: string) => path(lang, href)
  const [r, evidence, flags, petitions] = await Promise.all([
    fetchReport(id), evidenceFor(id), flagsFor(id), fetchPetitionsForReport(id),
  ])
  // The one still gathering signatures, if any. A submitted or closed petition
  // is history and must not be offered for signing.
  const live = petitions.find(x => x.state === 'open' || x.state === 'ready') ?? null
  const liveTotals = live ? await fetchPetitionTotals(live.id) : null
  // RLS hides unreviewed rows from the anonymous key, so an unpublished report is
  // indistinguishable from a nonexistent one. That is deliberate: it stops the
  // review queue being enumerated by guessing ids.
  if (!r) notFound()

  const office = officeById(r.officeId)
  const district = districtById(r.districtId)
  const state = Object.values(STATES).find(x => x.id === r.state)

  // The full place, most specific first. Built by joining only the parts that
  // exist, so a report with no upazila does not leave a dangling comma.
  const address = [
    r.officeDetail,
    upazilaLabel(r.upazila, lang),
    pick(district, lang),
    pick(divisionById(r.divisionId), lang),
  ].filter(Boolean).join(', ')

  const scorable = {
    gravity: gravityOf(r.categories),
    takaLost: r.takaLost, daysCounted: r.daysCounted,
    publicAmount: r.publicAmount, basisConfidence: basisConfidence(r.publicBasis ?? undefined),
    peopleAffected: r.peopleAffected, evidenceScore: evidenceScore(r.evidenceKinds),
    confirms: r.confirms, disputes: r.disputes, ageDays: daysSince(r.occurredOn),
  }
  const parts = explain(scorable)
  const totalScore = rank(scorable)

  // Charter gap. Shown only when the reporter actually read the board: an
  // absent promise means unmeasured, never met. See lib/model/service.ts.
  const over =
    r.charterDays != null && r.daysCounted > 0 ? r.daysCounted - r.charterDays : null

  const figures = [
    r.takaLost > 0 && {
      label: s.rv.citizenLoss,
      value: `${f.cur}${f.taka(r.takaLost)}`,
      note: r.officialFee
        ? s.rv.paidAgainst(`${f.cur}${f.taka(r.amountPaid ?? 0)}`, `${f.cur}${f.taka(r.officialFee)}`)
        : undefined,
    },
    // Hours, eight to a working day. A morning at a counter is not a lost day,
    // and rounding it up to one is how the দিন figure inflates. See 0017.
    r.hoursCounted > 0 && {
      label: s.rv.timeLost,
      value: duration(r.hoursCounted, lang),
      // Where the hours went, when the reporter said. These are parts of the
      // figure above, never additions to it, so they are printed as a note
      // under it rather than as figures of their own.
      note: [
        r.travelHours > 0 && s.rv.ofWhichTravel(duration(r.travelHours, lang)),
        r.waitHours > 0   && s.rv.ofWhichWaiting(duration(r.waitHours, lang)),
        (r.trips ?? 0) > 0 && s.rv.tripsMade(f.num(r.trips ?? 0)),
      ].filter(Boolean).join(' · ') || undefined,
    },
    // Its own figure, outside the hours. A day of leave is the same time
    // measured in a currency the citizen cannot earn back. See migration 0018.
    r.leaveDays > 0 && {
      label: s.rv.leaveTaken,
      value: `${f.days(r.leaveDays)} ${s.common.days}`,
      note: s.rv.leaveNote,
    },
    r.publicAmount > 0 && {
      label: s.rv.publicEstimate,
      value: `${f.cur}${f.taka(r.publicAmount)}`,
      note: pick(AMOUNT_BASIS.find(b => b.id === r.publicBasis), lang),
      estimate: true,
    },
    r.peopleAffected > 0 && {
      label: s.rv.peopleAffected,
      value: `${f.people(r.peopleAffected)} ${s.common.people}`,
    },
  ].filter(Boolean) as { label: string; value: string; note?: string; estimate?: boolean }[]

  return (
    <main className="mx-auto max-w-6xl px-5 py-12 sm:px-6">
      {/* This complaint as a dated record, for a crawler. `author` is the
          organisation and never the reporter: structured data is published
          content, and nothing published here names a person. */}
      <ReportData
        lang={lang}
        id={r.id}
        subject={r.subject}
        narrative={r.narrative}
        occurredOn={r.occurredOn}
        createdAt={r.createdAt}
        office={office ? pick(office, lang) : r.officeId}
        district={district ? pick(district, lang) : r.districtId}
      />
      {/* ---- header ------------------------------------------------------ */}
      <header className="mx-auto max-w-3xl lg:mx-0">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
          <span className="shrink-0 border border-brand bg-brand-tint px-3 py-1 text-xs font-semibold text-brand">
            {pick(state, lang)}
          </span>
          <span className="text-xs text-ink-mute">
            {f.date(r.occurredOn)}{r.ongoing && `, ${s.rv.ongoing}`}
          </span>
        </div>

        <h1 className="mt-4 text-balance">{r.subject}</h1>

        <ul className="mt-5 flex flex-wrap gap-2">
          <ResultChip id={r.serviceResult} lang={lang} />
          <CostChip id={r.serviceCost} lang={lang} />
          <AbuseChip id={r.abuse} lang={lang} />
          {r.categories.map(c => (
            <li key={c} className="border border-line bg-paper px-3 py-1 text-sm text-ink-soft">
              {pick(categoryById(c), lang) || c}
            </li>
          ))}
        </ul>
      </header>

      {/* ---- at a glance --------------------------------------------------
          The facts a reader checks before deciding whether to believe any of
          it: which office, where exactly, when, and under what reference. Put
          above the account on purpose. */}
      <section className="glass-soft relative mt-8 overflow-hidden p-5 sm:p-6">
        <div aria-hidden="true" className="glass-bloom -top-20 -left-10 h-44 w-44 bg-brand/15" />
        <h2 className="relative mb-4 text-[11px] font-semibold tracking-[0.08em] text-ink-mute uppercase">
          {s.rv.atAGlance}
        </h2>
        <dl className="relative grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-4">
          <Fact label={s.rv.office}>
            <span className="font-semibold text-ink">{pick(office, lang)}</span>
            {r.role && <span className="mt-0.5 block text-ink-mute">{r.role}</span>}
          </Fact>
          <Fact label={s.rv.location}>
            <span className="font-semibold text-ink">{address}</span>
          </Fact>
          <Fact label={s.rv.occurred}>
            <span className="tnum font-semibold text-ink">{f.date(r.occurredOn)}</span>
            {r.ongoing && <span className="mt-0.5 block text-brand">{s.rv.ongoing}</span>}
          </Fact>
          <Fact label={s.rv.filed}>
            {/* The exact moment, not just the day. A ledger entry that is going
                to be cited has to say when it was filed to the minute. */}
            <span className="tnum font-semibold text-ink">{stamp(r.createdAt, lang)}</span>
            {/* Labelled. A bare hex string under a date reads as debug output;
                the reader needs to know it is the number they quote to find
                this complaint again. */}
            <span className="mt-1 block text-[11px] text-ink-mute">
              {s.rv.reportId}: <CopyId id={r.id} lang={lang} className="align-baseline font-medium text-brand" />
            </span>
          </Fact>
        </dl>

        {/* The figures live INSIDE this panel rather than in a grid of their
            own. A report usually carries one or two, and a lone tile in a
            four-column grid reads as a layout that lost its other three. Here
            the count is free to vary and the panel still looks composed. */}
        {figures.length > 0 && (
          <div className="relative mt-6 flex flex-wrap gap-x-10 gap-y-5 border-t border-line/70 pt-5">
            {figures.map(x => (
              <div key={x.label} className="min-w-[9rem]">
                <div className="mb-1 flex items-center gap-2">
                  <p className="mb-0 text-[11px] tracking-wide text-ink-mute uppercase">{x.label}</p>
                  {x.estimate && (
                    <span className="border border-line px-1.5 py-0.5 text-[10px] text-ink-mute">
                      {s.home.estimate}
                    </span>
                  )}
                </div>
                <p className="tnum mb-0 text-3xl leading-none font-extrabold text-brand">{x.value}</p>
                {x.note && <p className="mt-1.5 mb-0 text-xs leading-relaxed text-ink-mute">{x.note}</p>}
              </div>
            ))}
          </div>
        )}

        {r.projectRef && (
          <p className="relative mt-5 mb-0 border-t border-line/70 pt-4 text-sm">
            <span className="text-ink-mute">{s.rv.projectRef} </span>
            <span className="font-mono text-ink">{r.projectRef}</span>
          </p>
        )}
      </section>

      {/* ---- charter gap --------------------------------------------------
          Promise against reality, from the board on the office wall. */}
      {over != null && over > 0 && (
        <section className="mt-5 border border-brand/30 bg-brand-tint p-5 sm:p-6">
          <h2 className="mb-3 text-[11px] font-semibold tracking-[0.08em] text-brand uppercase">
            {s.gap.title}
          </h2>
          <div className="flex flex-wrap items-end gap-x-10 gap-y-4">
            <div>
              <p className="mb-0 text-xs text-ink-mute">{s.rv.charterPromise}</p>
              <p className="tnum mb-0 text-xl font-bold text-ink-soft">
                {f.days(r.charterDays ?? 0)} {s.common.days}
              </p>
            </div>
            <div>
              <p className="mb-0 text-xs text-ink-mute">{s.rv.charterActual}</p>
              <p className="tnum mb-0 text-xl font-bold text-ink">
                {f.days(r.daysCounted)} {s.common.days}
              </p>
            </div>
            <p className="tnum mb-0 text-xl font-extrabold text-brand">{s.rv.charterOver(f.days(over))}</p>
          </div>
        </section>
      )}

      {/* ---- body + action rail ------------------------------------------ */}
      <div className="mt-12 grid gap-12 lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-start lg:gap-10">
        <div className="min-w-0">
          <section>
            <h2>{s.rv.whatHappened}</h2>
            <div className="mt-3 text-[1.0625rem] leading-[1.85] whitespace-pre-wrap text-ink-soft">
              {r.narrative}
            </div>
          </section>

          {justReplied && r.replyBody && (
            <section className="mt-12 border border-brand bg-brand-tint p-5 sm:p-6">
              <h2 className="mt-0 text-xl">{s.reply.thanks}</h2>
              <p className="mt-2 mb-0 text-sm text-ink-soft">{s.reply.received}</p>
            </section>
          )}

          {/* ---- the office's reply ----------------------------------------
              Directly under the account it answers, not at the foot of the page
              below the ranking machinery. A right of reply printed where nobody
              scrolls is a right on paper only.

              Rendered verbatim, in the same typography as the narrative, so the
              two read as two accounts of one event rather than a claim and a
              footnote. `whitespace-pre-wrap` and nothing else: this is the one
              block of text on the site written by the accused party, and it gets
              no markdown, no links and no HTML. */}
          {r.replyBody && (
            <section className="mt-12 border border-brand/30 bg-brand-tint p-5 sm:p-6">
              <h2 className="mt-0">{s.reply.heading}</h2>
              <p className="mt-1.5 mb-4 text-sm text-ink-mute">
                {r.replyDesignation}
                {r.repliedAt && <> · {s.reply.repliedOn} {f.date(r.repliedAt.slice(0, 10))}</>}
              </p>
              <div className="text-[1.0625rem] leading-[1.85] whitespace-pre-wrap text-ink-soft">
                {r.replyBody}
              </div>
              <p className="mt-4 mb-0 text-xs text-ink-mute">{s.reply.verbatim}</p>
            </section>
          )}

          {/* Asked and unanswered is a fact about the office, and the page says
              it rather than leaving a silence the reader has to interpret as
              either "no notice was sent" or "they ignored it". */}
          {!r.replyBody && r.replyRequestedAt && (
            <section className="mt-12 border border-line p-5 sm:p-6">
              <h2 className="mt-0 text-base">{s.reply.heading}</h2>
              <p className="mt-1.5 mb-0 text-sm text-ink-mute">
                {s.reply.awaiting} {s.reply.requestedOn} {f.date(r.replyRequestedAt.slice(0, 10))}
              </p>
            </section>
          )}

          {evidence.length > 0 && (
            <section className="mt-12">
              <h2>{s.rv.evidence}</h2>
              <p className="mt-1.5 mb-5 max-w-2xl text-sm leading-relaxed text-ink-mute">{s.rv.evidenceNote}</p>
              <EvidenceGallery shots={evidence} lang={lang} />
            </section>
          )}

          <section className="mt-12 grid gap-8 sm:grid-cols-2">
            <div>
              <h3 className="text-base">{s.rv.evidenceKinds}</h3>
              <ul className="mt-3 space-y-1 text-sm text-ink-soft">
                {r.evidenceKinds.map(k => (
                  <li key={k}>{pick(EVIDENCE_KINDS.find(e => e.id === k), lang) || k}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-base">{s.rv.support}</h3>
              <p className="mt-3 mb-0 text-sm text-ink-soft">
                {s.rv.supportLine(f.num(r.confirms), f.num(r.disputes))}
              </p>
              {r.resolved && <p className="mt-1 mb-0 text-sm font-medium text-brand">{s.rv.resolved}</p>}
            </div>
          </section>

          {/* The ladder. A report that names a remedy is worth more than one
              that only records a grievance. */}
          {escalationPath(r.officeId).length > 0 && (
            <section className="no-print mt-12 border border-brand/30 bg-brand-tint p-5 sm:p-6">
              <h3 className="mb-4 text-base">{s.rv.escalateTitle}</h3>
              {/* THE ARROW TRAILS ITS CHIP, it does not lead the next one.
                  A wrapping chain that puts the separator before each step
                  starts its second line with a stray "›" hanging in the margin,
                  which reads as a rendering fault. Trailing it means a line
                  ends with "›", which is what a chain continuing overleaf has
                  always looked like. Same marks, same order, and the wrap now
                  says something true. */}
              <ol className="flex flex-wrap items-center gap-x-2 gap-y-2 text-sm">
                {[office, ...escalationPath(r.officeId)].filter(x => !!x).map((o, i, all) => (
                  <li key={o.id} className="flex min-w-0 items-center gap-2">
                    {/* i === 0 is the office complained about, i === 1 is the
                        first place to take it, which is the one to press. */}
                    <span className={`max-w-full truncate border px-3 py-1 ${
                      i === 0 ? 'border-line bg-paper text-ink-mute'
                      : i === 1 ? 'border-brand bg-brand text-white'
                      : 'border-line bg-paper text-ink-soft'}`}>
                      {pick(o, lang)}
                    </span>
                    {i < all.length - 1 && (
                      <span className="shrink-0 text-brand" aria-hidden="true">›</span>
                    )}
                  </li>
                ))}
              </ol>
              <p className="mt-4 mb-0 text-sm leading-relaxed text-ink-soft">{s.rv.escalateNote}</p>
            </section>
          )}

          {/* If the ranking cannot be explained on the page it should not be used. */}
          <section className="mt-12 border border-line bg-paper-dim p-5 sm:p-6">
            <h3 className="text-base">{s.rv.rankTitle}</h3>
            <ul className="mt-4 space-y-2 text-sm">
              {parts.map(part => (
                <li key={part.key} className="flex justify-between gap-4">
                  <span className="text-ink-soft">{s.rv.rankParts[part.key]}</span>
                  <span className="tnum text-ink">{f.num(part.value.toFixed(2))}</span>
                </li>
              ))}
              <li className="flex justify-between gap-4 border-t border-line pt-2 font-semibold">
                <span>{s.rv.rankTotal}</span>
                <span className="tnum text-brand">{f.num(totalScore.toFixed(2))}</span>
              </li>
            </ul>
            {/* The source path used to be printed here. Naming an internal file
                on a public page tells a reader nothing they can act on and tells
                everyone else where the ranking lives; the formula itself is
                above, in full, which is the transparency that was wanted. */}
            <p className="mt-4 mb-0 text-xs leading-relaxed text-ink-mute">{s.rv.rankNote}</p>
          </section>

          {r.reviewNote && (
            <section className="mt-8 border border-brand/30 bg-brand-tint p-5 sm:p-6">
              <h3 className="text-base">{s.rv.reviewNote}</h3>
              <p className="mt-2 mb-0 text-sm leading-relaxed text-ink-soft">{r.reviewNote}</p>
            </section>
          )}

          {/* One panel, full width. It was a two-column grid holding two forms
              that were always one act. */}
          <section className="no-print mt-8">
            <Respond reportId={r.id} />
          </section>

          <FlagReport reportId={r.id} counts={flags} />

          <p className="mt-10 text-xs leading-relaxed text-ink-mute">{s.rv.disclaimer}</p>
          <p className="mt-2 text-xs leading-relaxed text-ink-mute">
            {s.rv.officePosition} {ancestry(r.officeId).map(o => pick(o, lang)).reverse().join(' > ')}
          </p>
        </div>

        {/* ---- action rail ----------------------------------------------
            Sticky from the large breakpoint up, so a reader three screens into
            a long narrative can still reach the PDF and the petition. Below
            that it is simply the last block on the page. */}
        {/* top-24, not top-8. The header is sticky and about 60px tall, so a
            rail pinned 32px from the viewport slid underneath it and the first
            action in the panel was permanently half hidden. 24 is the same
            clearance `scroll-mt-24` uses everywhere else on the site for the
            same header. */}
        <aside className="no-print lg:sticky lg:top-24">
          <div className="glass-soft relative overflow-hidden p-5">
            <div aria-hidden="true" className="glass-bloom -top-16 -right-10 h-40 w-40 bg-brand/20" />
            <h2 className="relative mb-4 text-[11px] font-semibold tracking-[0.08em] text-ink-mute uppercase">
              {s.rv.actions}
            </h2>

            <div className="relative space-y-3">
              <Action
                href={p(`/r/${r.id}/print`)}
                label={s.rv.exportPdf}
                note={s.rv.exportPdfNote}
                primary
                icon={
                  <path d="M6 2a2 2 0 00-2 2v12a2 2 0 002 2h8a2 2 0 002-2V7.414A2 2 0 0015.414 6L12 2.586A2 2 0 0010.586 2H6zm4 9.5a.75.75 0 01.75.75v2.19l.72-.72a.75.75 0 111.06 1.06l-2 2a.75.75 0 01-1.06 0l-2-2a.75.75 0 111.06-1.06l.72.72v-2.19a.75.75 0 01.75-.75z" />
                }
              />
              {/* One petition or a new one, never both offered as equals. A
                  reader who is handed "start a petition" beside a petition that
                  already exists will start the second one, and two petitions
                  about the same office split the signatures that would have
                  carried either. */}
              {live ? (
                <Action
                  href={p(`/petition/${live.id}?invite=1#sign`)}
                  label={s.rv.signPetition}
                  note={s.rv.signPetitionNote(
                    f.num(liveTotals?.signatures ?? 0),
                    f.num(liveTotals?.threshold ?? live.threshold),
                  )}
                  icon={<path d="M10 2a4 4 0 100 8 4 4 0 000-8zM4 18a6 6 0 1112 0v.25A1.75 1.75 0 0114.25 20h-8.5A1.75 1.75 0 014 18.25V18z" />}
                />
              ) : (
                <Action
                  href={p(`/petition/new?report=${r.id}`)}
                  label={s.rv.startPetition}
                  note={s.rv.petitionNote}
                  icon={<path d="M10 2a4 4 0 100 8 4 4 0 000-8zM4 18a6 6 0 1112 0v.25A1.75 1.75 0 0114.25 20h-8.5A1.75 1.75 0 014 18.25V18z" />}
                />
              )}
              <Action
                href={p('/explore')}
                label={s.explore.title}
                note={s.rv.dataNote}
                icon={<path d="M3 3.75A.75.75 0 013.75 3h1.5a.75.75 0 01.75.75v12.5a.75.75 0 01-.75.75h-1.5a.75.75 0 01-.75-.75V3.75zm5.5 5A.75.75 0 019.25 8h1.5a.75.75 0 01.75.75v7.5a.75.75 0 01-.75.75h-1.5a.75.75 0 01-.75-.75v-7.5zm5.5-3a.75.75 0 01.75-.75h1.5a.75.75 0 01.75.75v10.5a.75.75 0 01-.75.75h-1.5a.75.75 0 01-.75-.75V5.75z" />}
              />
            </div>

            <p className="relative mt-4 mb-0 border-t border-line/70 pt-3 text-[11px] text-ink-mute">
              {s.rv.reportId}: <CopyId id={r.id} lang={lang} className="align-baseline font-medium text-brand" />
            </p>
          </div>
        </aside>
      </div>
    </main>
  )
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="mb-1 text-[11px] tracking-wide text-ink-mute uppercase">{label}</dt>
      <dd className="mb-0 text-sm leading-snug break-words">{children}</dd>
    </div>
  )
}

function Action({
  href, label, note, icon, primary = false,
}: { href: string; label: string; note: string; icon: React.ReactNode; primary?: boolean }) {
  return (
    <Link
      href={href}
      className={`flex items-start gap-3 px-4 py-3 transition ${
        primary
          ? 'bg-brand text-white hover:bg-brand-deep'
          : 'border border-line bg-paper/70 text-ink hover:border-brand/50 hover:bg-brand-tint/50'
      }`}
    >
      <svg
        viewBox="0 0 20 20"
        fill="currentColor"
        aria-hidden="true"
        className={`mt-0.5 h-4 w-4 shrink-0 ${primary ? 'text-white' : 'text-brand'}`}
      >
        {icon}
      </svg>
      <span className="min-w-0">
        <span className="block text-sm font-semibold">{label}</span>
        <span className={`mt-0.5 block text-[11px] leading-snug ${primary ? 'text-white/80' : 'text-ink-mute'}`}>
          {note}
        </span>
      </span>
    </Link>
  )
}
