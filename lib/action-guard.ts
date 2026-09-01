/**
 * What a form should say when the request never reached the server.
 *
 * A server action can fail two very different ways. It can run and return a
 * refusal, which every form here already renders, or the POST itself can fail
 * -- a dropped connection, or an edge that answers 503 because the page was
 * loaded from a deployment that has since been replaced. The second kind
 * rejects the promise inside `useActionState`, the state never advances, and
 * the form renders exactly what it rendered before: nothing.
 *
 * So the button appears to do nothing at all. That was observed twice on
 * production, on a corroboration and on a petition signature: the first press
 * wrote no row and showed no error, and the second worked. For a reader on a
 * phone who came from a letter and gets one attempt at this, a silent no-op is
 * the worst possible outcome -- worse than a refusal, because a refusal at
 * least says to try again.
 *
 * Vercel's Skew Protection is the platform fix for the deployment half of this
 * and needs a paid plan, so this is the part that works from here: turn a
 * transport failure into the one thing the reader can act on.
 */

/** Bilingual, in the same register as the actions' own failure messages. */
export const TRANSPORT_FAILED =
  'জমা দেওয়া যায়নি, সংযোগে সমস্যা হয়েছে। আবার চেষ্টা করুন। Could not submit, the connection failed. Please try again.'

/**
 * Wrap an action so a transport failure returns `fallback` instead of leaving
 * the form silent. Defined at module scope by every caller, never inside a
 * component: a new function identity on each render is a new action as far as
 * `useActionState` is concerned.
 *
 * Only the transport is caught. An action that runs and throws is still a real
 * error and still belongs to the error boundary, so this deliberately does not
 * inspect the failure: anything that stops a result coming back is reported to
 * the reader the same way, because the advice is the same either way.
 */
export function guarded<S>(
  action: (prev: S | null, form: FormData) => Promise<S>,
  fallback: S,
): (prev: S | null, form: FormData) => Promise<S> {
  return async (prev, form) => {
    try {
      return await action(prev, form)
    } catch {
      return fallback
    }
  }
}
