import { requestLogin } from './actions'
import { BrandDiagram, CornerMark } from '../BrandScene'
import { Wordmark } from '@/components/Logo'

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ sent?: string; err?: string }>
}) {
  const sp = await searchParams

  return (
    <main className="relative min-h-dvh overflow-hidden">
      <CornerMark />

      {/* THE WHOLE PAGE FITS ON ONE SCREEN, and the button is the part that has
          to. It sat below the fold on a laptop: a 360-tall diagram at full width
          plus a 5xl headline plus py-16 came to more than a viewport, so the one
          control on the page could only be reached by scrolling a page that
          looks like it does not scroll. The diagram is now capped against the
          viewport height rather than the column width, which is the measurement
          that was actually running out. */}
      <div className="relative mx-auto flex min-h-dvh max-w-3xl flex-col items-center justify-center px-6 py-8 text-center">
        <Wordmark className="h-8 w-auto" />
        <p className="mt-1 text-xs uppercase tracking-[0.2em] text-ink-mute">admin</p>

        <h1 className="mt-6 text-3xl font-extrabold leading-tight sm:text-4xl">
          One circuit.
          <br />
          <span className="text-brand">Two keys.</span>
        </h1>
        <p className="mx-auto mt-3 max-w-md text-sm text-ink-soft sm:text-base">
          No password. A link goes to each inbox below, and the dashboard opens
          only once both close the loop.
        </p>

        <div className="mt-6 w-full">
          <BrandDiagram className="max-h-[26vh]" />
        </div>

        <p className="mt-4 text-sm text-ink-mute">A + B, both within 30 minutes</p>

        {sp.sent && (
          <p className="mt-5 max-w-md rounded-lg border border-brand/30 bg-brand-tint px-4 py-3 text-sm text-ink">
            Sent. Check both inboxes — whichever link you click second finishes signing in, right in that browser.
          </p>
        )}
        {sp.err && (
          <p className="mt-5 max-w-md rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm">
            {sp.err}
          </p>
        )}

        <form action={requestLogin} className="mt-6">
          <button type="submit" className="text-base">
            Send sign-in links
          </button>
        </form>
      </div>
    </main>
  )
}
