'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import Dropdown, { type DropdownOption } from '@/components/Dropdown'
import type { RankableRow } from '@/lib/db'
import { daysSince, fmt } from '@/lib/format'
import { path, pick, strings, type Lang } from '@/lib/i18n'
import { rankFromBase } from '@/lib/model/severity'
import { DISTRICTS, DIVISIONS, districtById } from '@/lib/registry/geography'
import { officeById } from '@/lib/registry/offices'
import { upazilaById, upazilasIn } from '@/lib/registry/upazilas'

/**
 * The most serious reports, ordered by the published formula and narrowed to a
 * place.
 *
 * ORDERED BY SUPPORT, FINALLY. The list read `ranked_reports.rank_score`, which
 * is `severity_base * decay` and nothing else, so corroboration did not enter
 * the ordering at all: a report forty people had confirmed sat exactly where it
 * would have with none, and one that was mostly disputed could sit above one
 * that was not. `rank()` in lib/model/severity.ts has always multiplied by a
 * Wilson lower bound over confirms and disputes; only the SQL was missing it.
 * `rankFromBase` finishes the ordering here rather than writing that bound a
 * second time in SQL, where it would drift against the published one.
 *
 * The bound, not the raw count, is the point. One confirmation out of one is
 * weaker evidence than forty out of fifty, and a plain ratio calls them 1.0 and
 * 0.8, which is backwards. Nobody can lift their own report by confirming it
 * once.
 *
 * FILTERED BY PLACE, down to the upazila, which is the level the reader
 * actually lives at and the level the Election Commission's own list of 514
 * offices is drawn at. Three linked fields, each a searchable dropdown, because
 * picking one district out of sixty-four or one upazila out of twenty is not a
 * scrolling job.
 *
 * The filtering is over rows already delivered, so narrowing costs no request
 * and works with the page as it was served. What it cannot do is reach past the
 * window `fetchRankable` read: a district with nothing in the newest few
 * hundred reports shows as empty rather than as a second page.
 */
export default function TopReports({
  rows, lang, limit = 12,
}: { rows: RankableRow[]; lang: Lang; limit?: number }) {
  const s = strings(lang)
  const f = fmt(lang)
  const t = s.grid
  const p = (href: string) => path(lang, href)

  const [division, setDivision] = useState('')
  const [district, setDistrict] = useState('')
  const [upazila, setUpazila] = useState('')

  const districts = useMemo(
    () => (division ? DISTRICTS.filter(d => d.division === division) : DISTRICTS),
    [division],
  )
  const upazilas = useMemo(() => (district ? upazilasIn(district) : []), [district])

  const opts = (list: readonly { id: string; bn: string; en: string }[]): DropdownOption[] =>
    list.map(x => ({ value: x.id, label: x[lang], keywords: `${x.bn} ${x.en}` }))

  const shown = useMemo(() => {
    const kept = rows.filter(r => {
      if (division && r.divisionId !== division) return false
      if (district && r.districtId !== district) return false
      if (upazila && r.upazila !== upazila) return false
      return true
    })
    return kept
      .map(r => ({ r, score: rankFromBase(r.severityBase, {
        confirms: r.confirms, disputes: r.disputes, ageDays: daysSince(r.occurredOn),
      }) }))
      .sort((a, b) => b.score - a.score || b.r.confirms - a.r.confirms)
      .slice(0, limit)
      .map(x => x.r)
  }, [rows, division, district, upazila, limit])

  const place = upazilaById(upazila) ?? districtById(district) ?? DIVISIONS.find(d => d.id === division)

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end gap-3">
        <Field label={t.level.division}>
          <Dropdown
            value={division} options={opts(DIVISIONS)} placeholder={t.allOf}
            label={t.level.division} searchPlaceholder={t.search} noMatchLabel={t.noMatch}
            className={FIELD}
            onChange={v => { setDivision(v); setDistrict(''); setUpazila('') }}
          />
        </Field>
        <Field label={t.level.district}>
          <Dropdown
            value={district} options={opts(districts)} placeholder={t.allOf}
            label={t.level.district} searchPlaceholder={t.search} noMatchLabel={t.noMatch}
            className={FIELD}
            onChange={v => {
              setUpazila('')
              setDistrict(v)
              // Picking a district out of the full list implies its division,
              // so the field above stops disagreeing with the field below.
              const d = districtById(v)
              if (d) setDivision(d.division)
            }}
          />
        </Field>
        {/* Offered only once a district is chosen. An upazila field over all 509
            at once would ask the reader to know which district theirs is in,
            which is the question the field above already asked. */}
        {upazilas.length > 0 && (
          <Field label={t.level.upazila}>
            <Dropdown
              value={upazila} options={opts(upazilas)} placeholder={t.allOf}
              label={t.level.upazila} searchPlaceholder={t.search} noMatchLabel={t.noMatch}
              className={FIELD} onChange={setUpazila}
            />
          </Field>
        )}
        {(division || district || upazila) && (
          <button
            type="button"
            onClick={() => { setDivision(''); setDistrict(''); setUpazila('') }}
            className="rounded-surface border border-line bg-paper px-3 py-2.5 text-sm text-ink-soft transition hover:border-brand hover:text-brand"
          >
            {s.home.filterClear}
          </button>
        )}
      </div>

      {shown.length === 0 ? (
        <div className="rounded-surface flex h-32 items-center justify-center border border-dashed border-line px-4 text-center text-sm text-ink-mute">
          {place ? s.home.noneHere(place[lang]) : s.home.noReports}
        </div>
      ) : (
        <ul className="divide-y divide-line border-t border-line">
          {shown.map(r => {
            const d = districtById(r.districtId)
            const o = officeById(r.officeId)
            const u = r.upazila ? upazilaById(r.upazila) : undefined
            return (
              <li key={r.id}>
                {/* THE SUBJECT OWNS ITS OWN LINE. This was one wrapping flex row
                    with `flex-1` on the subject, which on a phone handed it
                    whatever the office name and the figure left over: a Bangla
                    sentence set two words wide, running eight lines down the
                    left of the screen with the meta stranded beside it. A
                    heading and a meta line underneath is the same layout the
                    feed cards use, and it survives any width. */}
                <Link href={p(`/r/${r.id}`)} className="group block py-4">
                  <span className="block font-medium text-ink group-hover:text-brand">{r.subject}</span>
                  <span className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
                    <span className="text-ink-mute">
                      {pick(o, lang)}
                      {d ? ` · ${pick(d, lang)}` : ''}
                      {u ? ` · ${pick(u, lang)}` : ''}
                    </span>
                    {r.takaLost > 0 && (
                      <span className="tnum text-brand">{f.cur}{f.taka(r.takaLost)}</span>
                    )}
                    {r.publicAmount > 0 && (
                      <span className="tnum text-brand">
                        {f.cur}{f.taka(r.publicAmount)} ({s.home.govtPublic})
                      </span>
                    )}
                    {/* The support that moved it up the list, said out loud.
                        An ordering nobody can see the reason for is the same
                        problem this project exists to complain about.

                        Given its own chip rather than left in muted grey. This
                        is the one figure on the card that is not the reporter's
                        own claim: it is other people saying the same thing
                        happened to them, which is the strongest signal here and
                        was reading as the weakest. */}
                    {r.confirms > 0 && (
                      <span className="rounded-surface tnum border border-brand/30 bg-brand-tint px-2 py-0.5 font-medium text-brand">
                        {s.home.confirmedBy(f.num(r.confirms))}
                      </span>
                    )}
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

const FIELD = 'w-40 border border-line bg-paper py-2.5 pl-3 text-sm text-ink outline-none focus:border-brand'

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1 text-xs tracking-[0.08em] text-ink-mute uppercase">{label}</p>
      {children}
    </div>
  )
}
