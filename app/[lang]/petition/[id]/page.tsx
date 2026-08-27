import Link from 'next/link'
import { notFound } from 'next/navigation'
import { fetchPetition, fetchPetitionTotals, fetchSignatures } from '@/lib/petitions'
import { fmt } from '@/lib/format'
import { isLang, path, pick, strings, type Lang } from '@/lib/i18n'
import { districtById, divisionById } from '@/lib/registry/geography'
import { upazilaLabel } from '@/lib/registry/upazilas'
import { escalationPath, officeById } from '@/lib/registry/offices'
import SignPetition from '@/components/SignPetition'

export const revalidate = 30

export default async function PetitionPage({ params }: { params: Promise<{ lang: string; id: string }> }) {
  const { lang: rawLang, id } = await params
  if (!isLang(rawLang)) notFound()
  const lang: Lang = rawLang
  const s = strings(lang)
  const f = fmt(lang)
  const p = await fetchPetition(id)
  if (!p) notFound()

  const [t, sigs] = await Promise.all([fetchPetitionTotals(id), fetchSignatures(id)])
  const office = officeById(p.officeId)
  const to = officeById(p.addressedTo)
  const chain = escalationPath(p.officeId)
  const pct = Math.min(100, Math.round((t.signatures / Math.max(1, t.threshold)) * 100))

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

      {/* Progress is the engine: a visible gap is what makes someone share it. */}
      <section className="mt-8 rounded-lg border border-line bg-paper-dim p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <p className="tnum mb-0 text-2xl font-extrabold text-brand">
            {f.num(t.signatures)} <span className="text-base font-normal text-ink-soft">/ {f.num(t.threshold)} {s.petition.signatures}</span>
          </p>
          {t.ready
            ? <span className="rounded-full bg-brand px-3 py-1 text-xs font-medium text-white">{s.petition.ready}</span>
            : <span className="text-sm text-ink-mute">{s.petition.needMore} {f.num(Math.max(0, t.threshold - t.signatures))} {s.petition.needMoreSuffix}</span>}
        </div>
        {t.inheritedSupport > 0 && (
          <p className="mt-2 mb-0 text-sm text-ink-mute">
            {f.num(t.inheritedSupport)} {s.petition.inherited} · {f.num(t.directSignatures)} {s.petition.directSign}
          </p>
        )}
        <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-line">
          <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${pct}%` }} />
        </div>
        {(t.takaLost > 0 || t.daysLost > 0) && (
          <p className="mt-4 mb-0 text-sm text-ink-soft">
            {s.petition.signersTotal}{' '}
            {t.takaLost > 0 && <strong className="text-brand">{f.cur}{f.taka(t.takaLost)}</strong>}
            {t.takaLost > 0 && t.daysLost > 0 && ' + '}
            {t.daysLost > 0 && <strong className="text-brand">{f.days(t.daysLost)} {s.common.days}</strong>}
          </p>
        )}
      </section>

      <section className="mt-8">
        <h2 className="text-xl">{s.petition.asked}</h2>
        <div className="mt-3 whitespace-pre-wrap leading-relaxed text-ink-soft">{p.body}</div>
      </section>

      {chain.length > 0 && (
        <section className="mt-8 rounded-lg border border-brand/30 bg-brand-tint p-5">
          <h2 className="text-lg">{s.petition.stepByStep}</h2>
          <p className="mt-1 mb-3 text-sm text-ink-soft">{s.petition.stepNote}</p>
          <ol className="flex flex-wrap items-center gap-2 text-sm">
            <li className="max-w-full truncate rounded-full border border-line bg-paper px-3 py-1 text-ink-mute">{pick(office, lang)}</li>
            {chain.map((o, i) => (
              <li key={o.id} className="flex items-center gap-2">
                <span className="shrink-0 text-brand">›</span>
                <span className={`max-w-full truncate rounded-full border px-3 py-1 ${i === p.rung ? 'border-brand bg-brand text-white' : 'border-line bg-paper text-ink-soft'}`}>
                  {pick(o, lang)}
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}

      <div className="mt-8">
        <SignPetition petitionId={p.id} />
      </div>

      {t.ready && (
        <div className="mt-6">
          <Link href={path(lang, `/petition/${p.id}/print`)}
                className="inline-block rounded-md bg-brand px-5 py-3 font-medium text-white transition hover:bg-brand-deep">
            {s.petition.makePdf}
          </Link>
        </div>
      )}

      {sigs.some(x => x.note) && (
        <section className="mt-10">
          <h2 className="text-xl">{s.petition.whatSignersSaid}</h2>
          <ul className="mt-4 space-y-3">
            {sigs.filter(x => x.note).map(sg => (
              <li key={sg.id} className="rounded-md border border-line p-4">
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
