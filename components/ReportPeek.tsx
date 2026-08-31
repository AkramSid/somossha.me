'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { evidenceFor } from '@/app/[lang]/r/[id]/actions'
import { fetchReport, type FeedRow, type FullReport } from '@/lib/db'
import { duration, fmt, stamp } from '@/lib/format'
import { path, pick, strings, type Lang } from '@/lib/i18n'
import { categoryById } from '@/lib/registry/categories'
import { districtById, divisionById } from '@/lib/registry/geography'
import { upazilaLabel } from '@/lib/registry/upazilas'
import { officeById } from '@/lib/registry/offices'
import { AbuseChip, CostChip, ResultChip } from '@/components/ServiceChip'
import CopyId from '@/components/CopyId'
import Lightbox from '@/components/Lightbox'
import { wasAbused } from '@/lib/model/service'

type Shot = Awaited<ReturnType<typeof evidenceFor>>[number]

/**
 * Evidence already asked for, kept for the life of the page.
 *
 * Opening a report used to start from nothing: the panel appeared, THEN asked
 * the server to sign the URLs, and only then could the browser begin
 * downloading the first photograph. Two waits in series, both after the reader
 * had already committed to looking.
 *
 * The feed primes this on hover and on pointer-down, so by the time the panel
 * mounts the signing round trip is usually finished or in flight, and the panel
 * subscribes to a promise instead of starting one. A miss costs nothing: the
 * panel asks exactly as it did before.
 *
 * Entries expire well inside the 30 minute signature, or a reader who leaves a
 * tab open and comes back would reopen a card onto dead URLs.
 */
const EVIDENCE_TTL_MS = 20 * 60_000
const evidenceCache = new Map<string, { at: number; p: Promise<Shot[]> }>()

export function prefetchEvidence(id: string): Promise<Shot[]> {
  const hit = evidenceCache.get(id)
  if (hit && Date.now() - hit.at < EVIDENCE_TTL_MS) return hit.p
  // A rejected fetch is not cached, or one bad round trip would leave the
  // report permanently pictureless for as long as the tab is open.
  const p = evidenceFor(id).catch(() => { evidenceCache.delete(id); return [] as Shot[] })
  evidenceCache.set(id, { at: Date.now(), p })
  return p
}

/**
 * A report read in place, over the front page.
 *
 * The feed is the hook and the report is the payoff, so sending the reader to
 * another route to find out what happened loses most of them at the click. The
 * summary is already in hand from the feed row and draws immediately; the
 * narrative and the photographs are fetched, and a failed fetch still leaves a
 * usable card rather than an empty box.
 *
 * ---------------------------------------------------------------------------
 * WHY THE ANIMATION IS ON A WRAPPER
 * ---------------------------------------------------------------------------
 * The panel used to carry both `backdrop-filter` and its own entry animation,
 * including a `scale(0.97)`. Chrome re-samples the backdrop of a filtered
 * element on every frame, and re-sampling a surface that is simultaneously
 * being scaled produces subpixel drift: the panel appeared to shake as it
 * settled, and kept shivering afterwards whenever anything behind it animated.
 *
 * Two changes fix it and both must stay:
 *   1. The transform lives on an OUTER wrapper that has no filter of its own,
 *      so the filtered surface is never transformed.
 *   2. The entry animation moves and fades only. No scale.
 * The live badge in the feed also stops its ping while this is open, for the
 * same reason: a loop behind the glass forces a repaint of the blur forever.
 */
export default function ReportPeek({
  row, lang, onClose,
}: { row: FeedRow; lang: Lang; onClose: () => void }) {
  const s = strings(lang)
  const f = fmt(lang)
  const [full, setFull] = useState<FullReport | null>(null)
  const [state, setState] = useState<'loading' | 'done' | 'gone'>('loading')
  const [evidence, setEvidence] = useState<Shot[]>([])
  const [shotsLoaded, setShotsLoaded] = useState(false)
  /** Index of the photograph open in the lightbox, or null. */
  const [shotAt, setShotAt] = useState<number | null>(null)
  /**
   * True once the entry animation is over.
   *
   * The blur is held back until then. Chrome re-samples a backdrop-filtered
   * surface every frame, and it re-samples it against a MOVING ancestor even
   * when the filtered element itself is still, which is the shimmer that was
   * left after the scale came off. Nothing is filtered while the panel is in
   * motion, so there is nothing to re-sample; for 300ms it is an opaque card,
   * which at that opacity nobody can tell apart from the glass.
   *
   * A timer rather than onAnimationEnd, because prefers-reduced-motion cancels
   * the animation and that event would then never fire, leaving the panel
   * permanently unglassed.
   */
  const [settled, setSettled] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setSettled(true), 340)
    return () => clearTimeout(t)
  }, [])

  const office = officeById(row.officeId)
  const district = districtById(row.districtId)

  useEffect(() => {
    // Mounted per report (LiveFeed keys on the id), so the initial state is
    // already the loading state and there is nothing to reset here.
    let live = true
    fetchReport(row.id)
      .then(r => { if (!live) return; setFull(r); setState(r ? 'done' : 'gone') })
      .catch(() => { if (live) setState('gone') })
    // Photographs load independently. They are the slowest part of the panel
    // and the least important: the narrative must never wait on a signed URL.
    prefetchEvidence(row.id)
      .then(e => { if (live) setEvidence(e) })
      .catch(() => { /* the report is still readable without its pictures */ })
      .finally(() => { if (live) setShotsLoaded(true) })
    return () => { live = false }
  }, [row.id])

  // Escape closes, and the page behind must not scroll under the overlay.
  useEffect(() => {
    // The lightbox listens in the capture phase and stops the event, so an
    // Escape with a photograph open never reaches this and the panel stays put.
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
    row.takaLost > 0       && { k: s.rv.citizenLoss,    v: `${f.cur}${f.taka(row.takaLost)}` },
    // Hours, not days. A morning at a counter is not a lost day.
    row.hoursCounted > 0   && { k: s.rv.timeLost,       v: duration(row.hoursCounted, lang) },
    row.leaveDays > 0      && { k: s.rv.leaveTaken,     v: `${f.days(row.leaveDays)} ${s.common.days}` },
    row.publicAmount > 0   && { k: s.rv.publicEstimate, v: `${f.cur}${f.taka(row.publicAmount)}` },
    row.peopleAffected > 0 && { k: s.rv.peopleAffected, v: `${f.people(row.peopleAffected)} ${s.common.people}` },
  ].filter(Boolean) as { k: string; v: string }[]

  const chips = row.serviceResult || row.serviceCost || wasAbused(row.abuse) || row.categories.length > 0

  /**
   * The evidence column is claimed BEFORE the photographs arrive.
   *
   * `hasEvidence` is already on the feed row, so the panel knows there are
   * pictures the moment it opens and does not have to wait for a signed URL to
   * find out. Waiting is what made this jump: the panel drew one column wide,
   * then a second column and a photograph landed a second later and shoved
   * everything sideways and down. Reserving the space costs nothing when the
   * guess is right and is corrected on the same frame when it is wrong, since
   * `shotsLoaded` with no images drops the column again.
   */
  /**
   * Photographs and documents are separated here, not at the fetch.
   *
   * This used to filter the whole answer down to `kind === 'image' && thumb`,
   * which silently threw away two things a reporter had actually uploaded: any
   * document, since a PDF is never kind `image`, and any photograph whose
   * thumbnail had not been generated, since those carry a full `url` and a null
   * `thumb`. Both were approved evidence that the panel simply never mentioned.
   *
   * A photograph now falls back to its full copy when the thumbnail is missing,
   * and a document gets a row of its own below the tiles.
   */
  const images = evidence.filter(x => x.kind === 'image' && (x.thumb || x.url))
  const docs = evidence.filter(x => x.kind !== 'image' && x.url)
  const waitingForShots = row.hasEvidence && !shotsLoaded
  const showShots = images.length > 0 || docs.length > 0 || waitingForShots

  /**
   * The facts a reader checks before believing any of it.
   *
   * This column used to hold a chip and a single figure and nothing else, which
   * is why it kept reading as empty however the layout was rearranged: there was
   * no content in it, and empty space cannot be designed away. `full` fills in
   * the specific office and upazila once the fetch lands; until then the
   * registry names alone are already correct, so nothing shifts meaningfully.
   */
  const facts = [
    { k: s.rv.office, v: [pick(office, lang), full?.officeDetail, full?.role].filter(Boolean).join(' · ') },
    {
      k: s.rv.location,
      v: [upazilaLabel(full?.upazila, lang), pick(district, lang), pick(divisionById(row.divisionId), lang)]
        .filter(Boolean).join(', '),
    },
    { k: s.rv.occurred, v: f.date(row.occurredOn) + (full?.ongoing ? `, ${s.rv.ongoing}` : '') },
  ].filter(x => x.v)

  return (
    <div
      /* Bottom sheet on a phone, top-anchored card on a desktop. NOT centred:
          the narrative and the photographs land at different moments, and a
          centred panel answers every height change by moving half of it upward,
          so the title slides under the reader's eye twice while they are trying
          to read it. Anchored, the panel only ever grows downward. */
      className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-start sm:p-6 sm:pt-[6vh]"
      role="dialog"
      aria-modal="true"
      aria-label={row.subject}
    >
      {/* Scrim. Fades only, never transforms. */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-ink/30"
        style={{ animation: 'peek-fade 200ms ease-out' }}
        aria-hidden="true"
      />

      {/* Wrapper carries the motion. Nothing here is filtered, so the transform
          is free and the glass inside it never re-rasterises mid-animation. */}
      <div
        className="relative flex max-h-[92dvh] w-full max-w-3xl flex-col sm:max-h-[86dvh]"
        style={{ animation: 'peek-rise 300ms cubic-bezier(0.16, 1, 0.3, 1)' }}
      >
        <div className={`${settled ? 'glass' : 'glass-still'} relative flex min-h-0 flex-col overflow-hidden`}>
          <div aria-hidden="true" className="glass-sheen" />
          <div
            aria-hidden="true"
            className="glass-bloom -top-16 -right-12 h-52 w-52 bg-brand/25"
          />

          {/* Grab handle: this opens as a sheet from the bottom on a phone. */}
          <div aria-hidden="true" className="relative mx-auto mt-2.5 h-1 w-10 shrink-0 bg-ink/15 sm:hidden" />

          <header className="relative flex items-start gap-4 px-6 pt-5 pb-5 sm:px-8 sm:pt-7">
            <div className="min-w-0 flex-1">
              <p className="mb-2.5 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs">
                <span className="font-semibold text-ink-soft">
                  {[pick(office, lang), pick(district, lang)].filter(Boolean).join(' · ')}
                </span>
                {row.hasEvidence && (
                  <span className="rounded-surface border border-brand/30 bg-brand-tint/80 px-2 py-0.5 font-medium text-brand">
                    {s.rv.evidence}
                  </span>
                )}
              </p>
              <h3 className="mb-0 text-lg leading-snug font-bold tracking-tight text-ink sm:text-xl">
                {row.subject}
              </h3>
              <p className="tnum mt-2.5 mb-0 text-xs text-ink-mute">
                {s.rv.filedAt} {stamp(row.createdAt, lang)}
                <span className="mx-1.5 opacity-50">·</span>
                {s.rv.reportId}: <CopyId id={row.id} lang={lang} className="align-baseline font-medium text-brand" />
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={s.home.peekClose}
              className="rounded-surface shrink-0 border border-white/70 bg-paper/60 p-2 text-ink-soft shadow-sm transition hover:bg-paper hover:text-brand"
            >
              <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" className="h-4 w-4">
                <path d="M5 5l10 10M15 5L5 15" />
              </svg>
            </button>
          </header>

          <div className="relative min-h-0 flex-1 overflow-y-auto px-6 pb-5 sm:px-8">
            {/* Facts and proof, side by side, in ONE brand-edged block.
                Two white cards on a light glass panel were three nested boxes
                deep and still could not fill themselves: a single photograph in
                a fixed half-column leaves the rest of that column empty no
                matter how the tiles are sized. So the chrome goes, the block
                takes the brand edge, and a hairline does the dividing that two
                borders were doing before. */}
            {(chips || figures.length > 0 || showShots) && (
              <div className="rounded-surface mb-6 overflow-hidden border border-brand/25 bg-brand-tint/45">
                <div className={`grid ${showShots ? 'sm:grid-cols-2' : ''}`}>
                  {(chips || figures.length > 0) && (
                    <div className="p-4 sm:p-5">
                      {chips && (
                        <div className="flex flex-wrap gap-1.5">
                          <ResultChip id={row.serviceResult} lang={lang} size="xs" />
                          <CostChip id={row.serviceCost} lang={lang} size="xs" />
                          <AbuseChip id={row.abuse} lang={lang} size="xs" />
                          {row.categories.map(c => (
                            <span key={c} className="rounded-surface border border-brand/20 bg-paper/70 px-2.5 py-1 text-[11px] text-ink-soft">
                              {pick(categoryById(c), lang) || c}
                            </span>
                          ))}
                        </div>
                      )}

                      <dl className={`grid gap-x-6 gap-y-3 sm:grid-cols-2 ${chips ? 'mt-4 border-t border-brand/15 pt-4' : ''}`}>
                        {facts.map(x => (
                          <div key={x.k} className="min-w-0">
                            <dt className="mb-0.5 text-[11px] tracking-wide text-ink-mute uppercase">{x.k}</dt>
                            <dd className="mb-0 text-sm leading-snug font-semibold break-words text-ink">{x.v}</dd>
                          </div>
                        ))}
                      </dl>

                      {figures.length > 0 && (
                        <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-4 border-t border-brand/15 pt-4">
                          {figures.map(x => (
                            <div key={x.k} className="min-w-[7rem]">
                              <dt className="mb-0.5 text-[11px] tracking-wide text-ink-mute uppercase">{x.k}</dt>
                              <dd className="tnum mb-0 text-2xl leading-none font-extrabold text-brand">{x.v}</dd>
                            </div>
                          ))}
                        </dl>
                      )}
                    </div>
                  )}

                  {showShots && (
                    <div className="flex flex-col border-t border-brand/15 p-4 sm:border-t-0 sm:border-l sm:p-5">
                      <Heading>{s.rv.evidence}</Heading>
                      {/* Column count follows the photograph count, so one
                          photograph fills the half rather than sitting in the
                          corner of it. This is the dead space, removed at its
                          actual cause. */}
                      {/* A single photograph STRETCHES to the row height rather
                          than holding an aspect ratio. Whichever column is
                          taller drives the row, and a fixed ratio on the other
                          one leaves a gap under it: that see-saw is what made
                          the empty space keep moving from side to side. Two or
                          more tile, where a ratio is what keeps them even. */}
                      {waitingForShots ? (
                        // Same shape the photograph will take, so the panel is
                        // already the right size when it arrives and nothing
                        // moves. A pulse, not a blank box: an empty white
                        // rectangle reads as a broken image, which is what it
                        // looked like while the signed URL was in flight.
                        <div
                          aria-hidden="true"
                          className="rounded-surface min-h-40 flex-1 animate-pulse border border-brand/15 bg-ink/6"
                        />
                      ) : (
                        <>
                          {images.length > 0 && (
                            <ul className={`grid flex-1 gap-2 ${
                              images.length === 1 ? 'grid-cols-1'
                              : images.length === 2 ? 'grid-cols-2 content-start'
                              : 'grid-cols-3 content-start'
                            }`}>
                              {images.slice(0, 6).map((sh, i) => (
                                <li key={sh.id} className={images.length === 1 ? 'min-h-0' : undefined}>
                                  <Tile
                                    shot={sh}
                                    single={images.length === 1}
                                    pair={images.length === 2}
                                    label={`${f.num(i + 1)} / ${f.num(images.length)}`}
                                    more={i === 5 && images.length > 6 ? f.num(images.length - 6) : null}
                                    /* The first tile is the one the reader is
                                       looking at. Lazy loading it costs an
                                       intersection-observer tick on a panel
                                       that is already on screen. */
                                    eager={i === 0}
                                    onOpen={() => setShotAt(i)}
                                  />
                                </li>
                              ))}
                            </ul>
                          )}

                          {/* A document has no thumbnail to show, so it gets a
                              row rather than a tile. Same treatment as the
                              complaint page: it opens in its own tab, because
                              nothing here can render a PDF. */}
                          {docs.length > 0 && (
                            <ul className={`space-y-1.5 ${images.length > 0 ? 'mt-2' : 'flex-1'}`}>
                              {docs.map(d => (
                                <li key={d.id}>
                                  <a
                                    href={d.url ?? '#'}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="rounded-surface flex items-center gap-2 border border-brand/20 bg-paper/70 px-2.5 py-2 text-xs font-medium text-brand transition hover:border-brand/60"
                                  >
                                    <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
                                      <path d="M4 3a2 2 0 012-2h5.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V17a2 2 0 01-2 2H6a2 2 0 01-2-2V3z" />
                                    </svg>
                                    <span className="min-w-0 truncate">{d.caption ?? s.rv.viewPdf}</span>
                                  </a>
                                </li>
                              ))}
                            </ul>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            <Heading>{s.rv.whatHappened}</Heading>
            {state === 'loading' && <SkeletonLines />}
            {state === 'gone' && <p className="text-sm text-ink-mute">{s.home.peekGone}</p>}
            {state === 'done' && full && (
              <p className="text-[0.9375rem] leading-[1.85] whitespace-pre-line text-ink-soft">
                {full.narrative}
              </p>
            )}

            <p className="mt-6 mb-0 border-t border-line/70 pt-3 text-xs text-ink-mute">
              {s.rv.supportLine(f.num(row.confirms), f.num(row.disputes))}
            </p>
          </div>

          <footer className="relative shrink-0 border-t border-white/60 bg-paper/40 px-6 py-3.5 sm:px-8">
            <Link
              href={path(lang, `/r/${row.id}`)}
              className="rounded-surface flex items-center justify-center gap-2 bg-brand px-4 py-3 text-sm font-semibold text-white transition hover:bg-brand-deep"
            >
              {s.home.peekFull}
              <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
                <path d="M7.22 4.22a.75.75 0 011.06 0l5 5a.75.75 0 010 1.06l-5 5a.75.75 0 11-1.06-1.06L11.69 10 7.22 5.28a.75.75 0 010-1.06z" />
              </svg>
            </Link>
          </footer>
        </div>
      </div>

      {shotAt !== null && (
        <Lightbox
          shots={images}
          index={shotAt}
          onIndex={setShotAt}
          onClose={() => setShotAt(null)}
          lang={lang}
        />
      )}

      <style>{`
        @keyframes peek-fade { from { opacity: 0 } to { opacity: 1 } }
        /* Moves and fades. No scale: scaling a surface that sits under a
           backdrop-filter is what made this panel shake. */
        @keyframes peek-rise {
          from { opacity: 0; transform: translate3d(0, 18px, 0) }
          to   { opacity: 1; transform: translate3d(0, 0, 0) }
        }
        @media (prefers-reduced-motion: reduce) {
          [style*="peek-rise"], [style*="peek-fade"] { animation: none !important }
        }
      `}</style>
    </div>
  )
}

function Heading({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <h4 className={`mb-2.5 text-[11px] leading-none font-semibold tracking-[0.08em] text-ink-mute uppercase ${className}`}>
      {children}
    </h4>
  )
}

/** Three grey bars while the narrative loads. Holds the panel's height steady,
 *  so the footer does not jump up the screen the moment the text arrives. */
function SkeletonLines() {
  return (
    <div aria-hidden="true" className="space-y-2.5">
      <div className="h-3.5 w-full bg-ink/8" />
      <div className="h-3.5 w-[92%] bg-ink/8" />
      <div className="h-3.5 w-[70%] bg-ink/8" />
    </div>
  )
}

/**
 * One evidence thumbnail.
 *
 * It fades in on load rather than appearing at once, and holds a tinted block
 * underneath until then. The src is a signed URL minted per request, so there
 * is always a round trip before the first pixel and the tile would otherwise
 * sit white for the length of it.
 *
 * `unoptimized` is deliberate: Next's optimiser would cache a link that expires
 * within the hour and then serve everyone after that a broken image.
 */
function Tile({
  shot, single, pair, label, more, eager, onOpen,
}: {
  shot: Shot
  single: boolean
  pair: boolean
  label: string
  more: string | null
  eager: boolean
  onOpen: () => void
}) {
  const [loaded, setLoaded] = useState(false)
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={label}
      className={`rounded-surface group relative block w-full overflow-hidden border border-brand/20 bg-ink/6 transition hover:border-brand/60 ${
        single ? 'h-full min-h-40' : pair ? 'aspect-4/3' : 'aspect-square'
      } ${loaded ? '' : 'animate-pulse'}`}
    >
      <Image
        /* The full copy is the fallback, not a failure state: a photograph whose
           thumbnail was never generated is still evidence and still has to be
           shown. It is heavier, which is why it is second. */
        src={(shot.thumb ?? shot.url) as string}
        alt=""
        fill
        unoptimized
        draggable={false}
        onLoad={() => setLoaded(true)}
        priority={eager}
        loading={eager ? 'eager' : 'lazy'}
        fetchPriority={eager ? 'high' : 'auto'}
        sizes="(max-width: 640px) 90vw, 300px"
        className={`object-cover transition duration-300 group-hover:scale-[1.05] ${
          loaded ? 'opacity-100' : 'opacity-0'
        }`}
      />
      {/* The overflow count sits on the last visible tile, so the panel never
          grows a row to say "and three more". */}
      {more && (
        <span className="absolute inset-0 flex items-center justify-center bg-ink/55 text-sm font-semibold text-white">
          +{more}
        </span>
      )}
    </button>
  )
}
