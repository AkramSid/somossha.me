import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { fetchPetition, fetchPetitionTotals, fetchSignatures } from '@/lib/petitions'
import { fmt } from '@/lib/format'
import { isLang, path, pick, strings, type Lang } from '@/lib/i18n'
import { districtById, divisionById } from '@/lib/registry/geography'
import { upazilaLabel } from '@/lib/registry/upazilas'
import { escalationPath, officeById } from '@/lib/registry/offices'
import SignPetition from '@/components/SignPetition'
import SharePetition from '@/components/SharePetition'
import { PetitionProgress } from '@/components/PetitionMeter'

/**
 * INVITED READERS LAND HERE. `?invite=1#sign` is the address the share control
 * hands out: the fragment scrolls the browser to the signing form with no
 * JavaScript, and the flag puts a line above it saying who sent them and what
 * they are being asked to do. Reading `searchParams` makes this page dynamic,
 * which is what it should have been anyway now that the count on it is live.
 */
export const revalidate = 30

/**
 * A petition has to be findable too, and for a different reason than a report.
 *
 * A report is a record somebody may look up. A petition is a thing somebody is
 * asked to SIGN, so the page's whole job is to survive being shared and searched
 * and still say what it wants. Sharing it already works (see SharePetition); a
 * shared link that renders the site's generic title in a WhatsApp preview does
 * not. Same fix, same reasoning as `/r/[id]`: the title is the petition's own
 * title with the office it addresses, and the description is its own text.
 *
 * `type: 'article'` rather than anything more specific, because Open Graph has
 * no petition type and a wrong one is worse than a general one.
 */
export async function generateMetadata(
  { params }: { params: Promise<{ lang: string; id: string }> },
): Promise<Metadata> {
  const { lang: raw, id } = await params
  const lang: Lang = isLang(raw) ? raw : 'bn'
  const s = strings(lang)
  const p = await fetchPetition(id)
  if (!p) return { title: `${s.brand.name} | ${s.brand.titleLine}` }

  const office = officeById(p.officeId)
  const district = districtById(p.districtId)
  const place = [office && pick(office, lang), district && pick(district, lang)]
    .filter(Boolean).join(', ')

  const url = path(lang, `/petition/${p.id}`)
  const title = `${clip(p.title, 62)}${place ? ` · ${place}` : ''}`
  const description = clip(p.body, 155)

  return {
    title,
    description,
    alternates: {
      canonical: url,
      languages: { 'bn-BD': `/petition/${p.id}`, en: `/en/petition/${p.id}` },
    },
    // The image is restated because openGraph replaces the layout's whole: a
    // shared report used to arrive with no picture at all.
    openGraph: { type: 'article', title, description, url, images: [{ url: lang === 'bn' ? '/og.png' : '/og-en.png', width: 1200, height: 630 }] },
    twitter: { card: 'summary_large_image', title, description, images: [lang === 'bn' ? '/og.png' : '/og-en.png'] },
  }
}

/** Trim on a word boundary, so a Bangla conjunct is never cut in half. */
function clip(text: string, max: number): string {
  const t = String(text ?? '').replace(/\s+/g, ' ').trim()
  if (t.length <= max) return t
  const cut = t.slice(0, max)
  const space = cut.lastIndexOf(' ')
  return (space > max * 0.6 ? cut.slice(0, space) : cut).trimEnd() + '…'
}

export default async function PetitionPage({
  params, searchParams,
}: {
  params: Promise<{ lang: string; id: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const { lang: rawLang, id } = await params
  if (!isLang(rawLang)) notFound()
  const invited = (await searchParams).invite === '1'
  const lang: Lang = rawLang
  const s = strings(lang)
  const f = fmt(lang)
  const p = await fetchPetition(id)
  if (!p) notFound()

  const [t, sigs] = await Promise.all([fetchPetitionTotals(id), fetchSignatures(id)])
  const office = officeById(p.officeId)
  const to = officeById(p.addressedTo)
  const chain = escalationPath(p.officeId)

  return (
    <main className="mx-auto max-w-3xl px-5 py-12">
      <p className="text-sm text-ink-mute">
        {pick(districtById(p.districtId), lang)}, {pick(divisionById(p.divisionId), lang)}
        {p.upazila ? ` · ${upazilaLabel(p.upazila, lang)}` : ''} · {f.date(p.createdAt.slice(0, 10))}
      </p>
      <h1 className="mt-2 text-3xl">{p.title}</h1>
      <p className="mt-3 text-ink-soft">
        <strong>{pick(office, lang)}</strong> {s.petition.about} <strong className="text-brand">{pick(to, lang)}</strong>{s.petition.toward}
      </p>

      {/* Progress is the engine: a visible gap is what makes someone share it,
          and it counts live, because the moment worth being on this page for is
          watching the number move after you sent the link. */}
      <div className="mt-8">
        <PetitionProgress id={p.id} initial={t} lang={lang} fetchedAt={new Date().toISOString()} />
      </div>

      {invited && (
        <div className="mt-6 border border-brand bg-brand-tint p-5">
          <p className="mb-1 font-semibold text-brand">{s.petition.invited}</p>
          <p className="mb-0 text-sm text-ink-soft">{s.petition.invitedNote}</p>
          {/* The complaint this came out of, offered at the top rather than left
              at the foot of the page. Somebody who arrived from a forwarded link
              is being asked to vouch for something specific, and the first
              question they will have is what actually happened to whom. */}
          {p.reportId && (
            <p className="mt-3 mb-0 text-sm">
              <Link href={path(lang, `/r/${p.reportId}`)} className="text-brand underline">
                {s.petition.originalReport} {p.reportId}
              </Link>
            </p>
          )}
        </div>
      )}

      <section className="mt-8">
        <h2 className="text-xl">{s.petition.asked}</h2>
        <div className="mt-3 whitespace-pre-wrap leading-relaxed text-ink-soft">{p.body}</div>
      </section>

      {chain.length > 0 && (
        <section className="mt-8 border border-brand/30 bg-brand-tint p-5">
          <h2 className="text-lg">{s.petition.stepByStep}</h2>
          <p className="mt-1 mb-3 text-sm text-ink-soft">{s.petition.stepNote}</p>
          <ol className="flex flex-wrap items-center gap-2 text-sm">
            <li className="max-w-full truncate border border-line bg-paper px-3 py-1 text-ink-mute">{pick(office, lang)}</li>
            {chain.map((o, i) => (
              <li key={o.id} className="flex items-center gap-2">
                <span className="shrink-0 text-brand">›</span>
                <span className={`max-w-full truncate border px-3 py-1 ${i === p.rung ? 'border-brand bg-brand text-white' : 'border-line bg-paper text-ink-soft'}`}>
                  {pick(o, lang)}
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* scroll-mt clears the sticky header, so an invitation link does not
          drop the reader with the form's heading hidden behind the bar. */}
      <div id="sign" className="mt-8 scroll-mt-24">
        <SignPetition petitionId={p.id} />
      </div>

      <div className="mt-6">
        <SharePetition id={p.id} title={p.title} lang={lang} />
      </div>

      {t.ready && (
        <div className="mt-6">
          <Link href={path(lang, `/petition/${p.id}/print`)}
                className="inline-block bg-brand px-5 py-3 font-medium text-white transition hover:bg-brand-deep">
            {s.petition.makePdf}
          </Link>
        </div>
      )}

      {sigs.some(x => x.note) && (
        <section className="mt-10">
          <h2 className="text-xl">{s.petition.whatSignersSaid}</h2>
          <ul className="mt-4 space-y-3">
            {sigs.filter(x => x.note).map(sg => (
              <li key={sg.id} className="border border-line p-4">
                <p className="mb-1 text-sm text-ink-soft">{sg.note}</p>
                <p className="mb-0 text-xs text-ink-mute">
                  {f.date(sg.createdAt.slice(0, 10))}
                  {sg.takaLost ? ` · ${f.cur}${f.taka(sg.takaLost)}` : ''}
                  {sg.daysLost ? ` · ${f.num(sg.daysLost)} ${s.common.days}` : ''}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {p.reportId && (
        <p className="mt-8 text-sm text-ink-mute">
          {s.petition.originalReport}{' '}
          <Link href={path(lang, `/r/${p.reportId}`)} className="text-brand underline">{p.reportId}</Link>
        </p>
      )}
    </main>
  )
}
