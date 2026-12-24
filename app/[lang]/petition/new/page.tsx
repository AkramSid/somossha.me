import { notFound } from 'next/navigation'
import { fetchReportsForPicker } from '@/lib/db'
import { isLang, strings, type Lang } from '@/lib/i18n'
import { pageMeta } from '@/lib/seo'
import NewPetitionForm from '@/components/NewPetitionForm'

export const revalidate = 30

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params
  const l: Lang = isLang(lang) ? lang : 'bn'
  const s = strings(l)
  return pageMeta(l, '/petition/new', `${s.petition.newTitle} | ${s.brand.name}`)
}

/**
 * Server shell. The published reports are fetched here and handed to the form,
 * so the picker can prefill without a round trip once the page is up.
 */
export default async function NewPetitionPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang: raw } = await params
  if (!isLang(raw)) notFound()
  const lang: Lang = raw
  const reports = await fetchReportsForPicker()
  return <NewPetitionForm lang={lang} reports={reports} />
}
