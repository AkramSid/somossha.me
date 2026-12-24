import { createHmac } from 'node:crypto'
import { headers } from 'next/headers'
import { admin } from '@/lib/db-admin'

/**
 * The visit counter.
 *
 * A ROUTE, CALLED FROM THE BROWSER, and that shape is forced. Counting inside
 * the page would mean reading headers during render, which opts every page out
 * of static and ISR rendering, and last session's whole caching gain was moving
 * /explore, /offices, /flagged and /privacy from dynamic to prerendered. A
 * counter that costs the site its cache is a bad trade for a number.
 *
 * The beacon that calls this is one line in the layout. It is the only
 * client-side request this site makes for its own benefit rather than the
 * reader's, so it sends nothing, waits for nothing, and fails silently.
 *
 * NO IP IS STORED. See migration 0020. The address is HMAC'd under a pepper
 * that rotates at midnight, so the digest is stable enough to count a person
 * once in a day and useless for linking them to any other day.
 */
export const dynamic = 'force-dynamic'

const PEPPER = process.env.SOMOSSHA_CONTACT_PEPPER ?? ''

export async function POST(req: Request) {
  // Fails silently in every direction. A missing pepper, an unreachable
  // database or a malformed header must never surface to a reader, and must
  // never be a reason a page does not work: this endpoint exists for us.
  if (!admin || !PEPPER) return new Response(null, { status: 204 })
  try {
    const h = await headers()
    const fwd = h.get('x-forwarded-for') ?? ''
    const ip = fwd.split(',')[0]?.trim() || h.get('x-real-ip') || 'unknown'
    const day = new Date().toISOString().slice(0, 10)
    const hash = createHmac('sha256', `${PEPPER}:${day}`).update(ip).digest('hex').slice(0, 32)

    // The body is optional and always suspect: older cached pages still send
    // none, and anything that does arrive came from the browser. Both fields
    // are re-validated in record_campaign, which is the boundary that matters,
    // so a bad value costs attribution and never the visit.
    const body = await req.json().catch(() => null)
    const src = typeof body?.src === 'string' ? body.src.slice(0, 24) : ''

    // `land` COUNTS EVERY PAGE and `report` is a subset of it, rather than the
    // two being alternatives. A campaign link that points straight at the form
    // is the normal case, not the exception, and under an either/or split that
    // visit would record `report` with no `land` behind it, leaving every ratio
    // dividing by zero exactly when the campaign is working best. Landing is
    // the denominator, so it has to mean "arrived at all".
    const onForm = body?.step === 'report'
    // The two-minute form, /report/quick. The layout has sent this since the
    // page shipped and nothing here read it, so every open of the form the
    // fee pages point at was counted as a plain landing. Needs migration 0035,
    // which teaches record_campaign the word; until then it is ignored there.
    const onQuick = body?.step === 'quick'

    await Promise.allSettled([
      admin.rpc('record_visit', {
        p_hash: hash,
        p_country: h.get('x-vercel-ip-country') ?? '',
      }),
      // Hourly pageview volume for the admin dashboard. No hash, no visitor
      // identity at all -- see migration 0021.
      admin.rpc('record_hourly_hit'),
      // Campaign funnel. Also carries no visitor identity, and is deliberately
      // not joinable to the hash above. See migration 0028.
      admin.rpc('record_campaign', { p_src: src, p_step: 'land' }),
      ...(onForm ? [admin.rpc('record_campaign', { p_src: src, p_step: 'report' })] : []),
      ...(onQuick ? [admin.rpc('record_campaign', { p_src: src, p_step: 'quick' })] : []),
    ])
  } catch { /* counting is never worth an error a reader can see */ }
  return new Response(null, { status: 204 })
}
