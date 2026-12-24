'use client'

import { useMemo, useState } from 'react'
import Dropdown from '@/components/Dropdown'
import { pick, strings, type Lang } from '@/lib/i18n'
import { DISTRICTS, DIVISIONS, districtById, districtsIn, type DivisionId } from '@/lib/registry/geography'
import { upazilaById, upazilasIn } from '@/lib/registry/upazilas'

/**
 * Division, district, upazila, thana. One component, because there are three
 * forms asking the same question and they were drifting: the report form
 * remounted its district select with a key, the petition form held the value
 * in state, and the served form did neither, so the same question behaved
 * three ways.
 *
 * The upazila is a list now rather than a text box. A registry exists (see
 * lib/registry/upazilas.ts), and while it did not, "Sarail", "sarail" and
 * "সরাইল" were three different places to every aggregate on the site.
 *
 * UPAZILA AND THANA ARE TWO FIELDS, not one list. They were one, and the
 * combined list read as a hierarchy it is not: Savar and Dhanmondi sat in the
 * same column as if a thana were something inside an upazila. They are peers,
 * the rural and the metropolitan name for the same tier, and a place is one or
 * the other. Splitting them says so on the form. Picking in either clears the
 * other, because there is one place being named here, and only one value is
 * stored.
 *
 * The thana field appears only where thanas exist, which today is Dhaka alone
 * (see the METROPOLITAN THANAS note in the registry). Sixty-three districts do
 * not get an empty box to wonder about.
 *
 * NOTHING IS PRESELECTED. Division and district used to open on the first row,
 * which is Dhaka, so a reporter in Kurigram who scrolled past the field filed
 * against Dhaka and never knew. Both start empty, the forms refuse to submit
 * without a district, and the server's enum rejects an empty one.
 *
 * THE DISTRICT ALONE IS ENOUGH. Until a division is chosen the district field
 * lists all sixty-four, and choosing one fills in its division. People know
 * their zila; which division it sits in is the site's business to know.
 *
 * LEGACY VALUES. Rows filed before the registry hold free text. When one is
 * passed in it is offered as an extra option on the upazila field, selected,
 * so opening an old petition does not silently move it somewhere else. It is
 * the only value in the list that is not an id, and it is preserved exactly as
 * filed.
 */
export default function WherePicker({
  lang, division: divisionIn, district: districtIn, upazila: upazilaIn, selectClass,
}: {
  lang: Lang
  division?: string
  district?: string
  upazila?: string | null
  selectClass: string
}) {
  const s = strings(lang)

  // A prefilled district decides its own division, so the two cannot disagree.
  const given = districtIn ? districtById(districtIn) : undefined
  const [division, setDivision] = useState<DivisionId | ''>(
    given?.division ?? DIVISIONS.find(d => d.id === divisionIn)?.id ?? '',
  )
  const [district, setDistrict] = useState<string>(given?.id ?? '')

  const districts = useMemo(() => (division ? districtsIn(division) : DISTRICTS), [division])

  const list = useMemo(() => (district ? upazilasIn(district) : []), [district])
  const upazilas = useMemo(() => list.filter(u => u.kind !== 'thana'), [list])
  const thanas = useMemo(() => list.filter(u => u.kind === 'thana'), [list])

  // One stored place, shown in whichever of the two fields it belongs to.
  const [place, setPlace] = useState<string>(upazilaIn ?? '')
  // Only meaningful while the district it belongs to is the one on screen.
  const active = list.some(u => u.id === place) ? place : ''
  const legacy = upazilaIn && !upazilaById(upazilaIn) ? upazilaIn : null
  const stored = legacy && !active ? legacy : active
  const kind = upazilaById(active)?.kind

  const label = (id: string) => {
    const u = upazilaById(id)
    return u ? (lang === 'bn' ? u.bn : u.en) : id
  }
  // Both scripts go in the keywords, so the search field inside the dropdown
  // finds নরসিংদী from "narsingdi" and back again. The label stays in one
  // language: a row reading "সাভার Savar" is a field that cannot decide.
  const opts = (of: typeof list) =>
    of.map(u => ({ value: u.id, label: label(u.id), keywords: `${u.bn} ${u.en}` }))

  // Three fields or four, and the row has to divide evenly either way. At a
  // fixed three columns the thana field dropped onto a second row on its own,
  // a single box under three, which read as a different question rather than
  // the fourth part of this one.
  const cols = thanas.length > 0 ? 'sm:grid-cols-2 lg:grid-cols-4' : 'sm:grid-cols-3'

  return (
    <div className={`grid gap-3 ${cols}`}>
      {/* Division and district both carried the label "কোথায়?", so a screen
          reader announced the same question twice and, in Dhaka, twice over
          the same word. Each field names its own tier. */}
      <Dropdown
        name="division" value={division} className={selectClass} label={s.explore.thDivision}
        placeholder={s.explore.thDivision}
        options={DIVISIONS.map(d => ({ value: d.id, label: pick(d, lang), keywords: `${d.bn} ${d.en}` }))}
        onChange={v => {
          setDivision(v as DivisionId | '')
          setDistrict('')
          setPlace('')
        }}
      />

      <Dropdown
        name="district" value={district} className={selectClass} label={s.explore.thDistrict}
        placeholder={s.explore.thDistrict}
        options={districts.map(d => ({ value: d.id, label: pick(d, lang), keywords: `${d.bn} ${d.en}` }))}
        onChange={v => {
          setDistrict(v)
          const d = districtById(v)
          if (d) setDivision(d.division)
          setPlace('')
        }}
      />

      {/* One hidden field, because the database stores one place. Whichever of
          the two was answered last is the one that is filed. */}
      <input type="hidden" name="upazila" value={stored} />

      <Dropdown
        value={kind === 'thana' ? '' : stored}
        placeholder={s.form.upazila}
        className={selectClass}
        label={s.form.upazila}
        options={legacy ? [{ value: legacy, label: legacy }, ...opts(upazilas)] : opts(upazilas)}
        searchPlaceholder={s.grid.search}
        noMatchLabel={s.grid.noMatch}
        onChange={setPlace}
      />

      {thanas.length > 0 && (
        <Dropdown
          value={kind === 'thana' ? stored : ''}
          placeholder={s.form.thana}
          className={selectClass}
          label={s.form.thana}
          options={opts(thanas)}
          searchPlaceholder={s.grid.search}
          noMatchLabel={s.grid.noMatch}
          onChange={setPlace}
        />
      )}
    </div>
  )
}
