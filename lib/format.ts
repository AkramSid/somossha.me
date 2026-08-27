const BN_DIGITS = ['০','১','২','৩','৪','৫','৬','৭','৮','৯']

export const toBn = (n: number | string): string =>
  String(n).replace(/\d/g, d => BN_DIGITS[+d])

/** Group digits in the South Asian pattern: 12,34,567 not 1,234,567. */
function lakhGroup(n: number): string {
  const s = Math.round(n).toString()
  if (s.length <= 3) return s
  const head = s.slice(0, -3)
  const tail = s.slice(-3)
  return head.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + tail
}

/** Taka on the Bengali scale. কোটি above 1e7, লক্ষ above 1e5. */
export function taka(n: number): string {
  if (n >= 1e7) return `${toBn(trim(n / 1e7))} কোটি`
  if (n >= 1e5) return `${toBn(trim(n / 1e5))} লক্ষ`
  return toBn(lakhGroup(n))
}

export function days(n: number): string {
  if (n >= 1e7) return `${toBn(trim(n / 1e7))} কোটি`
  if (n >= 1e5) return `${toBn(trim(n / 1e5))} লক্ষ`
  if (n >= 1e3) return `${toBn(trim(n / 1e3))} হাজার`
  return toBn(n)
}

export const people = days   // same scale words, different noun at the call site

/** Two decimals, but no trailing zeros: ১২.৫০ reads worse than ১২.৫. */
function trim(v: number): string {
  return v.toFixed(2).replace(/\.?0+$/, '')
}

export const pct = (v: number): string => `${toBn(Math.round(v * 100))}%`

const BN_MONTHS = [
  'জানুয়ারি','ফেব্রুয়ারি','মার্চ','এপ্রিল','মে','জুন',
  'জুলাই','আগস্ট','সেপ্টেম্বর','অক্টোবর','নভেম্বর','ডিসেম্বর',
]

/** ISO date → "১৫ আগস্ট ২০২৬". Parsed as UTC so the rendered day cannot shift
 *  between the server's timezone and the reader's. */
export function bnDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`)
  if (Number.isNaN(d.getTime())) return toBn(iso)
  return `${toBn(d.getUTCDate())} ${BN_MONTHS[d.getUTCMonth()]} ${toBn(d.getUTCFullYear())}`
}

export function daysSince(iso: string): number {
  const d = new Date(`${iso}T00:00:00Z`).getTime()
  if (Number.isNaN(d)) return 0
  return Math.max(0, Math.floor((Date.now() - d) / 86_400_000))
}

// ---------------------------------------------------------------------------
// Language-aware formatting.
//
// The English page must not print Bengali numerals, and it must not print লক্ষ
// and কোটি either. Those are not translations of "lakh" and "crore" so much as a
// different way of grouping digits, and an English reader who does not know the
// system reads ৳1.2 crore as a smaller number than it is. English gets the
// South Asian grouping (12,34,567) which is still correct locally, with crore
// and lakh spelled out only where the figure is large enough to need it.
// ---------------------------------------------------------------------------

import type { Lang } from './i18n'

const EN_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

function takaEn(n: number): string {
  if (n >= 1e7) return `${(n / 1e7).toFixed(2).replace(/\.?0+$/, '')} crore`
  if (n >= 1e5) return `${(n / 1e5).toFixed(2).replace(/\.?0+$/, '')} lakh`
  return lakhGroup(n)
}

function countEn(n: number): string {
  if (n >= 1e7) return `${(n / 1e7).toFixed(2).replace(/\.?0+$/, '')} crore`
  if (n >= 1e5) return `${(n / 1e5).toFixed(2).replace(/\.?0+$/, '')} lakh`
  if (n >= 1e3) return `${(n / 1e3).toFixed(1).replace(/\.?0+$/, '')}k`
  return String(n)
}

function dateEn(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`)
  if (Number.isNaN(d.getTime())) return iso
  return `${d.getUTCDate()} ${EN_MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`
}

/**
 * "এইমাত্র", "৭ মিনিট আগে", "৩ ঘণ্টা আগে", then the date.
 *
 * Takes a timestamp, not a date: this is for the live feed, where the whole
 * point is that the last entry arrived minutes ago. Anything past a day falls
 * back to the plain date, because "৪৭ ঘণ্টা আগে" is arithmetic, not a time.
 */
export function ago(iso: string, lang: Lang): string {
  const t = new Date(iso).getTime()
  if (Number.isNaN(t)) return ''
  const mins = Math.floor((Date.now() - t) / 60_000)
  const n = (v: number) => (lang === 'bn' ? toBn(v) : String(v))
  if (mins < 1)  return lang === 'bn' ? 'এইমাত্র' : 'just now'
  if (mins < 60) return lang === 'bn' ? `${n(mins)} মিনিট আগে` : `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24)  return lang === 'bn' ? `${n(hrs)} ঘণ্টা আগে` : `${hrs}h ago`
  const iso10 = iso.slice(0, 10)
  return lang === 'bn' ? bnDate(iso10) : dateEn(iso10)
}

export type Fmt = {
  taka: (n: number) => string
  days: (n: number) => string
  people: (n: number) => string
  num: (n: number | string) => string
  date: (iso: string) => string
  /** Currency prefix: ৳ reads as decoration to someone who cannot place it. */
  cur: string
}

export function fmt(lang: Lang): Fmt {
  return lang === 'bn'
    ? { taka, days, people, num: toBn, date: bnDate, cur: '৳' }
    : { taka: takaEn, days: countEn, people: countEn, num: String, date: dateEn, cur: 'BDT ' }
}
