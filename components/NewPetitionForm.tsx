'use client'

import Link from 'next/link'
import { useActionState, useMemo, useState } from 'react'
import { guarded, TRANSPORT_FAILED } from '@/lib/action-guard'
import { startPetition, type NewResult } from '@/app/[lang]/petition/actions'
import type { PickerReport } from '@/lib/db'
import ReportPicker from '@/components/ReportPicker'
import { fmt } from '@/lib/format'
import { path, pick, strings, type Lang } from '@/lib/i18n'
import { categoryById } from '@/lib/registry/categories'
import { districtById } from '@/lib/registry/geography'
import { upazilaLabel } from '@/lib/registry/upazilas'
import { nextAuthority, officeById } from '@/lib/registry/offices'
import OfficePicker from '@/components/OfficePicker'
import Dropdown from '@/components/Dropdown'
import WherePicker from '@/components/WherePicker'

/** See lib/action-guard.ts: a dropped POST must not render as an idle form. */
const guardedStartPetition = guarded(startPetition, { ok: false as const, message: TRANSPORT_FAILED })

/**
 * Starting a petition, optionally from an existing report.
 *
 * The import is the point. Someone volunteering to carry a case to the UNO
 * should not retype what a neighbour already filed, and more importantly should
 * not have to re-collect support that already exists: the reporter and everyone
 * who corroborated them are already aligned, and the petition inherits them.
 *
 * This is framed as acting on behalf of others rather than as a personal
 * complaint, because that is what it is. One citizen carries the paperwork; the
 * count behind it belongs to everyone in it.
 */
export default function NewPetitionForm({
  lang, reports,
}: { lang: Lang; reports: PickerReport[] }) {
  const [res, action, pending] = useActionState<NewResult | null, FormData>(guardedStartPetition, null)
  const s = strings(lang)
  const f = fmt(lang)

  const [reportId, setReportId] = useState('')
  const [officeId, setOfficeId] = useState('up_chairman')
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [threshold, setThreshold] = useState('25')
  const [custom, setCustom] = useState('')
  const [whereError, setWhereError] = useState(false)

  const to = useMemo(() => nextAuthority(officeId), [officeId])

  // Bangla digits are what a Bangla keyboard produces, and the server parses
  // them too (app/[lang]/petition/actions.ts). Normalised here as well so the
  // range message and the submit button agree with what will actually be saved.
  const want = threshold === CUSTOM ? digits(custom) : threshold
  const valid = Number(want) >= 5 && Number(want) <= 10000
  const source = useMemo(() => reports.find(r => r.id === reportId), [reports, reportId])

  /** Pull everything the report already knows into the form. */
  function importFrom(id: string) {
    setReportId(id)
    const r = reports.find(x => x.id === id)
    if (!r) return
    setOfficeId(r.officeId)
    setTitle(r.subject)
    // A seeded body, not a finished one. The volunteer still has to say what
    // they are asking for, which is the part no report contains.
    const where = [upazilaLabel(r.upazila, lang), pick(districtById(r.districtId), lang)].filter(Boolean).join(', ')
    setBody(lang === 'bn'
      ? `${pick(officeById(r.officeId), lang)} (${where}) সম্পর্কে অভিযোগ ${r.id}:\n${r.subject}\n\nএকই সমস্যায় আরও অনেকে ভুগছেন। আমরা কর্তৃপক্ষের কাছে অনুরোধ করছি যে, `
      : `Concerning ${pick(officeById(r.officeId), lang)} (${where}), complaint ${r.id}:\n${r.subject}\n\nOthers face the same problem. We ask the authority to `)
  }

  if (res?.ok) {
    return (
      <main className="mx-auto max-w-2xl px-5 py-20">
        <h1 className="text-3xl">{s.petition.startedTitle}</h1>
        <p className="mt-4 text-ink-soft">{s.petition.startedNote}</p>
        <Link href={path(lang, `/petition/${res.id}`)}
              className="mt-6 inline-block bg-brand px-5 py-3 font-medium text-white transition hover:bg-brand-deep">
          {s.petition.viewPetition}
        </Link>
      </main>
    )
  }

  return (
    <main className="mx-auto max-w-3xl px-5 py-14 sm:px-6">
      <h1 className="text-3xl">{s.petition.newTitle}</h1>
      <p className="mt-3 max-w-2xl text-ink-soft">{s.petition.lead}</p>

      <div className="mt-5 border border-brand/30 bg-brand-tint px-5 py-4">
        <p className="mb-0 text-sm leading-relaxed text-ink-soft">
          <strong className="text-brand">{s.petition.behalfTitle}</strong> {s.petition.behalfNote}
        </p>
      </div>

      {/* The district leaves in a hidden input, which browsers exempt from
          `required`, so an unanswered one is stopped here. */}
      <form
        action={action}
        onSubmit={e => {
          const missing = !new FormData(e.currentTarget).get('district')
          setWhereError(missing)
          if (missing) e.preventDefault()
        }}
        className="mt-10 space-y-12"
      >
        <Field label={s.petition.fromReport} hint={s.petition.fromReportHint}>
          {/* Searchable, because the one thing a petitioner actually holds is
              the complaint number, and a native select cannot be searched by
              it. See components/ReportPicker.tsx. */}
          <ReportPicker reports={reports} value={reportId} onChange={importFrom} lang={lang} />

          {source && (
            <div className="mt-4 border border-line bg-paper-dim p-5">
              <p className="mb-3 text-sm font-medium text-ink">{s.petition.imported}</p>
              <ul className="mb-3 flex flex-wrap gap-2">
                {source.categories.map(c => (
                  <li key={c} className="border border-line bg-paper px-3 py-1 text-xs text-ink-soft">
                    {pick(categoryById(c), lang) || c}
                  </li>
                ))}
              </ul>
              <p className="tnum mb-0 text-sm text-ink-soft">
                <strong className="text-brand">{f.num(1 + source.confirms)}</strong> {s.petition.alreadyAligned}
                {source.takaLost > 0 && <> · {f.cur}{f.taka(source.takaLost)}</>}
                {source.daysCounted > 0 && <> · {f.days(source.daysCounted)} {s.common.days}</>}
              </p>
              <p className="mt-2 mb-0 text-xs text-ink-mute">{s.petition.inheritNote}</p>
            </div>
          )}
        </Field>

        <Field label={s.petition.aboutOffice}>
          <OfficePicker lang={lang} value={officeId} onChange={setOfficeId} />
          <div className="mt-3 border border-brand/30 bg-brand-tint px-4 py-3 text-sm">
            {to
              ? <>{s.petition.willGoTo} <strong className="text-brand">{pick(to, lang)}</strong>{s.petition.willGoToSuffix}</>
              : <>{s.petition.noHigher}</>}
          </div>
        </Field>

        {/* Keyed on the imported report: picking a different complaint has to
            move the whole answer, and a controlled select cannot be told to
            forget the district someone chose by hand except by remounting. */}
        <Field label={s.petition.where}>
          <WherePicker
            key={reportId}
            lang={lang}
            selectClass={cls}
            division={source?.divisionId}
            district={source?.districtId}
            upazila={source?.upazila ?? undefined}
          />
        </Field>

        <Field label={s.petition.petTitle}>
          <input name="title" required minLength={8} maxLength={160} className={cls}
                 value={title} onChange={e => setTitle(e.target.value)}
                 placeholder={s.petition.petTitlePlaceholder} />
        </Field>

        <Field label={s.petition.whatChange}>
          <textarea name="body" required minLength={40} maxLength={6000} rows={8}
                    value={body} onChange={e => setBody(e.target.value)}
                    className={`${cls} resize-y`} placeholder={s.petition.whatChangePlaceholder} />
        </Field>

        {/* A NUMBER OF THEIR OWN, because the six presets were a guess about
            somebody else's village. A union parishad ward is a few hundred
            households and twenty-five is a real bar there; a city corporation
            ward is tens of thousands and twenty-five is nothing. The person
            starting the petition knows how many neighbours they can actually
            reach and nobody here does, so the list stays as the fast answer and
            the field is there for everyone the list is wrong for. The database
            has always accepted 5 to 10,000 (migration 0007); only the form was
            narrower than the schema. */}
        <Field label={s.petition.thresholdQ} hint={s.petition.thresholdHint}>
          <div className="flex flex-wrap items-end gap-3">
            <div className="w-48">
              <Dropdown
                value={threshold} onChange={setThreshold}
                className={cls} label={s.petition.thresholdQ}
                options={[
                  ...[10, 25, 50, 100, 250, 500].map(v => ({ value: String(v), label: f.num(v) })),
                  { value: CUSTOM, label: s.petition.thresholdCustom },
                ]}
              />
            </div>
            {threshold === CUSTOM && (
              <label className="block">
                <span className="mb-1 block text-sm text-ink-soft">{s.petition.thresholdCustomLabel}</span>
                <input
                  inputMode="numeric" autoComplete="off" autoFocus
                  value={custom} onChange={e => setCustom(e.target.value)}
                  className={`${cls} w-40`} placeholder={f.num(75)}
                />
              </label>
            )}
          </div>
          {/* The value the server reads. The dropdown does not carry `name`,
              because when "my own number" is chosen the sentinel is not the
              answer and posting it would be posting a word where the schema
              wants an integer. */}
          <input type="hidden" name="threshold" value={want} />
          {threshold === CUSTOM && !valid && (
            <p className="mt-2 mb-0 text-sm text-brand">{s.petition.thresholdRange}</p>
          )}
        </Field>

        {whereError && (
          <p className="border border-brand bg-brand-tint px-4 py-3 text-sm">{s.form.pickDistrict}</p>
        )}
        {!whereError && res && !res.ok && (
          <p className="border border-brand bg-brand-tint px-4 py-3 text-sm">{res.message}</p>
        )}

        <button type="submit" disabled={pending || !to || !valid}
                className="bg-brand px-6 py-3 font-medium text-white transition hover:bg-brand-deep disabled:opacity-50">
          {pending ? s.petition.starting : s.petition.start}
        </button>
      </form>
    </main>
  )
}

/** The sentinel for "let me type a number". Never posted; see the hidden input. */
const CUSTOM = '_custom'

/** Bangla numerals to Latin, plus the separators people type between them. */
const digits = (v: string): string =>
  v.replace(/[\u09e6-\u09ef]/g, d => String(d.charCodeAt(0) - 0x09e6)).replace(/[,\s]/g, '').trim()

const cls ='w-full border border-line bg-paper px-3 py-2.5 outline-none transition placeholder:text-ink-mute focus:border-brand'

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <fieldset>
      <legend className="text-lg font-semibold tracking-tight">{label}</legend>
      {hint && <p className="mt-1.5 mb-4 text-sm text-ink-mute">{hint}</p>}
      <div className={hint ? '' : 'mt-4'}>{children}</div>
    </fieldset>
  )
}
