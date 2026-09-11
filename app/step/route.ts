import { admin } from '@/lib/db-admin'

/**
 * Which step of the report form a reporter reached.
 *
 * SEPARATE FROM /hit, AND THAT IS THE POINT. /hit records a visit and an hourly
 * pageview alongside the campaign counter, so calling it once per wizard step
 * would have counted one reporter as six visitors and made the landing
 * denominator grow faster than the funnel it divides. This route touches
 * `record_campaign` and nothing else.
 *
 * IT STORES LESS THAN /hit DOES, not more. No IP, not even an HMAC of one, no
 * country, no hash of any kind. The only thing that reaches the database is a
 * campaign marker and a step name, both re-validated in the function. See
 * migration 0029 for why a per-person path through this form is the one trail
 * this project must not keep.
 */
export const dynamic = 'force-dynamic'

// `kind` is absent on purpose: the form opens on it, so 'report' already counts
// it. See migration 0029.
const STEPS = new Set(['where', 'what', 'count', 'proof', 'send'])

export async function POST(req: Request) {
  // Fails silently in every direction, like /hit: this endpoint exists for us,
  // and a reporter mid-form must never see it fail.
  if (!admin) return new Response(null, { status: 204 })
  try {
    // sendBeacon posts text/plain, so this is parsed from the body rather than
    // trusted to a content-type header.
    const body = await req.json().catch(() => null)
    const step = typeof body?.step === 'string' ? body.step : ''
    if (!STEPS.has(step)) return new Response(null, { status: 204 })

    const src = typeof body?.src === 'string' ? body.src.slice(0, 24) : ''
    await admin.rpc('record_campaign', { p_src: src, p_step: step })
  } catch { /* counting is never worth an error a reader can see */ }
  return new Response(null, { status: 204 })
}
