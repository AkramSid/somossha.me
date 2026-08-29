import { timingSafeEqual } from 'node:crypto'
import { fetchCategoryTotals, fetchDistrictTotals, fetchOfficeTotals, fetchPlaceRows } from '@/lib/db'
import { fetchAllPetitionTotals, fetchPetitions } from '@/lib/petitions'
import { absolute, csvName, toCsv, type Table } from '@/lib/cite'
import { isLang, strings, type Lang } from '@/lib/i18n'
import { categoryById } from '@/lib/registry/categories'
import { districtById, divisionById } from '@/lib/registry/geography'
import { officeById } from '@/lib/registry/offices'
import { cellValue, isLevel, parentName, placeUnits, type Level } from '@/lib/model/places'
import { INDEX_ROWS, band } from '@/lib/model/transparency'

/**
 * The ledger as spreadsheets: /data/<set>.csv
 *
 * NOT PUBLISHED. This used to be a link under every chart and is now behind a
 * key, because a bulk download is not the thing a reader of this site needs. The
 * person quoting a figure wants the figure and a sentence saying where it came
 * from, and both of those are on the page. What a whole-table download mostly
 * enables is a mirror: somebody else's copy of a ledger about live government
 * misconduct, no longer changing, no longer correctable, and no longer carrying
 * the guard that says an unmeasured place is not a place that scored zero. The
 * charts, the citation and the image export are the published surface.
 *
 * SO THE KEY IS FOR US. SOMOSSHA_EXPORT_KEY, in the environment and nowhere
 * else. With it absent the route is closed entirely rather than open, which is
 * the same fail-closed rule lib/model/contact.ts follows for the reporter
 * contact: a forgotten variable must never be the thing that publishes data.
 * A wrong or missing key gets a 404 and not a 403, because a 403 tells a
 * stranger that a door exists and is worth pushing on.
 *
 * THE COMPARISON IS CONSTANT-TIME. It costs nothing and removes the one attack
 * that a string compare here would leave open.
 *
 * WHY A ROUTE AND NOT A CLIENT DOWNLOAD. A CSV built in the browser needs the
 * whole table already in the page, and the pages that carry these charts do not
 * have it: the front page holds a donut of eight numbers, not the district
 * table behind it. It also has to stay server-side now that it is keyed.
 *
 * LIVE, LIKE EVERY OTHER FIGURE. Route handlers are not cached unless asked,
 * and lib/rest.ts reads `no-store`, so a download is a fresh read every time.
 * That is also why the retrieval date in the file header is not decoration: the
 * same URL genuinely returns a different file tomorrow.
 *
 * THE SETS ARE THE CHARTS. Each slug is the data behind one published figure,
 * so a reader who wants to check a chart gets exactly the chart, not a dump they
 * have to reconstruct it from. Nothing here can expose a report's contact
 * columns: every one of these readers goes through the same published
 * projections the pages use, under the anon grants.
 */

export const dynamic = 'force-dynamic'

const EXPORT_KEY = process.env.SOMOSSHA_EXPORT_KEY

/** The 404 a stranger gets, and the one a wrong key gets. Identical on purpose. */
const closed = () =>
  new Response('Not found.\n', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } })

function permitted(url: URL, req: Request): boolean {
  if (!EXPORT_KEY) return false
  const given = req.headers.get('x-export-key') ?? url.searchParams.get('key') ?? ''
  const a = Buffer.from(given)
  const b = Buffer.from(EXPORT_KEY)
  return a.length === b.length && a.length > 0 && timingSafeEqual(a, b)
}

type Ctx = { params: Promise<{ set: string }> }

export async function GET(req: Request, { params }: Ctx) {
  const { set: raw } = await params
  const set = raw.replace(/\.csv$/i, '')

  const url = new URL(req.url)
  if (!permitted(url, req)) return closed()
  const langRaw = url.searchParams.get('lang') ?? 'bn'
  const lang: Lang = isLang(langRaw) ? langRaw : 'bn'
  const levelRaw = url.searchParams.get('level') ?? 'division'
  const level: Level = isLevel(levelRaw) ? levelRaw : 'division'

  const built = await build(set, lang, level)
  if (!built) return closed()

  const body = toCsv(built.table, { title: built.title, url: absolute(built.page), lang })

  return new Response(body, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="${csvName(set)}"`,
      // Said in the response as well as in the file, for anything that fetches
      // this without opening it.
      'x-source': absolute(built.page),
      'cache-control': 'no-store',
    },
  })
}

type Built = { title: string; page: string; table: Table }

async function build(set: string, lang: Lang, level: Level): Promise<Built | null> {
  const s = strings(lang)
  const nameOf = { district: districtById, division: divisionById, category: categoryById, office: officeById }
  const label = <T extends { bn: string; en: string }>(x: T | undefined, fallback: string) =>
    x ? x[lang] : fallback

  if (set === 'districts') {
    const rows = await fetchDistrictTotals()
    return {
      title: s.explore.fullList, page: '/explore',
      table: {
        headers: ['district_id', 'district', 'division', 'reports', 'citizen_taka', 'citizen_hours', 'public_taka'],
        rows: [...rows].sort((a, b) => b.reports - a.reports).map(d => [
          d.districtId, label(nameOf.district(d.districtId), d.districtId),
          label(nameOf.division(d.divisionId), d.divisionId),
          d.reports, d.citizenTaka, d.citizenHours, d.publicTaka,
        ]),
      },
    }
  }

  if (set === 'categories') {
    const rows = await fetchCategoryTotals()
    return {
      title: s.explore.mixTitle, page: '/explore',
      table: {
        headers: ['category_id', 'category', 'reports', 'citizen_taka', 'public_taka'],
        rows: rows.map(c => [
          c.category, label(nameOf.category(c.category), c.category),
          c.reports, c.citizenTaka, c.publicTaka,
        ]),
      },
    }
  }

  if (set === 'offices') {
    const rows = await fetchOfficeTotals()
    return {
      title: s.explore.topOffices, page: '/explore',
      table: {
        headers: ['office_id', 'office', 'reports', 'citizen_taka'],
        rows: rows.map(o => [
          o.officeId, label(nameOf.office(o.officeId), o.officeId), o.reports, o.citizenTaka,
        ]),
      },
    }
  }

  if (set === 'transparency') {
    const units = placeUnits(await fetchPlaceRows(), level)
    return {
      title: s.grid.title, page: '/transparency',
      table: {
        headers: ['place_id', 'place', 'within', 'level', 'reports', 'scored', 'total_score', 'band', ...INDEX_ROWS.map(r => `${r.kind === 'domain' ? '' : '  '}${r.id}`.trim())],
        // Percentages, matching what the grid draws, and blank, never 0, where
        // the indicator was never measured. A 0 in this column would read as
        // "audited and failed", which is the one thing the grid exists to avoid
        // saying about a place nobody has audited.
        rows: units.map(u => [
          u.id, u[lang], parentName(u, lang), u.level, u.stats.reports,
          u.index.sufficient ? 'yes' : 'no',
          u.index.score ?? '',
          u.index.score === null ? '' : band(u.index.score)[lang],
          // The same lookup the grid's cells use, so a column in this file and
          // a cell on the page can never disagree.
          ...INDEX_ROWS.map(r => {
            const v = cellValue(u, r.id, r.kind)
            return v === null ? '' : Math.round(v * 100)
          }),
        ]),
      },
    }
  }

  if (set === 'petitions') {
    const [list, totals] = await Promise.all([fetchPetitions(500), fetchAllPetitionTotals()])
    return {
      title: s.petition.title, page: '/petition',
      table: {
        headers: ['petition_id', 'title', 'about_office', 'addressed_to', 'district', 'upazila',
                  'state', 'signatures', 'direct_signatures', 'inherited_support', 'threshold',
                  'taka_lost', 'days_lost', 'started', 'report_id'],
        rows: list.map(p => {
          const t = totals.get(p.id)
          return [
            p.id, p.title,
            label(nameOf.office(p.officeId), p.officeId),
            label(nameOf.office(p.addressedTo), p.addressedTo),
            label(nameOf.district(p.districtId), p.districtId),
            p.upazila ?? '', p.state,
            t?.signatures ?? 0, t?.directSignatures ?? 0, t?.inheritedSupport ?? 0,
            t?.threshold ?? p.threshold, t?.takaLost ?? 0, t?.daysLost ?? 0,
            p.createdAt.slice(0, 10), p.reportId ?? '',
          ]
        }),
      },
    }
  }

  return null
}
