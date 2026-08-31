'use client'

import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { PickerReport } from '@/lib/db'
import { fmt } from '@/lib/format'
import { pick, strings, type Lang } from '@/lib/i18n'
import { categoryById } from '@/lib/registry/categories'
import { districtById } from '@/lib/registry/geography'
import { upazilaLabel } from '@/lib/registry/upazilas'
import { officeById } from '@/lib/registry/offices'

/**
 * Choose the complaint a petition starts from, by typing.
 *
 * The native `<select>` it replaces could only be scrolled, which is fine for
 * five complaints and useless past fifty. Worse, **it could not be searched by
 * the one thing people actually hold**: the complaint number. Someone who has
 * filed a complaint has a six-character id written down or in an email, and the
 * whole point of that id is to be quoted back. Matching it is the first thing
 * this does.
 *
 * The id match is exact-prefix and ranked above everything else, so typing
 * `c861` puts that complaint at the top even if the characters also appear in
 * some other complaint's subject.
 *
 * The chosen id leaves in a hidden input under the same field name, so the
 * server action reads it exactly as it read the select.
 */
export default function ReportPicker({
  reports, value, onChange, lang,
}: {
  reports: PickerReport[]
  value: string
  onChange: (id: string) => void
  lang: Lang
}) {
  const s = strings(lang)
  const f = fmt(lang)
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const boxRef = useRef<HTMLDivElement>(null)
  const listId = useId()

  const chosen = useMemo(() => reports.find(r => r.id === value), [reports, value])

  const matches = useMemo(() => {
    const needle = q.trim().toLowerCase()
    if (!needle) return reports.slice(0, 40)
    const scored = reports.map(r => {
      const id = r.id.toLowerCase()
      // The id is what someone is holding, so it outranks a text hit anywhere
      // else. An exact id beats a prefix, which beats a subject or office match.
      const score =
        id === needle ? 100
        : id.startsWith(needle) ? 80
        : [
            r.subject,
            pick(officeById(r.officeId), lang),
            pick(districtById(r.districtId), lang),
            // Both scripts: a reader typing "Sarail" and one typing "সরাইল"
            // are looking for the same complaint.
            upazilaLabel(r.upazila, 'bn') ?? '',
            upazilaLabel(r.upazila, 'en') ?? '',
            ...r.categories.map(c => pick(categoryById(c), lang)),
          ].join(' ').toLowerCase().includes(needle) ? 10
        : 0
      return { r, score }
    })
    return scored.filter(x => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 40)
      .map(x => x.r)
  }, [q, reports, lang])

  // Close on an outside click. Escape is handled on the input itself, because a
  // document-level Escape here would also close any panel this sits inside.
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  const choose = (id: string) => {
    onChange(id)
    setQ('')
    setOpen(false)
  }

  return (
    <div ref={boxRef} className="relative max-w-2xl">
      <input type="hidden" name="reportId" value={value} />

      {chosen ? (
        <div className="rounded-surface flex flex-wrap items-center gap-x-3 gap-y-2 border border-brand bg-brand-tint px-4 py-3">
          <span className="font-mono text-sm font-semibold text-brand">{chosen.id}</span>
          <span className="min-w-0 flex-1 text-sm text-ink">{chosen.subject}</span>
          <button
            type="button"
            onClick={() => { onChange(''); setQ(''); setOpen(true) }}
            className="rounded-surface shrink-0 border border-brand/40 bg-paper px-3 py-1 text-xs font-medium text-brand transition hover:bg-brand hover:text-white"
          >
            {s.petition.changeReport}
          </button>
        </div>
      ) : (
        <>
          <label className="relative block">
            <span className="sr-only">{s.petition.searchReport}</span>
            <svg
              viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.8}
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-mute"
            >
              <circle cx="9" cy="9" r="6" />
              <path d="m17 17-3.4-3.4" strokeLinecap="round" />
            </svg>
            <input
              type="text"
              value={q}
              onChange={e => { setQ(e.target.value); setOpen(true) }}
              onFocus={() => setOpen(true)}
              onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false) } }}
              placeholder={s.petition.searchReportHint}
              autoComplete="off"
              role="combobox"
              aria-expanded={open}
              aria-controls={listId}
              className="rounded-surface w-full border border-line bg-paper py-2.5 pr-3 pl-9 text-ink outline-none transition placeholder:text-ink-mute focus:border-brand"
            />
          </label>

          {open && (
            <ul
              id={listId}
              role="listbox"
              className="rounded-surface absolute z-20 mt-1.5 max-h-72 w-full overflow-y-auto border border-line bg-paper py-1 shadow-lg"
            >
              <li>
                <button
                  type="button"
                  onClick={() => choose('')}
                  className="block w-full px-4 py-2.5 text-left text-sm text-ink-soft transition hover:bg-brand-tint hover:text-brand"
                >
                  {s.petition.noReport}
                </button>
              </li>
              {matches.length === 0 && (
                <li className="px-4 py-3 text-sm text-ink-mute">{s.petition.noReportMatch}</li>
              )}
              {matches.map(r => (
                <li key={r.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={r.id === value}
                    onClick={() => choose(r.id)}
                    className="block w-full border-t border-line/60 px-4 py-2.5 text-left transition first:border-t-0 hover:bg-brand-tint"
                  >
                    <span className="flex flex-wrap items-baseline gap-x-2">
                      <span className="font-mono text-xs font-semibold text-brand">{r.id}</span>
                      <span className="min-w-0 flex-1 text-sm text-ink">{r.subject}</span>
                    </span>
                    <span className="mt-0.5 block text-xs text-ink-mute">
                      {[pick(officeById(r.officeId), lang), pick(districtById(r.districtId), lang)]
                        .filter(Boolean).join(' · ')}
                      {r.confirms > 0 && ` · ${s.petition.backers(f.num(r.confirms))}`}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}
