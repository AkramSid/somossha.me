import { BrandDiagram, CornerMark } from '../../BrandScene'
import { Wordmark } from '@/components/Logo'

/** Not the recipient's address, on purpose -- see BrandDiagram's own comment.
 *  Whoever is actually mid-flow already knows both inboxes; this page is
 *  reachable by anyone who guesses the URL, signed in or not. */
export default async function Waiting({
  searchParams,
}: {
  searchParams: Promise<{ half?: string }>
}) {
  const sp = await searchParams
  const lit = sp.half === 'login' ? 'login' : sp.half === 'factor' ? 'factor' : undefined
  const otherLabel = sp.half === 'login' ? 'B' : 'A'

  return (
    <main className="relative min-h-screen overflow-hidden">
      <CornerMark />
      <div className="relative mx-auto flex min-h-screen max-w-3xl flex-col items-center justify-center px-6 py-16 text-center">
        <Wordmark className="h-8 w-auto" />
        <p className="mt-1 text-xs uppercase tracking-[0.2em] text-ink-mute">admin</p>

        <h1 className="mt-8 text-4xl font-extrabold leading-tight sm:text-5xl">
          Half the circuit<br /><span className="text-brand">is closed.</span>
        </h1>
        <p className="mx-auto mt-4 max-w-md text-ink-soft">
          Now check inbox <strong className="text-ink">{otherLabel}</strong> and click the
          link there. Signing in finishes the moment that click lands, in
          whatever browser it happens in.
        </p>

        <div className="mt-10 w-full">
          <BrandDiagram lit={lit as 'login' | 'factor' | undefined} />
        </div>

        <p className="mt-6 text-sm text-ink-mute">Both links expire 30 minutes after they were sent.</p>
      </div>
    </main>
  )
}
