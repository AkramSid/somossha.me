/**
 * Fetches the live English pages and reports any Bangla still rendering.
 *
 * The dictionary check (i18n-check) proves the strings in lib/i18n.ts are
 * translated. It cannot see a component that hardcodes Bangla in JSX, or one
 * that prints the wrong side of a `lang === 'bn' ? a : b`. Only looking at the
 * rendered page catches those, which is how every instance so far was found.
 *
 * Run against production:  node scripts/en-scan.mjs
 */
const BASE = process.argv[2] ?? 'https://somossha.me'
const PAGES = ['', '/report', '/explore', '/offices', '/petition', '/petition/new', '/track', '/suggest']

// The logotype and the language switcher are Bangla on purpose.
const ALLOWED = ['সমস্যা', 'স্যা', 'বাংলা', 'সমাধান', 'সব', 'সমস্যাই', 'সমস্যার', 'মা', 'ধা', 'ন', 'স', 'ম', 'ব', 'র', 'ই']

let bad = 0
for (const page of PAGES) {
  const res = await fetch(`${BASE}/en${page}?cb=${Math.random()}`)
  let t = await res.text()
  t = t.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '')
  t = t.replace(/<[^>]+>/g, ' ')
  for (const a of ALLOWED) t = t.split(a).join(' ')
  const runs = [...t.matchAll(/[ঀ-৿]{2,}/g)].map(m => m[0])
  const uniq = [...new Set(runs)]
  if (uniq.length) {
    bad += uniq.length
    console.log(`  ${(`/en${page}`).padEnd(20)} ${uniq.length} Bangla run(s): ${uniq.slice(0, 6).join(' | ')}`)
  } else {
    console.log(`  ${(`/en${page}`).padEnd(20)} clean`)
  }
}
process.exit(bad ? 1 : 0)
