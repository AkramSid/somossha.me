import Link from 'next/link'
import { BrandDiagram, CornerMark } from '../../BrandScene'
import { Wordmark } from '@/components/Logo'

export default function Invalid() {
  return (
    <main className="relative min-h-screen overflow-hidden">
      <CornerMark />
      <div className="relative mx-auto flex min-h-screen max-w-3xl flex-col items-center justify-center px-6 py-16 text-center">
        <Wordmark className="h-8 w-auto" />
        <p className="mt-1 text-xs uppercase tracking-[0.2em] text-ink-mute">admin</p>

        <h1 className="mt-8 text-4xl font-extrabold leading-tight sm:text-5xl">
          The circuit<br /><span className="text-brand">didn&apos;t close.</span>
        </h1>
        <p className="mx-auto mt-4 max-w-md text-ink-soft">
          That link is invalid, expired, or already used.
        </p>

        <div className="mt-10 w-full opacity-60">
          <BrandDiagram />
        </div>

        <Link href="/login" className="mt-8 inline-block">
          <span className="inline-block rounded-lg bg-brand px-6 py-3 font-semibold text-white hover:bg-brand-deep">
            Start again
          </span>
        </Link>
      </div>
    </main>
  )
}
