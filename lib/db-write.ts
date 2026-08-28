import { createClient } from '@supabase/supabase-js'

/**
 * Anonymous client, WRITES ONLY.
 *
 * SEPARATE FROM lib/db.ts FOR ONE REASON, AND IT IS WORTH 63 KB ON EVERY PAGE.
 * `@supabase/supabase-js` costs that much gzipped in a browser, carrying an
 * auth stack this site does not use and a websocket client that one ornament on
 * one page opens. A static import of it anywhere in a module a client component
 * touches puts the whole library in that page's bundle, and lib/db.ts is
 * imported by the feed, the report peek and the transparency grid. Splitting
 * the reads onto plain fetch was not enough while this import still sat at the
 * top of the same file: the reads had stopped using it and every visitor was
 * still downloading it.
 *
 * So the library lives here, and this file is imported only by `'use server'`
 * actions, which never ship to a browser. lib/db.ts now has no dependency at
 * all and costs a client component nothing but its own mapping code.
 *
 * DO NOT import this from a client component or from lib/db.ts. There is no
 * `server-only` guard on it because that package is not a dependency here; the
 * guard is this comment and the fact that every importer is a file whose first
 * line is 'use server'.
 *
 * WHY THE LIBRARY AT ALL, THEN. Writes are where its handling of
 * representations, conflicts and error shapes earns its keep, and none of that
 * weight reaches a reader. RLS plus column-level grants are what actually
 * constrain it: it may insert an unreviewed report and nothing else. Note that
 * `select('*')` on `reports` is denied for this role by design, because
 * contact_hash and contact_sealed live on that table.
 */
const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

export const db = url && anon ? createClient(url, anon, { auth: { persistSession: false } }) : null
