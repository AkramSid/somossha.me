'use client'

import { useMemo, useState } from 'react'
import Dropdown from '@/components/Dropdown'
import { strings, type UsLang } from '@/lib/us-i18n'
import { STATES, type StateId } from '@/lib/registry/us-geography'
import { countiesIn, type County } from '@/lib/registry/us-counties'

/**
 * State, county, city. Sibling of `WherePicker.tsx`: state takes division's
 * place, county takes district's, city takes upazila's — free text, not a
 * registry enum, same reasoning as upazila had before its own registry
 * existed (see ARCHITECTURE.md "US counties, the level below the state").
 *
 * Built on the shared `Dropdown` component directly rather than forked: its
 * only BD-coupled behaviour is a `strings(lang).grid.noMatch` fallback that
 * only fires when `noMatchLabel` is left unset, and every call site here
 * sets it explicitly.
 */
export default function UsWherePicker({
  lang, state: stateIn, county: countyIn, selectClass,
}: {
  lang: UsLang
  state?: string
  county?: string
  selectClass: string
}) {
  const s = strings(lang)

  const firstState = (STATES.find(d => d.id === stateIn)?.id ?? STATES[0].id) as StateId
  const [state, setState] = useState<StateId>(firstState)

  const counties = useMemo(() => countiesIn(state), [state])
  const [county, setCounty] = useState<string>(
    counties.some(c => c.id === countyIn) ? String(countyIn) : counties[0].id,
  )
  const activeCounty = counties.some(c => c.id === county) ? county : counties[0].id

  const opts = (of: readonly County[]) =>
    of.map(c => ({ value: c.id, label: c.name, keywords: c.city ?? '' }))

  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <Dropdown
        name="state" value={state} className={selectClass} label={s.form.stateLabel}
        options={STATES.map(d => ({ value: d.id, label: d.name, keywords: d.code }))}
        onChange={v => {
          setState(v as StateId)
          setCounty(countiesIn(v as StateId)[0].id)
        }}
      />

      <Dropdown
        name="county" value={activeCounty} className={selectClass} label={s.form.countyLabel}
        options={opts(counties)}
        searchPlaceholder={s.form.countySearch}
        noMatchLabel={s.form.noMatch}
        onChange={setCounty}
      />

      <input
        name="city"
        placeholder={s.form.cityLabel}
        maxLength={60}
        autoComplete="off"
        className={selectClass}
      />
    </div>
  )
}
