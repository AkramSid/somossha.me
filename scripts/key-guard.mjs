/**
 * Fails if the free-tier AI key, or the module that uses it, ever reaches the app.
 *
 * GEMINI_KEY_PUBLIC_DOCS_ONLY talks to a tier whose published terms say the
 * content is used to improve Google's products. That is fine for a ministry PDF
 * and a betrayal of /privacy for anything a citizen typed. The distinction cannot
 * live in somebody's memory, because the failure is silent: the code works, the
 * complaint is analysed, and nobody finds out until it is far too late for the
 * person who filed it.
 *
 * So it is checked, the way lib/i18n.ts is checked for Bangla leaking into English
 * and the overcharge rule is enforced in both Zod and Postgres. Same instinct: the
 * rule that must not break gets a second enforcement that does not depend on care.
 *
 * Run:  npm run guard        (and it runs inside npm run verify)
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { resolve, dirname, relative, extname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DIRS = ['app', 'lib', 'components']
const EXT = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs'])

/** Patterns that must never appear in runtime code, with why. */
const FORBIDDEN = [
  [/GEMINI_KEY_PUBLIC_DOCS_ONLY/, 'free-tier key: its terms permit training on the input'],
  [/scripts\/ai\.mjs/, 'scripts/ai.mjs is the free-tier client and is offline-only'],
  [/from\s+['"].*scripts\/ai['"]/, 'scripts/ai.mjs is the free-tier client and is offline-only'],
]

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name.startsWith('.')) continue
    const path = resolve(dir, name)
    if (statSync(path).isDirectory()) walk(path, out)
    else if (EXT.has(extname(name))) out.push(path)
  }
  return out
}

let bad = 0
for (const d of DIRS) {
  let files
  try { files = walk(resolve(ROOT, d)) } catch { continue }
  for (const path of files) {
    const text = readFileSync(path, 'utf8')
    for (const [re, why] of FORBIDDEN) {
      if (!re.test(text)) continue
      bad++
      const line = text.split('\n').findIndex(l => re.test(l)) + 1
      console.error(`  ${relative(ROOT, path)}:${line}  ${why}`)
    }
  }
}

if (bad) {
  console.error(`\n${bad} violation(s). The free tier must never see citizen data.`)
  console.error('Runtime AI belongs on a model we host ourselves. See scripts/ai.mjs.')
  process.exit(1)
}
console.log(`  key-guard clean (${DIRS.join(', ')})`)
