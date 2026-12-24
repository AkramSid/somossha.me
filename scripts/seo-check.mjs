/**
 * Does every page in the sitemap say it is itself?
 *
 *   npm run seo                                 the live site
 *   npm run seo -- http://localhost:3111        a local build
 *
 * For months every fee page carried the homepage's canonical and og:url, which
 * asks Google not to index it and makes a shared link preview as the front
 * page. Nothing failed, so this asks. Read only: it fetches HTML and runs no
 * page script, so it does not touch the visit counter.
 */
const SITE = 'https://somossha.me'
const base = (process.argv[2] ?? SITE).replace(/\/$/, '')
const xml = await (await fetch(`${base}/sitemap.xml`)).text()
const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1])
if (!urls.length) { console.error('sitemap is empty'); process.exit(1) }

const norm = u => decodeURI(u ?? '').replace(/\/$/, '')
const bad = []
const titles = new Map()
async function check(u) {
  const r = await fetch(base + u.slice(SITE.length))
  const h = await r.text()
  const canonical = h.match(/<link rel="canonical" href="([^"]+)"/)?.[1]
  const og = h.match(/<meta property="og:url" content="([^"]+)"/)?.[1]
  const image = /<meta property="og:image" /.test(h)
  if (r.status !== 200) bad.push(`${u}  answers ${r.status}`)
  if (norm(canonical) !== norm(u)) bad.push(`${u}  canonical is ${canonical}`)
  if (norm(og) !== norm(u)) bad.push(`${u}  og:url is ${og}`)
  if (!image) bad.push(`${u}  has no share image`)
  const t = h.match(/<title>([^<]*)/)?.[1]
  titles.set(t, [...(titles.get(t) ?? []), u])
}
for (let i = 0; i < urls.length; i += 8) await Promise.all(urls.slice(i, i + 8).map(check))
// A petition takes its report's title, so a shared one is worth reading, not failing on.
for (const [t, us] of titles) if (us.length > 1) console.log(`note, same title on ${us.join(' and ')}`)

console.log(`${urls.length} pages checked on ${base}`)
if (bad.length) { console.error(bad.join('\n')); process.exit(1) }
console.log('every page names itself')
