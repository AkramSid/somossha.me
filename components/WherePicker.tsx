'use client'

import { useMemo, useState } from 'react'
import { pick, strings, type Lang } from '@/lib/i18n'
import { DIVISIONS, districtsIn, type DivisionId } from '@/lib/registry/geography'
import { upazilaById, upazilasIn } from '@/lib/registry/upazilas'

/**
 * Division, district, upazila. One component, because there are three forms
 * asking the same question and they were drifting: the report form remounted
 * its district select with a key, the petition form held the value in state,
 * and the served form did neither, so the same question behaved three ways.
 *
 * The upazila is a select now rather than a text box. A registry exists (see
 * lib/registry/upazilas.ts), and while it did not, "Sarail", "sarail" and
 * "সরাইল" were three different places to every aggregate on the site.
 *
 * LEGACY VALUES. Rows filed before the registry hold free text. When one is
 * passed in it is offered as an extra option, selected, so opening an old
 * petition does not silently move it somewhere else. It is the only value in
 * the list that is not an id, and it is preserved exactly as filed.
 */
export default function WherePicker({
  lang, division: divisionIn, district: districtIn, upazila: upazilaIn,
  selectClass, required = true,
}: {
  lang: Lang
  division?: string
  district?: string
  upazila?: string | null
  selectClass: string
  required?: boolean
}) {
  const s = strings(lang)

  const firstDivision = (DIVISIONS.find(d => d.id === divisionIn)?.id ?? DIVISIONS[0].id) as DivisionId
  const [division, setDivision] = useState<DivisionId>(firstDivision)

  const districts = useMemo(() => districtsIn(division), [division])
  const [district, setDistrict] = useState<string>(
    districts.some(d => d.id === districtIn) ? String(districtIn) : districts[0].id,
  )
  // A division change can strand the district on a list it is no longer part of.
  const activeDistrict = districts.some(d => d.id === district) ? district : districts[0].id

  const list = useMemo(() => upazilasIn(activeDistrict), [activeDistrict])
  const [upazila, setUpazila] = useState<string>(upazilaIn ?? '')
  // Only meaningful while the district it belongs to is the one on screen.
  const active = list.some(u => u.id === upazila) ? upazila : ''
  const legacy = upazilaIn && !upazilaById(upazilaIn) ? upazilaIn : null

  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <select
        name="division" value={division} required={required} className={selectClass}
        onChange={e => {
          setDivision(e.target.value as DivisionId)
          const next = districtsIn(e.target.value as DivisionId)[0]
          setDistrict(next.id)
          setUpazila('')
        }}
      >
        {DIVISIONS.map(d => <option key={d.id} value={d.id}>{pick(d, lang)}</option>)}
      </select>

      <select
        name="district" value={activeDistrict} required={required} className={selectClass}
        onChange={e => { setDistrict(e.target.value); setUpazila('') }}
      >
        {districts.map(d => <option key={d.id} value={d.id}>{pick(d, lang)}</option>)}
      </select>

      <select
        name="upazila" value={legacy && !active ? legacy : active} className={selectClass}
        onChange={e => setUpazila(e.target.value)}
      >
        <option value="">{s.form.upazila}</option>
        {legacy && <option value={legacy}>{legacy}</option>}
        {list.map(u => (
          <option key={u.id} value={u.id}>
            {lang === 'bn' ? u.bn : u.en}{u.kind === 'thana' ? (lang === 'bn' ? ' থানা' : ' Thana') : ''}
          </option>
        ))}
      </select>
    </div>
  )
}
