const BN_DIGITS = ['০','১','২','৩','৪','৫','৬','৭','৮','৯']

export const toBn = (n: number | string): string =>
  String(n).replace(/\d/g, d => BN_DIGITS[+d])

/** Taka in Bengali scale: কোটি above 1e7, লক্ষ above 1e5, else plain. */
export function taka(n: number): string {
  if (n >= 1e7) return `${toBn((n / 1e7).toFixed(2))} কোটি`
  if (n >= 1e5) return `${toBn((n / 1e5).toFixed(2))} লক্ষ`
  return toBn(n.toLocaleString('en-US'))
}

export function days(n: number): string {
  if (n >= 1e5) return `${toBn((n / 1e5).toFixed(2))} লক্ষ`
  if (n >= 1e3) return `${toBn((n / 1e3).toFixed(1))} হাজার`
  return toBn(n)
}
