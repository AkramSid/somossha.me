import { notFound } from 'next/navigation'
import { fetchPetition, fetchPetitionTotals, fetchSignatures } from '@/lib/petitions'
import { QR_BRAND, toSvg } from '@/lib/qr'
import { bnDate, days, taka, toBn } from '@/lib/format'
import { districtById, divisionById } from '@/lib/registry/geography'
import { upazilaLabel } from '@/lib/registry/upazilas'
import { escalationPath, officeById } from '@/lib/registry/offices'
import PrintButton from '@/app/[lang]/r/[id]/print/PrintButton'
import PrintFrame, { PrintTag } from '@/components/PrintFrame'

/** A duplicate of the page it prints, so it is kept out of the index. robots.txt
 *  stops the crawl; this stops an index entry arriving from an external link. */
/** The id goes in the title because the title is the saved PDF's filename.
 *  Same reasoning as the report print view; see app/[lang]/r/[id]/print. */
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return { title: `somossha-petition-${id}`, robots: { index: false, follow: false } }
}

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
  // Brand-coloured, but the DARKEST tone in the ramp rather than #ff3d00. These
  // are photocopied in offices, and a scanner needs luminance contrast, not hue.
  // See QR_BRAND in lib/qr.ts.
  // The house code. Same reasoning as the report document: see that file.
  const qr = toSvg(url, { margin: 2, dark: QR_BRAND, finder: QR_BRAND, finderCore: '#000', look: 'soft' })
  const office = officeById(p.officeId)
  const to = officeById(p.addressedTo)
  const chain = escalationPath(p.officeId)

  return (
    <main className="doc-page relative mx-auto max-w-[820px] bg-white px-12 pt-14 pb-14 text-[13px] leading-relaxed text-black">
      <PrintButton />
      <PrintFrame />

      <header className="flex items-start justify-between gap-8 border-b-2 border-brand pb-5">
        <div className="min-w-0">
          {/* In flow, not fixed. A fixed tag is clipped to the page area and
              lands on top of the text on continuation sheets. */}
          <div className="mb-3"><PrintTag /></div>
          <h1 className="mb-1 text-[19px] leading-tight font-extrabold tracking-tight">নাগরিক আবেদনপত্র</h1>
          {/* Public law, quoted as the standing this petition rests on. It is
              the duty the petition is asking to be performed, so it belongs at
              the top rather than buried in the body. */}
          <p className="mb-3 max-w-[46ch] border-l-2 border-brand/50 pl-3 text-[10.5px] leading-snug text-neutral-700 italic">
            সংবিধানের ২১(২) অনুচ্ছেদ: প্রজাতন্ত্রের কর্মে নিযুক্ত প্রত্যেক ব্যক্তির
            কর্তব্য সর্বদা জনগণের সেবা করিতে সচেষ্ট থাকা।
          </p>
          <p className="mb-0 text-[11px] text-neutral-700">
            <span className="font-semibold">আবেদন নম্বর:</span>{' '}
            <span className="font-mono font-bold">{p.id}</span>
            <span className="mx-1.5 text-neutral-400">·</span>
            <span className="font-semibold">তারিখ:</span> {bnDate(new Date().toISOString().slice(0, 10))}
          </p>
        </div>
        <div className="shrink-0 text-center">
          <div className="print-ink h-[124px] w-[124px]" dangerouslySetInnerHTML={{ __html: qr }} />
          <p className="mt-1 mb-0 text-[9px] leading-snug text-neutral-600">
            স্ক্যান করে সই ও<br />আবেদন যাচাই করুন
          </p>
        </div>
      </header>

      <section className="mt-5 border-b border-neutral-300 pb-4">
        <p className="mb-1 text-[11px] font-semibold tracking-wide text-neutral-600 uppercase">যাঁদের পক্ষে</p>
        <p className="mb-0">
          <strong>{toBn(t.signatures)} জন নাগরিক</strong>
          {', '}{p.upazila ? `${upazilaLabel(p.upazila, 'bn')}, ` : ''}{districtById(p.districtId)?.bn}, {divisionById(p.divisionId)?.bn}
        </p>
        <p className="mb-0 text-[11px] text-neutral-600">
          সইকারীদের পরিচয় প্রকাশ করা হয় না। প্রতিটি সই একজন স্বতন্ত্র ব্যক্তির।
        </p>
      </section>

      <section className="mt-6">
        <p className="mb-1 font-bold">বরাবর,</p>
        <p className="mb-0 pl-4">{to?.bn}</p>
        <p className="mb-0 pl-4">
          {p.upazila ? `${upazilaLabel(p.upazila, 'bn')}, ` : ''}{districtById(p.districtId)?.bn}, {divisionById(p.divisionId)?.bn}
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

      {/* Relief sought. A petition that names a remedy is worth more than one
          that records a grievance, which is the same reasoning behind the
          escalation ladder on the report page. These four are the asks that
          follow from what this ledger records; anything case-specific belongs
          in the body above, written by the petitioner. */}
      <section className="mt-6">
        <h2 className="mb-2 border-b border-brand/40 pb-1 text-[13px] font-bold">প্রার্থিত প্রতিকার</h2>
        <ol className="mb-0 list-[bengali] space-y-1.5 pl-5">
          <li>উপরোক্ত বিষয়ে নিরপেক্ষ তদন্ত এবং দায়ীদের বিরুদ্ধে বিধি অনুযায়ী ব্যবস্থা গ্রহণ।</li>
          {t.takaLost > 0 && (
            <li>নির্ধারিত ফি-র অতিরিক্ত আদায় করা অর্থ ফেরত প্রদান এবং প্রতিটি আদায়ের বিপরীতে রসিদ প্রদান নিশ্চিত করা।</li>
          )}
          <li>
            সংশ্লিষ্ট দপ্তরের সিটিজেন চার্টার, অর্থাৎ প্রতিটি সেবার নির্ধারিত ফি ও নির্ধারিত সময়সীমা,
            দপ্তরে দৃশ্যমান স্থানে ও অনলাইনে প্রকাশ করা।
          </li>
          <li>
            গৃহীত ব্যবস্থা সম্পর্কে ৩০ (ত্রিশ) দিনের মধ্যে লিখিতভাবে অবহিত করা,
            অভিযোগ প্রতিকার ব্যবস্থার (GRS) নির্ধারিত সময়সীমা অনুযায়ী।
          </li>
        </ol>
      </section>

      <section className="mt-6">
        <h2 className="mb-2 border-b border-brand/40 pb-1 text-[13px] font-bold">সংক্ষিপ্ত পরিসংখ্যান</h2>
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
          <h2 className="mb-2 border-b border-brand/40 pb-1 text-[13px] font-bold">সইকারীদের বক্তব্য</h2>
          <ol className="list-[bengali] space-y-1.5 pl-5">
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
          {p.upazila ? `${upazilaLabel(p.upazila, 'bn')}, ` : ''}{districtById(p.districtId)?.bn}
        </p>
      </section>

      {/* The escalation ladder, doubling as the copies list. Every rung above
          the office complained about is an authority that can act on it, which
          is exactly what a cc list on a Bangladeshi petition is for. */}
      {chain.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-2 border-b border-brand/40 pb-1 text-[13px] font-bold">
            অনুলিপি, অবগতি ও প্রয়োজনীয় ব্যবস্থার জন্য
          </h2>
          <ol className="mb-0 list-[bengali] space-y-1 pl-5 text-[12px]">
            {chain.map(o => <li key={o.id}>{o.bn}</li>)}
          </ol>
        </section>
      )}

      <footer className="mt-8 border-t-2 border-brand pt-4 text-[10px] leading-snug text-neutral-600">
        <p className="mb-1">
          <span className="font-semibold text-black">যাচাই:</span>{' '}
          <a href={url} className="print-ink font-mono text-brand no-underline">{url}</a>
        </p>
        <p className="mb-0">
          সমস্যা একটি স্বাধীন নাগরিক হিসাব, কোনো সরকারি অভিযোগ কর্তৃপক্ষ নয়। এই আবেদনপত্রটি
          নাগরিকদের স্বেচ্ছায় দেওয়া সইয়ের ভিত্তিতে তৈরি। কোনো ব্যক্তির নাম বা পরিচয় এখানে প্রকাশ করা হয়নি।
        </p>
      </footer>
    </main>
  )
}
