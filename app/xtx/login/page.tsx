import { requestLogin } from './actions'
import { ADMIN_FACTOR_EMAIL, ADMIN_LOGIN_EMAIL } from '@/lib/admin-auth'
import { BrandDiagram, CornerMark } from '../BrandScene'
import { Wordmark } from '@/components/Logo'

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ sent?: string; err?: string }>
}) {
  const sp = await searchParams

  return (
    <main className="relative min-h-screen overflow-hidden">
      <CornerMark />

      <div className="relative mx-auto flex min-h-screen max-w-3xl flex-col items-center justify-center px-6 py-16 text-center">
        <Wordmark className="h-8 w-auto" />
        <p className="mt-1 text-xs uppercase tracking-[0.2em] text-ink-mute">admin</p>

        <h1 className="mt-8 text-4xl font-extrabold leading-tight sm:text-5xl">
          One circuit.
          <br />
          <span className="text-brand">Two keys.</span>
        </h1>
        <p className="mx-auto mt-4 max-w-md text-ink-soft">
          No password. A link goes to each inbox below, and the dashboard opens
          only once both close the loop.
        </p>

        <div className="mt-10 w-full">
          <BrandDiagram />
        </div>

        <p className="mt-6 text-sm text-ink-mute">
          <span className="text-ink-soft">{ADMIN_LOGIN_EMAIL}</span>
          <span className="mx-2">+</span>
          <span className="text-ink-soft">{ADMIN_FACTOR_EMAIL}</span>
          <span className="mx-2">·</span>
          both within 30 minutes
        </p>

        {sp.sent && (
          <p className="mt-6 max-w-md rounded-lg border border-brand/30 bg-brand-tint px-4 py-3 text-sm text-ink">
            Sent. Check both inboxes — whichever link you click second finishes signing in, right in that browser.
          </p>
        )}
        {sp.err && (
          <p className="mt-6 max-w-md rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm">
            {sp.err}
          </p>
        )}

        <form action={requestLogin} className="mt-8">
          <button type="submit" className="text-base">
            Send sign-in links
          </button>
        </form>
      </div>
    </main>
  )
}
