import { notFound } from 'next/navigation'
import { fetchPetition, fetchPetitionTotals, fetchSignatures } from '@/lib/petitions'
import { toSvg } from '@/lib/qr'
import { bnDate, days, taka, toBn } from '@/lib/format'
import { districtById, divisionById } from '@/lib/registry/geography'
import { escalationPath, officeById } from '@/lib/registry/offices'
import PrintButton from '@/app/[lang]/r/[id]/print/PrintButton'

export const revalidate = 30

const SITE = 'https://somossha.me'

/**
 * The filed document.
 *
 * Formatted as a Bangladeshi official application (আবেদনপত্র) rather than a web
 * printout, because it has to survive being handed across a desk: addressee
 * block, subject line, body, signature count, and a QR that lets the receiving
 * officer verify the signatures are real rather than typed in by the petitioner.
 *
 * Browser-printed for the same reason the report PDF is: no JS PDF toolkit
 * shapes Bangla conjuncts correctly without a hand-subsetted font.
 */
export default async function PetitionPrint({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const p = await fetchPetition(id)
  if (!p) notFound()

  const [t, sigs] = await Promise.all([fetchPetitionTotals(id), fetchSignatures(id, 500)])
  const url = `${SITE}/petition/${p.id}`
  const qr = toSvg(url, { margin: 2 })
  const office = officeById(p.officeId)
  const to = officeById(p.addressedTo)
  const chain = escalationPath(p.officeId)

  return (
    <main className="mx-auto max-w-[820px] bg-white px-10 py-10 text-[13px] leading-relaxed text-black">
      <PrintButton />

      <header className="flex items-start justify-between gap-8 border-b-2 border-black pb-5">
        <div>
          <p className="mb-1 text-[22px] font-extrabold tracking-tight">সমস্যা</p>
          <p className="mb-2 text-[11px] text-neutral-600">নাগরিকের হিসাব · somossha.me</p>
          <h1 className="mb-1 text-[17px] font-bold">নাগরিক আবেদনপত্র</h1>
          <p className="mb-0 text-[11px] text-neutral-600">
            আবেদন নম্বর <span className="font-mono font-bold">{p.id}</span> · তারিখ: {bnDate(new Date().toISOString().slice(0, 10))}
          </p>
        </div>
        <div className="shrink-0 text-center">
          <div className="h-[104px] w-[104px]" dangerouslySetInnerHTML={{ __html: qr }} />
          <p className="mt-1 mb-0 text-[9px] text-neutral-600">স্ক্যান করে সইসমূহ<br />যাচাই করুন</p>
        </div>
      </header>

      <section className="mt-6">
        <p className="mb-1 font-bold">বরাবর,</p>
        <p className="mb-0 pl-4">{to?.bn}</p>
        <p className="mb-0 pl-4">
          {p.upazila ? `${p.upazila}, ` : ''}{districtById(p.districtId)?.bn}, {divisionById(p.divisionId)?.bn}
        </p>
      </section>

      <section className="mt-5">
        <p className="mb-1">
          <span className="font-bold">বিষয়:</span> {p.title}
        </p>
        <p className="mb-0">
          <span className="font-bold">সংশ্লিষ্ট দপ্তর:</span> {office?.bn}
        </p>
      </section>

      <section className="mt-5">
        <p className="mb-2">জনাব,</p>
        <p className="mb-3 whitespace-pre-wrap">{p.body}</p>
        <p className="mb-0">
          উপরোক্ত বিষয়ে <strong>{toBn(t.signatures)} জন</strong> নাগরিক এই আবেদনে সম্মতি জানিয়েছেন।
          {(t.takaLost > 0 || t.daysLost > 0) && (
            <> তাঁদের হিসাব অনুযায়ী এ পর্যন্ত মোট ক্ষতির পরিমাণ{' '}
              {t.takaLost > 0 && <strong>৳{taka(t.takaLost)}</strong>}
              {t.takaLost > 0 && t.daysLost > 0 && ' এবং '}
              {t.daysLost > 0 && <strong>{days(t.daysLost)} কর্মদিবস</strong>}।</>
          )}
          {' '}বিষয়টি তদন্ত করে প্রয়োজনীয় ব্যবস্থা গ্রহণের জন্য বিনীত আবেদন জানানো হলো।
        </p>
      </section>

      <section className="mt-6">
        <h2 className="mb-2 border-b border-neutral-400 pb-1 text-[13px] font-bold">সংক্ষিপ্ত পরিসংখ্যান</h2>
        <table className="w-full border-collapse">
          <tbody>
            {([
              ['মোট সইকারী', `${toBn(t.signatures)} জন`],
              ['সইয়ের লক্ষ্যমাত্রা', `${toBn(t.threshold)} জন`],
              ...(t.takaLost > 0 ? [['সইকারীদের মোট আর্থিক ক্ষতি', `৳ ${taka(t.takaLost)}`]] : []),
              ...(t.daysLost > 0 ? [['সইকারীদের মোট নষ্ট সময়', `${days(t.daysLost)} দিন`]] : []),
              ['আবেদন শুরু', bnDate(p.createdAt.slice(0, 10))],
              ['ঊর্ধ্বতন ধাপসমূহ', chain.map(o => o.bn).join(' > ') || 'প্রযোজ্য নয়'],
            ] as [string, string][]).map(([k, v]) => (
              <tr key={k} className="border-b border-neutral-300">
                <td className="py-1.5 pr-4 align-top text-neutral-700">{k}</td>
                <td className="py-1.5 text-right font-semibold">{v}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {sigs.some(s => s.note) && (
        <section className="mt-6">
          <h2 className="mb-2 border-b border-neutral-400 pb-1 text-[13px] font-bold">সইকারীদের বক্তব্য</h2>
          <ol className="list-decimal space-y-1.5 pl-5">
            {sigs.filter(s => s.note).slice(0, 40).map(s => (
              <li key={s.id} className="text-[12px]">
                {s.note}
                {(s.takaLost || s.daysLost) && (
                  <span className="text-neutral-600">
                    {' ('}{s.takaLost ? `৳${taka(s.takaLost)}` : ''}
                    {s.takaLost && s.daysLost ? ', ' : ''}
                    {s.daysLost ? `${toBn(s.daysLost)} দিন` : ''}{')'}
                  </span>
                )}
              </li>
            ))}
          </ol>
          <p className="mt-2 mb-0 text-[10px] text-neutral-600">
            সইকারীদের পরিচয় প্রকাশ করা হয় না। প্রতিটি সই একজন স্বতন্ত্র ব্যক্তির,
            এবং উপরের কিউআর কোড স্ক্যান করে মোট সংখ্যা যাচাই করা যাবে।
          </p>
        </section>
      )}

      <section className="mt-8">
        <p className="mb-0">নিবেদক,</p>
        <p className="mb-0 font-semibold">{toBn(t.signatures)} জন নাগরিক</p>
        <p className="mb-0 text-[11px] text-neutral-600">
          {p.upazila ? `${p.upazila}, ` : ''}{districtById(p.districtId)?.bn}
        </p>
      </section>

      <footer className="mt-8 border-t-2 border-black pt-4 text-[10px] leading-snug text-neutral-600">
        <p className="mb-1">
          <span className="font-semibold text-black">যাচাই:</span>{' '}
          <span className="font-mono">{url}</span>
        </p>
        <p className="mb-0">
          সমস্যা একটি স্বাধীন নাগরিক হিসাব, কোনো সরকারি অভিযোগ কর্তৃপক্ষ নয়। এই আবেদনপত্রটি
          নাগরিকদের স্বেচ্ছায় দেওয়া সইয়ের ভিত্তিতে তৈরি। কোনো ব্যক্তির নাম বা পরিচয় এখানে প্রকাশ করা হয়নি।
        </p>
      </footer>
    </main>
  )
}
