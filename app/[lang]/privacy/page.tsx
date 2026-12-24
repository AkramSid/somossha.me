import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { isLang, strings, type Lang } from '@/lib/i18n'
import { pageMeta } from '@/lib/seo'
import CopyId from '@/components/CopyId'

/**
 * The privacy page.
 *
 * Written as a description of the build rather than as a policy. Almost every
 * sentence here is a claim about a specific technical decision that can be
 * checked against the migrations: no ip column exists, contact addresses are
 * hashed and sealed, images are re-encoded to strip EXIF, the rate limiter's
 * pepper rotates daily. That is the only kind of privacy promise worth making
 * on a site whose readers have a concrete reason to distrust promises.
 *
 * If any of those statements stops being true, this page is wrong and has to
 * change in the same commit as the code that broke it.
 */
export const revalidate = 3600

export async function generateMetadata(
  { params }: { params: Promise<{ lang: string }> },
): Promise<Metadata> {
  const { lang: raw } = await params
  const lang: Lang = isLang(raw) ? raw : 'bn'
  const s = strings(lang)
  return pageMeta(lang, '/privacy', `${s.privacy.title} | ${s.brand.name}`, s.privacy.lead)
}

export default async function PrivacyPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang: raw } = await params
  if (!isLang(raw)) notFound()
  const lang: Lang = raw
  const s = strings(lang)

  return (
    <main className="mx-auto max-w-2xl px-5 py-14 sm:px-6">
      <h1>{s.privacy.title}</h1>
      <p className="mt-2 text-xs text-ink-mute">{s.privacy.updated}</p>
      <p className="mt-6 text-lg leading-relaxed text-ink-soft">{s.privacy.lead}</p>

      <div className="mt-12 space-y-9">
        {s.privacy.sections.map(sec => (
          <section key={sec.h}>
            <h2 className="text-lg">{sec.h}</h2>
            <p className="mt-2.5 mb-0 leading-[1.85] text-ink-soft">{sec.p}</p>
          </section>
        ))}
      </div>

      <section className="glass-soft relative mt-12 overflow-hidden p-5 sm:p-6">
        <div aria-hidden="true" className="glass-bloom -top-16 -right-10 h-40 w-40 bg-brand/20" />
        <h2 className="relative mb-2 text-lg">{s.privacy.contactTitle}</h2>
        <p className="relative mb-0 text-sm text-ink-soft">
          {s.privacy.contactNote}{' '}
          {/* Written out rather than mailto-linked: the address is the
              project's own, and a plain string is one less thing for a scraper
              to lift. That choice is why it needs a copy control: without a
              mailto there is nothing to click, and an address you have to
              transcribe by hand is an address that gets typed wrong. */}
          <CopyId
            id="ops@somossha.me"
            lang={lang}
            what={s.common.copyAddress}
            mono={false}
            className="align-baseline font-medium text-brand"
          />
        </p>
      </section>
    </main>
  )
}
