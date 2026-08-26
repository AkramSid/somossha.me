/**
 * Fails when an English string still contains Bengali characters.
 *
 * The type system already guarantees `en` has every key `bn` has. It cannot
 * guarantee anyone translated the VALUES, and a copy-paste that duplicates a
 * Bangla block into the English object type-checks perfectly while shipping a
 * half-Bangla English page. Two scripts is exactly the situation where a cheap
 * codepoint scan catches what the compiler cannot.
 */
import { readFileSync } from 'node:fs'

const src = readFileSync(new URL('../lib/i18n.ts', import.meta.url), 'utf8')
const start = src.indexOf('const en: typeof bn = {')
if (start < 0) { console.error('could not locate the en dictionary'); process.exit(1) }
const end = src.indexOf('\nconst DICT', start)
const block = src.slice(start, end < 0 ? src.length : end)

const BENGALI = /[ঀ-৿]/
/** Keys that are Bangla on the English page ON PURPOSE: the language switcher
 *  has to be labelled in the language it switches TO. */
const ALLOWED = new Set(['switchTo'])
const bad = []
block.split('\n').forEach((line, i) => {
  const t = line.trim()
  if (t.startsWith('//') || t.startsWith('*') || t.startsWith('/*')) return
  // Only the string literals on the right of a key, so Bangla in a comment is fine.
  const m = t.match(/^([\w]+):\s*(.+)$/)
  if (!m) return
  if (ALLOWED.has(m[1])) return
  if (BENGALI.test(m[2])) bad.push({ line: i + 1, key: m[1], text: m[2].slice(0, 74) })
})

if (bad.length) {
  console.error(`\n  ${bad.length} English string(s) still contain Bangla:\n`)
  for (const b of bad) console.error(`    ${String(b.line).padStart(4)}  ${b.key}: ${b.text}`)
  console.error('')
  process.exit(1)
}
console.log('  i18n: every English value is free of Bangla characters')
