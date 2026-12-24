import Link from 'next/link'
import { notFound } from 'next/navigation'
import { db } from '@/lib/db-write'
import { fmt } from '@/lib/format'
import { isLang, path, pick, strings, type Lang } from '@/lib/i18n'
import { pageMeta } from '@/lib/seo'
import { flagById } from '@/lib/flags'
import { districtById } from '@/lib/registry/geography'
import { officeById } from '@/lib/registry/offices'

export const revalidate = 30

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params
  const l: Lang = isLang(lang) ? lang : 'bn'
  const s = strings(l)
  return pageMeta(l, '/flagged', `${s.flagged.title} | ${s.brand.name}`, s.flagged.lead)
}

type Row = {
  id: string; districtId: string; officeId: string
  reasons: string[]; flaggers: number; firstFlagged: string | null
}

async function fetchHidden(): Promise<Row[]> {
  if (!db) return []
  const { data } = await db.from('hidden_reports')
    .select('id,district_id,office_id,reasons,flaggers,first_flagged')
    .order('first_flagged', { ascending: false }).limit(200)
  return ((data ?? []) as unknown as Record<string, unknown>[]).map(r => ({
    id: String(r.id), districtId: String(r.district_id), officeId: String(r.office_id),
    reasons: Array.isArray(r.reasons) ? r.reasons.map(String) : [],
    flaggers: Number(r.flaggers) || 0,
    firstFlagged: (r.first_flagged as string | null) ?? null,
  }))
}

/**
 * The public record of what has been pulled and why.
 *
 * A takedown that happens silently is indistinguishable from censorship, and a
 * site that removes reports about the government without saying so has the
 * problem it exists to document. So removals are listed here, with the reason
 * and the count that triggered them.
 *
 * The report's SUBJECT and NARRATIVE are deliberately absent, enforced at the
 * view. Republishing the text of a report pulled for naming a person would
 * defeat the takedown on the page explaining the takedown.
 */
export default async function Flagged({ params }: { params: Promise<{ lang: string }> }) {
  const { lang: raw } = await params
  if (!isLang(raw)) notFound()
  const lang: Lang = raw
  const s = strings(lang)
  const f = fmt(lang)
  const rows = await fetchHidden()

  return (
    <main className="mx-auto max-w-4xl px-5 py-14 sm:px-6">
      <h1 className="text-3xl">{s.flagged.title}</h1>
      <p className="mt-3 max-w-3xl text-ink-soft">{s.flagged.lead}</p>

      <div className="mt-6 border border-line bg-paper-dim p-5">
        <h2 className="text-lg">{s.flagged.howTitle}</h2>
        <p className="mt-2 mb-0 text-sm leading-relaxed text-ink-soft">{s.flagged.how}</p>
        <p className="mt-3 mb-0 text-sm leading-relaxed text-ink-soft">
          <strong className="text-brand">{s.flagged.whyLead}</strong> {s.flagged.why}
        </p>
      </div>

      {rows.length === 0 ? (
        <p className="mt-12 border border-dashed border-line px-6 py-12 text-center text-sm text-ink-mute">
          {s.flagged.none}
        </p>
      ) : (
        <ul className="mt-10 space-y-3">
          {rows.map(r => (
            <li key={r.id} className="border border-line p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <p className="mb-0 font-mono text-sm text-ink-mute">{r.id}</p>
                <p className="tnum mb-0 text-sm text-ink-soft">
                  {f.num(r.flaggers)} {s.flagged.flaggers}
                  {r.firstFlagged && <> · {f.date(r.firstFlagged.slice(0, 10))}</>}
                </p>
              </div>
              <p className="mt-1 mb-2 text-sm text-ink-soft">
                {pick(officeById(r.officeId), lang)} · {pick(districtById(r.districtId), lang)}
              </p>
              <ul className="flex flex-wrap gap-2">
                {r.reasons.map(x => {
                  const spec = flagById(x)
                  return (
                    <li key={x} className="border border-brand/40 bg-brand-tint px-3 py-1 text-xs text-ink-soft">
                      {spec ? pick(spec, lang) : x}
                    </li>
                  )
                })}
              </ul>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-10 text-sm text-ink-mute">
        {s.flagged.appeal}{' '}
        <Link href={path(lang, '/suggest')} className="text-brand underline">{s.nav.suggest}</Link>
      </p>
    </main>
  )
}
