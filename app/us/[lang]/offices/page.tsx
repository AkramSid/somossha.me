import { notFound } from 'next/navigation'
import { isUsLang, strings, type UsLang } from '@/lib/us-i18n'
import { US_BRANCHES, US_OFFICE_KIND_ES, usChildrenOf, usOfficesInBranch } from '@/lib/registry/us-offices'

/**
 * The US office directory. Same shape as the BD offices page, minus the
 * transparency index — no DB totals exist for US offices yet, and inventing
 * a score with zero data would be a lie. Lands with the US report form.
 */
export const revalidate = 3600

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  const { lang: raw } = await params
  const lang: UsLang = isUsLang(raw) ? raw : 'en'
  const s = strings(lang)
  return { title: `${s.offices.title} | ${s.brand.name}`, description: s.offices.lead }
}

export default async function UsOfficesPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang: raw } = await params
  if (!isUsLang(raw)) notFound()
  const lang: UsLang = raw
  const s = strings(lang)

  return (
    <main className="shell py-12">
      <h1 className="text-3xl">{s.offices.title}</h1>
      <p className="mt-3 max-w-3xl text-ink-soft">{s.offices.lead}</p>

      {US_BRANCHES.map(b => {
        const offices = usOfficesInBranch(b.id)
        return (
          <section key={b.id} className="mt-14">
            <h2 className="text-2xl">{lang === 'es' ? b.es : b.en}</h2>
            <p className="mt-1 mb-5 text-sm text-ink-mute">{lang === 'es' ? b.blurbEs : b.blurbEn}</p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {offices.map(o => {
                const kids = usChildrenOf(o.id)
                const kind = lang === 'es' ? US_OFFICE_KIND_ES[o.kind] : o.kind
                return (
                  <article key={o.id} className="border border-line p-4">
                    <h3 className="text-sm font-semibold text-ink">{o.en}</h3>
                    <p className="mt-1 mb-0 text-xs text-ink-mute">
                      {kind}{kids.length ? ` · ${kids.length}` : ''}
                    </p>
                  </article>
                )
              })}
            </div>
          </section>
        )
      })}

      <p className="mt-14 border-t border-line pt-6 text-sm text-ink-mute">{s.offices.footerNote}</p>
    </main>
  )
}
