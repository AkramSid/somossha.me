import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { isLang, LANGS, path, strings, type Lang } from '@/lib/i18n'
import { pageMeta } from '@/lib/seo'
import { SERVICES, serviceById } from '@/lib/registry/charter'
import ShareLink from '@/components/ShareLink'

/**
 * One service: what it officially costs, how long it officially takes, who says
 * so, and then the only question this project actually wants answered.
 *
 * THE ORDER ON THIS PAGE IS THE WHOLE POINT. The figure the visitor came for is
 * above the fold and complete, with its source, before anything is asked of
 * them. The report ask is last and small. A page that leads with the ask is a
 * page that converts at the rate the front page already measured, which was
 * zero.
 *
 * The CTA carries `?src=fee-<id>` so the funnel can say which service brought a
 * reporter. The layout already stashes any `src` into sessionStorage, so this
 * needs nothing else. See migration 0028 for why that marker is counted into a
 * daily total and never written onto the report itself.
 *
 * THE CTA GOES TO /report/quick, NOT THE FULL FORM. The page promises "two
 * numbers are enough", and the full form asks eleven questions — visitors
 * opened it and everyone stopped before "which office". The quick form is the
 * page this promise matches: office, what happened, one figure. The funnel
 * counts its opens as the `quick` stage (see layout.tsx) so a fee source shows
 * land → quick → filed instead of land → report → 0.
 *
 * IT DELIBERATELY DOES NOT PREFILL THE OFFICE OR SCENARIO, tempting as that is
 * when the visitor just read a page about one. Session 28 removed a default on
 * the office field precisely because a default files a report against an
 * office the reporter never named, and arriving from a passport page is not
 * the same fact as saying the passport office did this to you. The quick
 * page's own default scenario is `paid`, which is the fee page's natural read;
 * the reporter can change it.
 */
export const revalidate = 3600

export function generateStaticParams() {
  return LANGS.flatMap(lang => SERVICES.map(s => ({ lang, service: s.id })))
}

export async function generateMetadata(
  { params }: { params: Promise<{ lang: string; service: string }> },
): Promise<Metadata> {
  const { lang: raw, service } = await params
  const lang: Lang = isLang(raw) ? raw : 'bn'
  const svc = serviceById(service)
  if (!svc) return {}
  const s = strings(lang)
  const bn = lang === 'bn'
  // The search question is "how much, how long", so the title asks it and the
  // description answers it. Both are read off the registry row the page
  // renders, so a corrected fee cannot leave an old one behind in search.
  const title = bn ? `${svc.bn} ফি কত টাকা ও কত দিন লাগে | ${s.brand.name}`
                   : `${svc.en} fee in Bangladesh: official cost and time | ${s.brand.name}`
  const shown = (svc.headline ?? [0]).map(i => svc.rows[i])
    .map(r => bn ? `${r.bn}: ${r.feeBn}` : `${r.en}: ${r.feeEn}`)
  const description = [...shown, bn ? svc.leadBn : svc.leadEn].join(bn ? '। ' : '. ')
  return pageMeta(lang, `/fee/${svc.id}`, title, description)
}

export default async function FeePage(
  { params }: { params: Promise<{ lang: string; service: string }> },
) {
  const { lang: raw, service } = await params
  if (!isLang(raw)) notFound()
  const lang: Lang = raw
  const svc = serviceById(service)
  if (!svc) notFound()
  const s = strings(lang)
  const p = (href: string) => path(lang, href)
  const bn = lang === 'bn'

  const name = bn ? svc.bn : svc.en
  const lead = bn ? svc.leadBn : svc.leadEn
  const days = bn ? svc.daysBn : svc.daysEn
  const daysNote = bn ? svc.daysNoteBn : svc.daysNoteEn
  const caveat = bn ? svc.caveatBn : svc.caveatEn
  const srcName = bn ? svc.source.bn : svc.source.en
  const srcDate = bn ? svc.source.dateBn : svc.source.dateEn

  // Structured data so the bang the page is built to answer — "কত টাকা, কত
  // দিন" — can surface as a rich result in search rather than a blue link. The
  // data is static, from the same registry row the table renders, so it cannot
  // drift from what the page shows a visitor.
  const faq = svc.rows.map(r => ({
    '@type': 'Question',
    name: bn ? `${r.bn} এর নির্ধারিত ফি কত?` : `What is the official fee for ${r.en.toLowerCase()}?`,
    acceptedAnswer: { '@type': 'Answer', text: bn ? r.feeBn : r.feeEn },
  }))
  const ld = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faq,
  })

  return (
    <main className="mx-auto max-w-3xl px-5 py-14 sm:px-6">
      <p className="mb-3 text-sm">
        <Link href={p('/fee')} className="text-ink-mute underline hover:text-brand">{s.fee.title}</Link>
      </p>
      <h1 className="text-3xl">{name}</h1>
      <p className="mt-3 max-w-2xl leading-relaxed text-ink-soft">{lead}</p>

      {/* The timeline first: it is the half of the question people ask about
          most and the half nobody publishes clearly. */}
      <section className="mt-8 border border-brand/30 bg-brand-tint px-6 py-5">
        <h2 className="text-sm font-semibold tracking-wide text-ink-mute uppercase">{s.fee.officialDays}</h2>
        <p className="tnum mt-2 mb-0 text-xl font-bold text-brand">{days}</p>
        {daysNote && <p className="mt-3 mb-0 text-sm leading-relaxed text-ink-soft">{daysNote}</p>}
      </section>

      <section className="mt-10">
        <h2 className="text-xl">{s.fee.officialFee}</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-line-firm/40 text-left">
                <th className="py-2.5 pr-4 font-semibold text-ink-soft">{s.fee.colWhat}</th>
                <th className="py-2.5 text-right font-semibold text-ink-soft">{s.fee.colFee}</th>
              </tr>
            </thead>
            <tbody>
              {svc.rows.map((r, i) => (
                <tr key={i} className="border-b border-line">
                  <td className="py-2.5 pr-4 text-ink-soft">{bn ? r.bn : r.en}</td>
                  <td className="tnum py-2.5 text-right font-medium whitespace-nowrap text-ink">
                    {bn ? r.feeBn : r.feeEn}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {caveat && (
        <section className="mt-8 border-l-2 border-brand pl-5">
          <h2 className="text-sm font-semibold tracking-wide text-ink-mute uppercase">{s.fee.caveat}</h2>
          <p className="mt-2 mb-0 text-sm leading-relaxed text-ink-soft">{caveat}</p>
        </section>
      )}

      {/* The source, always, with the page's own date. A figure without a
          checkable source is the thing this project exists to argue against,
          and publishing one here would be the same failure in our own voice. */}
      <section className="mt-8 border-t border-line pt-5 text-sm">
        <h2 className="text-sm font-semibold tracking-wide text-ink-mute uppercase">{s.fee.source}</h2>
        <p className="mt-2 mb-0 leading-relaxed text-ink-soft">{srcName}</p>
        <p className="mt-1 mb-0 text-xs text-ink-mute">{srcDate}</p>
        <p className="mt-2 mb-0">
          <a href={svc.source.url} rel="nofollow noopener noreferrer" target="_blank" className="text-brand underline">
            {s.fee.sourceOpen}
          </a>
        </p>
      </section>

      {/* Passing the figure on. The person who needs this number is usually
          somebody's father at a counter, not the one reading. Shares the page
          address with src=share so a forwarded link is countable; the canonical
          tag stays clean. */}
      <section className="mt-8 border-t border-line pt-5">
        <ShareLink
          url={`${p(`/fee/${svc.id}`)}?src=share`}
          title={`${name}: ${s.fee.officialFee}`}
          text={s.fee.shareText(name)}
          label={s.fee.shareLabel}
          lang={lang}
        />
      </section>

      {/* The ask. Last, and small. */}
      <section className="mt-12 border border-line bg-paper-dim p-6 sm:p-8">
        <h2 className="text-2xl">{s.fee.ctaTitle}</h2>
        <p className="mt-3 leading-relaxed text-ink-soft">{s.fee.ctaBody}</p>
        <Link
          href={p(`/report/quick?src=fee-${svc.id}`)}
          className="mt-5 inline-block bg-brand px-6 py-3.5 font-medium text-white transition hover:bg-brand-deep"
        >
          {s.fee.ctaButton}
        </Link>
      </section>

      <nav className="mt-12 border-t border-line pt-6">
        <h2 className="text-sm font-semibold tracking-wide text-ink-mute uppercase">{s.fee.otherServices}</h2>
        <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
          {SERVICES.filter(o => o.id !== svc.id).map(o => (
            <li key={o.id}>
              <Link href={p(`/fee/${o.id}`)} className="text-ink-soft underline hover:text-brand">
                {bn ? o.bn : o.en}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: ld }}
      />
    </main>
  )
}
