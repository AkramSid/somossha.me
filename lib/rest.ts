/**
 * PostgREST reads over plain `fetch`. No library.
 *
 * WHY THIS EXISTS: 63 KB. Measured, gzipped, on every page. That is what
 * `@supabase/supabase-js` costs in the browser, and the client components here
 * (the feed, the report peek, the transparency grid) used it to do nothing but
 * `GET /rest/v1/table?select=...`. The bundle carried `gotrue` for an auth
 * system this site does not have, and `realtime-js` with its phoenix socket for
 * a websocket only one ornament on one page opens.
 *
 * On a mid-range Android phone on 2G in Bangladesh, 63 KB is tens of seconds
 * and a real fraction of a prepaid data bundle, paid by the person this site
 * exists for, to run a query string. Supabase's REST surface is just HTTP: the
 * whole of what this codebase asks of it is a select, an order, a limit and the
 * occasional filter, which is the function below.
 *
 * WRITES STILL USE THE LIBRARY. Inserts happen in `'use server'` actions and
 * never ship to a browser, so there is nothing to save there and the library's
 * handling of representations and conflicts is worth keeping. The split is the
 * point: `lib/db.ts` reads through this file and writes through supabase-js, so
 * the dependency exists on the server and cannot reach the client graph.
 *
 * FAILS CLOSED, matching every reader in lib/db.ts: any error is an empty
 * result, never a partial or invented one. The caller cannot tell a network
 * failure from an empty table, and deliberately so, because both mean "we have
 * nothing to publish" and a ledger must never guess.
 */

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

/** Whether a read can be attempted at all. Mirrors `db` being non-null. */
export const restReady = Boolean(url && anon)

export type Query = {
  /** Column list, exactly as PostgREST wants it: "id,subject,taka_lost". */
  select: string
  /** Column to sort by, plus direction. */
  order?: { column: string; ascending?: boolean }
  limit?: number
  /** Equality filters, `column=eq.value`. */
  eq?: Record<string, string>
  /** Array containment, `column=cs.{value}`. For text[] columns. */
  contains?: { column: string; value: string }
}

type Row = Record<string, unknown>

/**
 * How long a read may be reused, in seconds. `0` means never.
 *
 * THE DEFAULT IS 0 AND MUST STAY 0. Three client components import readers from
 * lib/db and therefore run this in a browser: LiveFeed polls for new
 * complaints, ReportPeek opens one in place, TransparencyGrid re-reads on
 * filter. A cached read there hands back a page from before the last report was
 * filed, which on a ledger is not a stale cache, it is a wrong number.
 *
 * So caching is opt-in per call site, and only the aggregate reads that feed a
 * server-rendered page take it. See CACHE_SECONDS in lib/db.ts.
 *
 * WHY NOT LEAN ON THE ROUTE'S OWN `revalidate`. Because it does not work in the
 * direction you would want. Next 16's segment `revalidate = 0` "leaves fetch
 * requests that use a positive revalidate as is", so a page declaring 0 for
 * citation accuracy would NOT protect its own reads from a default set here.
 * `force-dynamic` does force no-store on every fetch, which is why the /data
 * routes are safe either way, but /transparency would silently have started
 * citing a table up to a minute old. Opt-in is the only shape that cannot do
 * that by accident.
 */
export type Freshness = { revalidate?: number }

export async function restGet(table: string, q: Query, opts: Freshness = {}): Promise<Row[]> {
  if (!url || !anon) return []
  const params = new URLSearchParams({ select: q.select })
  if (q.order) {
    params.set('order', `${q.order.column}.${q.order.ascending === false ? 'desc' : 'asc'}`)
  }
  if (q.limit !== undefined) params.set('limit', String(q.limit))
  for (const [col, value] of Object.entries(q.eq ?? {})) params.set(col, `eq.${value}`)
  if (q.contains) {
    // PostgREST spells array containment `cs.{a,b}`. The braces are the array
    // literal and must not be encoded away, which URLSearchParams handles.
    params.set(q.contains.column, `cs.{${q.contains.value}}`)
  }

  try {
    const seconds = opts.revalidate ?? 0
    const res = await fetch(`${url}/rest/v1/${table}?${params}`, {
      headers: { apikey: anon, Authorization: `Bearer ${anon}` },
      // Live unless the caller asked otherwise. See Freshness above for why
      // this default is not negotiable.
      ...(seconds > 0 ? { next: { revalidate: seconds } } : { cache: 'no-store' as const }),
    })
    if (!res.ok) return []
    const body: unknown = await res.json()
    return Array.isArray(body) ? (body as Row[]) : []
  } catch {
    return []
  }
}

/** One row, or null. PostgREST returns an array; this is the `.single()` shape. */
export async function restOne(table: string, q: Query, opts: Freshness = {}): Promise<Row | null> {
  const got = await restGet(table, { ...q, limit: 1 }, opts)
  return got[0] ?? null
}
