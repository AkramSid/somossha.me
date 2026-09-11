import type { MetadataRoute } from 'next'
import { fetchSitemapReports } from '@/lib/db'
import { fetchPetitions } from '@/lib/petitions'
import { CATEGORIES } from '@/lib/registry/categories'
import { SERVICES } from '@/lib/registry/charter'

const SITE = 'https://somossha.me'

/**
 * The sitemap, both languages.
 *
 * WHY IT IS BUILT FROM READS AND NOT A STATIC LIST. Every report and every
 * petition is a page, and a ledger whose entries are not crawlable is a ledger
 * nobody finds. A hand-kept list would be stale on the second complaint.
 *
 * WHAT IS DELIBERATELY ABSENT. The print routes, because they are the same
 * content as the page they belong to and a duplicate in an index helps nobody.
 * `/reply/[token]` above all: those URLs carry a bearer credential, and a
 * sitemap is the one file on the site whose entire purpose is to hand URLs to
 * strangers. `/track` and `/suggest` are forms with nothing to rank on.
 *
 * FAILS OPEN, unlike most reads here: if the database is unreachable the static
 * pages still ship. A sitemap missing its rows is a smaller harm than a build
 * that fails, and the readers here pay for a broken deploy in a way a crawler
 * does not.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [reports, petitions] = await Promise.all([fetchSitemapReports(), fetchPetitions(200)])

  // Both languages for everything. `alternates.languages` tells a crawler the
  // two are the same page in different languages rather than duplicates.
  const both = (p: string, lastModified?: string, priority = 0.5): MetadataRoute.Sitemap => {
    const bn = p === '/' ? `${SITE}/` : `${SITE}${p}`
    const en = p === '/' ? `${SITE}/en` : `${SITE}/en${p}`
    const languages = { 'bn-BD': bn, en }
    return [
      { url: bn, lastModified, priority, alternates: { languages } },
      { url: en, lastModified, priority, alternates: { languages } },
    ]
  }

  return [
    ...both('/', undefined, 1.0),
    ...both('/explore', undefined, 0.8),
    ...both('/transparency', undefined, 0.8),
    ...both('/offices', undefined, 0.8),
    ...both('/petition', undefined, 0.7),
    ...both('/served', undefined, 0.6),
    ...both('/report', undefined, 0.6),
    // The fee pages are the only part of the site built to be FOUND rather
    // than to be read by someone already here, so they are ranked high on
    // purpose. See lib/registry/charter.ts.
    ...both('/fee', undefined, 0.9),
    ...SERVICES.flatMap(v => both(`/fee/${v.id}`, undefined, 0.9)),
    ...both('/team', undefined, 0.4),
    ...both('/privacy', undefined, 0.4),
    ...both('/flagged', undefined, 0.3),
    ...CATEGORIES.flatMap(c => both(`/c/${c.id}`, undefined, 0.6)),
    ...reports.flatMap(r => both(`/r/${r.id}`, r.updated, 0.7)),
    ...petitions.flatMap(p => both(`/petition/${p.id}`, p.createdAt, 0.6)),
  ]
}
