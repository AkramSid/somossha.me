/**
 * US number/date formatting: plain digits, dollar grouping, no lakh/crore.
 *
 * Sibling of `lib/format.ts` for the same reason `lib/us-i18n.ts` is a sibling
 * of `lib/i18n.ts`: BD's formatter is keyed to `Lang` ('bn'|'en') and to
 * Bengali/South-Asian digit grouping, neither of which applies here.
 */

import type { UsLang } from './us-i18n'

const EN_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]
const ES_MONTHS = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
]

/** 1,234,567 — the Western thousands grouping, unlike BD's lakh grouping. */
function grouped(n: number): string {
  return Math.round(n).toLocaleString('en-US')
}

/** $1.2M / $340K past a threshold, plain grouped dollars below it. */
function dollars(n: number): string {
  if (n >= 1e9) return `${(n / 1e9).toFixed(2).replace(/\.?0+$/, '')}B`
  if (n >= 1e6) return `${(n / 1e6).toFixed(2).replace(/\.?0+$/, '')}M`
  if (n >= 1e3) return `${(n / 1e3).toFixed(1).replace(/\.?0+$/, '')}K`
  return grouped(n)
}

function count(n: number): string {
  if (n >= 1e6) return `${(n / 1e6).toFixed(2).replace(/\.?0+$/, '')}M`
  if (n >= 1e3) return `${(n / 1e3).toFixed(1).replace(/\.?0+$/, '')}K`
  return String(Math.round(n))
}

function dateFor(iso: string, lang: UsLang): string {
  const d = new Date(`${iso}T00:00:00Z`)
  if (Number.isNaN(d.getTime())) return iso
  const months = lang === 'es' ? ES_MONTHS : EN_MONTHS
  return lang === 'es'
    ? `${d.getUTCDate()} de ${months[d.getUTCMonth()]} de ${d.getUTCFullYear()}`
    : `${months[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`
}

/** "just now", "7m ago", "3h ago", then the date. Mirrors `ago()` in
 *  `lib/format.ts` but in Eastern time and without Bengali numerals. */
export function ago(iso: string, lang: UsLang): string {
  const t = new Date(iso).getTime()
  if (Number.isNaN(t)) return ''
  const mins = Math.floor((Date.now() - t) / 60_000)
  if (mins < 1) return lang === 'es' ? 'justo ahora' : 'just now'
  if (mins < 60) return lang === 'es' ? `hace ${mins} min` : `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return lang === 'es' ? `hace ${hrs} h` : `${hrs}h ago`
  return dateFor(iso.slice(0, 10), lang)
}

export type UsFmt = {
  dollars: (n: number) => string
  count: (n: number | string) => string
  date: (iso: string) => string
  /** Currency prefix, placed before the figure like BD's `৳`/`BDT `. */
  cur: string
}

export function fmt(lang: UsLang): UsFmt {
  return {
    dollars,
    count: n => (typeof n === 'number' ? count(n) : String(n)),
    date: iso => dateFor(iso, lang),
    cur: '$',
  }
}
