'use client'

import Link from 'next/link'
import { useActionState, useMemo, useState } from 'react'
import { startPetition, type NewResult } from '@/app/[lang]/petition/actions'
import type { PickerReport } from '@/lib/db'
import { fmt } from '@/lib/format'
import { path, pick, strings, type Lang } from '@/lib/i18n'
import { categoryById } from '@/lib/registry/categories'
import { DIVISIONS, districtById, districtsIn, type DivisionId } from '@/lib/registry/geography'
import { BRANCHES, COMMON_OFFICES, OFFICES, nextAuthority, officeById } from '@/lib/registry/offices'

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
  const [res, action, pending] = useActionState<NewResult | null, FormData>(startPetition, null)
  const s = strings(lang)
  const f = fmt(lang)

  const [reportId, setReportId] = useState('')
  const [division, setDivision] = useState<DivisionId>('dhaka')
  const [district, setDistrict] = useState('dhaka')
  const [officeId, setOfficeId] = useState('up_chairman')
  const [upazila, setUpazila] = useState('')
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')

  const districts = useMemo(() => districtsIn(division), [division])
  const to = useMemo(() => nextAuthority(officeId), [officeId])
  const source = useMemo(() => reports.find(r => r.id === reportId), [reports, reportId])

  /** Pull everything the report already knows into the form. */
  function importFrom(id: string) {
    setReportId(id)
    const r = reports.find(x => x.id === id)
    if (!r) return
    setDivision(r.divisionId as DivisionId)
    setDistrict(r.districtId)
    setOfficeId(r.officeId)
    setUpazila(r.upazila ?? '')
    setTitle(r.subject)
    // A seeded body, not a finished one. The volunteer still has to say what
    // they are asking for, which is the part no report contains.
    const where = [r.upazila, pick(districtById(r.districtId), lang)].filter(Boolean).join(', ')
    setBody(lang === 'bn'
      ? `${pick(officeById(r.officeId), lang)} (${where}) সম্পর্কে রিপোর্ট ${r.id}:\n${r.subject}\n\nএকই সমস্যায় আরও অনেকে ভুগছেন। আমরা কর্তৃপক্ষের কাছে অনুরোধ করছি যে, `
      : `Concerning ${pick(officeById(r.officeId), lang)} (${where}), report ${r.id}:\n${r.subject}\n\nOthers face the same problem. We ask the authority to `)
  }

  if (res?.ok) {
    return (
      <main className="mx-auto max-w-2xl px-5 py-20">
        <h1 className="text-3xl">{s.petition.startedTitle}</h1>
        <p className="mt-4 text-ink-soft">{s.petition.startedNote}</p>
        <Link href={path(lang, `/petition/${res.id}`)}
              className="mt-6 inline-block rounded-md bg-brand px-5 py-3 font-medium text-white transition hover:bg-brand-deep">
          {s.petition.viewPetition}
        </Link>
      </main>
    )
  }

  return (
    <main className="mx-auto max-w-3xl px-5 py-14 sm:px-6">
      <h1 className="text-3xl">{s.petition.newTitle}</h1>
      <p className="mt-3 max-w-2xl text-ink-soft">{s.petition.lead}</p>

      <div className="mt-5 rounded-lg border border-brand/30 bg-brand-tint px-5 py-4">
        <p className="mb-0 text-sm leading-relaxed text-ink-soft">
          <strong className="text-brand">{s.petition.behalfTitle}</strong> {s.petition.behalfNote}
        </p>
      </div>

      <form action={action} className="mt-10 space-y-12">
        <Field label={s.petition.fromReport} hint={s.petition.fromReportHint}>
          <select
            name="reportId"
            value={reportId}
            onChange={e => importFrom(e.target.value)}
            className={`${cls} max-w-2xl`}
          >
            <option value="">{s.petition.noReport}</option>
            {reports.map(r => (
              <option key={r.id} value={r.id}>
                {r.id} · {r.subject.slice(0, 70)}
              </option>
            ))}
          </select>

          {source && (
            <div className="mt-4 rounded-lg border border-line bg-paper-dim p-5">
              <p className="mb-3 text-sm font-medium text-ink">{s.petition.imported}</p>
              <ul className="mb-3 flex flex-wrap gap-2">
                {source.categories.map(c => (
                  <li key={c} className="rounded-full border border-line bg-paper px-3 py-1 text-xs text-ink-soft">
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
          <select name="officeId" required value={officeId}
                  onChange={e => setOfficeId(e.target.value)} className={cls}>
            <optgroup label={s.form.officeCommon}>
              {COMMON_OFFICES.map(id => <option key={id} value={id}>{pick(officeById(id), lang)}</option>)}
            </optgroup>
            {BRANCHES.map(b => (
              <optgroup key={b.id} label={pick(b, lang)}>
                {OFFICES.filter(o => o.branch === b.id).map(o => (
                  <option key={o.id} value={o.id}>{pick(o, lang)}</option>
                ))}
              </optgroup>
            ))}
          </select>
          <div className="mt-3 rounded-md border border-brand/30 bg-brand-tint px-4 py-3 text-sm">
            {to
              ? <>{s.petition.willGoTo} <strong className="text-brand">{pick(to, lang)}</strong>{s.petition.willGoToSuffix}</>
              : <>{s.petition.noHigher}</>}
          </div>
        </Field>

        <Field label={s.petition.where}>
          <div className="grid gap-3 sm:grid-cols-3">
            <select name="division" value={division} required className={cls}
                    onChange={e => { setDivision(e.target.value as DivisionId); setDistrict(districtsIn(e.target.value as DivisionId)[0]?.id ?? '') }}>
              {DIVISIONS.map(d => <option key={d.id} value={d.id}>{pick(d, lang)}</option>)}
            </select>
            <select name="district" required value={district} className={cls}
                    onChange={e => setDistrict(e.target.value)}>
              {districts.map(d => <option key={d.id} value={d.id}>{pick(d, lang)}</option>)}
            </select>
            <input name="upazila" value={upazila} onChange={e => setUpazila(e.target.value)}
                   placeholder={s.form.upazila} maxLength={60} className={cls} />
          </div>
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

        <Field label={s.petition.thresholdQ} hint={s.petition.thresholdHint}>
          <select name="threshold" defaultValue="25" className={`${cls} max-w-48`}>
            {[10, 25, 50, 100, 250, 500].map(v => (
              <option key={v} value={v}>{f.num(v)}</option>
            ))}
          </select>
        </Field>

        {res && !res.ok && (
          <p className="rounded-md border border-brand bg-brand-tint px-4 py-3 text-sm">{res.message}</p>
        )}

        <button type="submit" disabled={pending || !to}
                className="rounded-md bg-brand px-6 py-3 font-medium text-white transition hover:bg-brand-deep disabled:opacity-50">
          {pending ? s.petition.starting : s.petition.start}
        </button>
      </form>
    </main>
  )
}

const cls = 'w-full rounded-md border border-line bg-paper px-3 py-2.5 outline-none transition placeholder:text-ink-mute focus:border-brand'

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <fieldset>
      <legend className="text-lg font-semibold tracking-tight">{label}</legend>
      {hint && <p className="mt-1.5 mb-4 text-sm text-ink-mute">{hint}</p>}
      <div className={hint ? '' : 'mt-4'}>{children}</div>
    </fieldset>
  )
}
