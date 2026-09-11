/**
 * Every route outside app/[lang] must be exempted in proxy.ts.
 *
 * THE BUG THIS EXISTS TO CATCH HAS SHIPPED FOUR TIMES. proxy.ts rewrites any
 * extensionless path to /bn<path>, because that is how Bengali keeps the clean
 * URLs. A route that lives outside app/[lang] has no /bn form, so the rewrite
 * sends it somewhere that does not exist and it answers 404 while the handler
 * behind it is healthy. Nothing fails loudly: the build passes, the route is in
 * the manifest, and the only symptom is a number that stays at zero.
 *
 * /hit lost every visit. /data/<set> lost every extensionless export link.
 * /api/* would have had Resend and ZeptoMail disable the webhooks after enough
 * 404s. /step would have shown every reporter abandoning the form at the first
 * question, which is worse than no data because it reads as a finding.
 *
 * Each was found by asking the live site. This asks the source instead.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

const APP = new URL('../app/', import.meta.url).pathname
const PROXY = new URL('../proxy.ts', import.meta.url).pathname

// [lang] is the thing being rewritten TO. xtx is host-scoped: proxy.ts rewrites
// it on the admin host and 404s it on the public one, both on purpose.
const NOT_REWRITTEN = new Set(['[lang]', 'xtx'])

const src = readFileSync(PROXY, 'utf8')
const list = src.match(/const LANGUAGELESS = \[([^\]]*)\]/)
if (!list) {
  console.error('route-guard: proxy.ts has no LANGUAGELESS array.')
  console.error('If it was renamed, rename it here too, or this check silently passes forever.')
  process.exit(1)
}
const exempt = new Set([...list[1].matchAll(/'([^']+)'/g)].map(m => m[1]))

// A directory is a route if it or anything under it holds a route handler or a
// page. Metadata files (robots.ts, icon.png) are not directories and produce
// paths with an extension, which proxy.ts's matcher skips already.
const holdsRoute = dir =>
  readdirSync(dir).some(e => {
    const p = join(dir, e)
    if (statSync(p).isDirectory()) return holdsRoute(p)
    return e === 'route.ts' || e === 'route.tsx' || e === 'page.tsx'
  })

const missing = []
for (const entry of readdirSync(APP)) {
  const p = join(APP, entry)
  if (!statSync(p).isDirectory() || NOT_REWRITTEN.has(entry)) continue
  if (!holdsRoute(p)) continue
  if (!exempt.has(`/${entry}`)) missing.push(entry)
}

if (missing.length) {
  console.error('route-guard: these routes live outside app/[lang] and proxy.ts will')
  console.error('rewrite them to /bn/..., where they do not exist. They will answer 404:\n')
  for (const m of missing) console.error(`  app/${m}  ->  add '/${m}' to LANGUAGELESS in proxy.ts`)
  process.exit(1)
}

console.log(`route-guard: ${exempt.size} language-less routes, all exempted in proxy.ts.`)
