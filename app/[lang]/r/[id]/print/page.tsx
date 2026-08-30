import { notFound } from 'next/navigation'
import { fetchReport } from '@/lib/db'
import { QR_BRAND, toSvg } from '@/lib/qr'
import { bnDate, days, people, taka, toBn } from '@/lib/format'
import { AMOUNT_BASIS, EVIDENCE_KINDS, STATES } from '@/lib/model/report'
import { categoryById } from '@/lib/registry/categories'
import { districtById, divisionById } from '@/lib/registry/geography'
import { upazilaLabel } from '@/lib/registry/upazilas'
import { ancestry, officeById } from '@/lib/registry/offices'
import PrintButton from './PrintButton'

/**
 * THE TITLE IS THE FILENAME. Every browser names a "Save as PDF" after
 * document.title, so with the layout's title inheriting through, every report
 * anyone exported landed as "সমস্যা _ সরকারি দপ্তরের জবাবদিহি.pdf". Save two
 * and the second is "(1)". That is the wrong artefact to hand a UNO, who ends
 * up with a folder of identically-named files and no way to tell which
 * complaint is which without opening each one.
 *
 * So the id goes in the title, and in ASCII: this file gets attached to mail,
 * uploaded to government portals and copied onto Windows machines, and a Bangla
 * filename survives none of that reliably. The page is still entirely Bangla;
 * only its name is transliterated.
 *
 * Still noindex. It duplicates the page it prints, robots.txt stops the crawl,
 * and this stops an index entry arriving from an external link.
 */
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return { title: `somossha-${id}`, robots: { index: false, follow: false } }
}

export const revalidate = 60

const SITE = 'https://somossha.me'

/**
 * The submittable evidence document.
 *
 * Produced by the browser's own print engine rather than a PDF library, for one
 * decisive reason: Bangla. Every JS PDF toolkit either cannot shape Bangla
 * conjuncts or needs a subsetted font embedded by hand, and a document handed to
 * a government office with broken যুক্তাক্ষর is worse than no document. The
 * browser already has a correct shaper and produces real vector text.
 *
 * The QR is generated server-side by lib/qr.ts and inlined as SVG, so the page
 * makes no network request at print time and the code stays sharp on paper.
 */
export default async function PrintView({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const r = await fetchReport(id)
  if (!r) notFound()

  const url = `${SITE}/r/${r.id}`
  // The house code: brand field, brand rings, pure black cores.
  //
  // The three corner squares are what a scanner locates the symbol by before
  // it has decoded anything, so the deepest contrast on the sheet goes there
  // and nowhere else. Putting it in the CORE rather than the whole eye is what
  // lets the ring stay brand: the 1:1:3:1:1 run only needs ring and core to
  // binarise dark, and #b32b00 flattens to 38% grey on a photocopier, which is
  // not close to any threshold.
  //
  // Level M, so this payload is a 29-module symbol rather than the 33 an
  // emblem knockout would have forced, which is about a tenth of a millimetre
  // more module on the printed page. See `toSvg`, and scripts/qr-verify.mjs,
  // which decodes this exact geometry in colour, in greyscale and at one bit.
  const qr = toSvg(url, { margin: 2, dark: QR_BRAND, finder: QR_BRAND, finderCore: '#000', look: 'soft' })
  const office = officeById(r.officeId)
  const state = Object.values(STATES).find(s => s.id === r.state)

  const rows: [string, string][] = []
  if (r.takaLost > 0) rows.push(['নাগরিকের আর্থিক ক্ষতি', `৳ ${taka(r.takaLost)}`])
  if (r.officialFee)  rows.push(['সরকারি নির্ধারিত ফি', `৳ ${taka(r.officialFee)}`])
  if (r.amountAsked)  rows.push(['দাবিকৃত অর্থ', `৳ ${taka(r.amountAsked)}`])
  if (r.amountPaid)   rows.push(['প্রদত্ত অর্থ', `৳ ${taka(r.amountPaid)}`])
  if (r.daysCounted > 0) rows.push(['নষ্ট হওয়া সময়', `${days(r.daysCounted)} দিন`])
  if (r.trips)        rows.push(['দপ্তরে যাতায়াত', `${toBn(r.trips)} বার`])
  if (r.publicAmount > 0) rows.push([
    'সংশ্লিষ্ট সরকারি অর্থ (অনুমান)',
    `৳ ${taka(r.publicAmount)}, উৎস: ${AMOUNT_BASIS.find(b => b.id === r.publicBasis)?.bn ?? 'উল্লেখ নেই'}`,
  ])
  if (r.peopleAffected > 0) rows.push(['ক্ষতিগ্রস্ত মানুষ', `${people(r.peopleAffected)} জন`])
  if (r.projectRef)   rows.push(['প্রকল্প / দরপত্র সূত্র', r.projectRef])

  return (
    <main className="doc-page mx-auto max-w-[820px] bg-white px-10 py-10 text-[13px] leading-relaxed text-black">
      <PrintButton />

      {/* Brand rules, not black. The header rule ran into the brand page frame at
          the corner and the two read as a mistake; the document now has one
          accent colour and black is left to the text. */}
      <header className="print-ink flex items-start justify-between gap-8 border-b-2 border-brand pb-5">
        <div>
          {/* `print-ink` on everything coloured here: a print engine drops
              backgrounds and tints by default, and a masthead that is brand
              orange on screen and grey on paper is not a masthead. */}
          <p className="print-ink mb-1 text-[22px] font-extrabold tracking-tight text-brand">সমস্যা</p>
          {/* The domain in the two tones it carries everywhere else, and a
              sub-line that says what the document is FOR. It read "নাগরিকের
              হিসাব", which describes the website to somebody already holding a
              page from it; this names the thing the office receiving it is being
              asked to answer to, and matches the site's own title line. */}
          <p className="mb-2 text-[11px] text-neutral-600">
            সরকারি দপ্তরের জবাবদিহি ·{' '}
            <span className="font-semibold text-black">somossha</span>
            <span className="print-ink font-semibold text-brand">.me</span>
          </p>
          <h1 className="mb-1 text-[17px] font-bold">নাগরিক অভিযোগ প্রতিবেদন</h1>
          <p className="mb-0 text-[11px] text-neutral-600">
            প্রতিবেদন আইডি <span className="font-mono font-bold">{r.id}</span> · অবস্থা: {state?.bn}
          </p>
        </div>
        <div className="shrink-0 text-center">
          <div className="print-ink h-[124px] w-[124px]" dangerouslySetInnerHTML={{ __html: qr }} />
          <p className="mt-1 mb-0 text-[9px] text-neutral-600">স্ক্যান করে<br />সরাসরি যাচাই করুন</p>
        </div>
      </header>

      <Section title="১. অভিযোগের বিষয়">
        <p className="mb-2 text-[15px] font-semibold">{r.subject}</p>
        <Grid items={[
          ['ঘটনার তারিখ', bnDate(r.occurredOn) + (r.ongoing ? ' (এখনো চলমান)' : '')],
          ['অভিযোগের ধরন', r.categories.map(c => categoryById(c)?.bn ?? c).join(', ')],
          ['প্রতিবেদন তৈরি', bnDate(r.createdAt.slice(0, 10))],
        ]} />
      </Section>

      <Section title="২. সংশ্লিষ্ট দপ্তর">
        <Grid items={[
          ['দপ্তর', office?.bn ?? r.officeId],
          ...(r.officeDetail ? [['নির্দিষ্ট কার্যালয়', r.officeDetail] as [string, string]] : []),
          ...(r.role ? [['সংশ্লিষ্ট পদ', r.role] as [string, string]] : []),
          ['প্রশাসনিক অবস্থান', ancestry(r.officeId).map(o => o.bn).reverse().join(' → ')],
          ['জেলা ও বিভাগ', `${upazilaLabel(r.upazila, 'bn') ? upazilaLabel(r.upazila, 'bn') + ', ' : ''}${districtById(r.districtId)?.bn}, ${divisionById(r.divisionId)?.bn}`],
        ]} />
        <p className="mt-2 mb-0 text-[10px] text-neutral-600">
          এই প্রতিবেদনে কোনো ব্যক্তির নাম উল্লেখ করা হয়নি, শুধুমাত্র পদ ও দপ্তর।
        </p>
      </Section>

      {rows.length > 0 && (
        <Section title="৩. ক্ষতির হিসাব">
          <table className="w-full border-collapse">
            <tbody>
              {rows.map(([k, v]) => (
                <tr key={k} className="border-b border-neutral-300">
                  <td className="py-1.5 pr-4 align-top text-neutral-700">{k}</td>
                  <td className="py-1.5 text-right font-semibold whitespace-nowrap">{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 mb-0 text-[10px] leading-snug text-neutral-600">
            নাগরিকের ক্ষতি ও সরকারি অর্থের অঙ্ক আলাদাভাবে দেখানো হয়েছে এবং কখনো যোগ করা হয় না।
            প্রথমটি প্রত্যক্ষ অভিজ্ঞতা বা রসিদভিত্তিক; দ্বিতীয়টি উল্লিখিত সূত্রভিত্তিক অনুমান।
          </p>
        </Section>
      )}

      <Section title="৪. ঘটনার বিবরণ">
        <p className="mb-0 whitespace-pre-wrap">{r.narrative}</p>
      </Section>

      <Section title="৫. প্রমাণ ও সমর্থন">
        <Grid items={[
          ['উপস্থাপিত প্রমাণ', r.evidenceKinds.map(k => EVIDENCE_KINDS.find(e => e.id === k)?.bn ?? k).join(', ')],
          ['নাগরিক সমর্থন', `${toBn(r.confirms)} জন সমর্থন · ${toBn(r.disputes)} জন দ্বিমত`],
          ['নিষ্পত্তি', r.resolved ? 'দপ্তর সমাধান করেছে' : 'এখনো নিষ্পত্তি হয়নি'],
        ]} />
      </Section>

      <Section title="৬. আবেদন">
        <p className="mb-0">
          উপরোক্ত বিবরণ ও হিসাবের ভিত্তিতে সংশ্লিষ্ট কর্তৃপক্ষের কাছে বিষয়টি তদন্ত করে
          প্রয়োজনীয় ব্যবস্থা গ্রহণের জন্য বিনীত আবেদন জানানো হলো। এই প্রতিবেদনের সর্বশেষ
          অবস্থা উপরের কিউআর কোড স্ক্যান করে অথবা নিচের ঠিকানায় যেকোনো সময় যাচাই করা যাবে।
        </p>
      </Section>

      <footer className="print-ink mt-8 border-t-2 border-brand pt-4 text-[10px] leading-snug text-neutral-600">
        {/* A real anchor, so the address is clickable in the PDF rather than a
            string to retype. Browser print engines carry <a href> through to the
            PDF as a live link. No underline: the brand colour already says it is
            one, and an underline under a monospace URL at 10px closes up the
            descenders. */}
        <p className="mb-1">
          <span className="font-semibold text-black">যাচাই:</span>{' '}
          <a href={url} className="print-ink font-mono text-brand no-underline">{url}</a>
        </p>
        <p className="mb-0">
          সমস্যা একটি স্বাধীন নাগরিক হিসাব, কোনো সরকারি অভিযোগ কর্তৃপক্ষ নয়। অভিযোগ মানেই
          দোষ প্রমাণিত নয়। এই বিবরণ নাগরিকের নিজস্ব বক্তব্য, কোনো তদন্তপ্রাপ্ত বা প্রমাণিত
          সিদ্ধান্ত নয়। আপত্তি জানানোর ব্যবস্থা রয়েছে এবং নির্দিষ্টসংখ্যক আপত্তিতে প্রতিবেদনটি
          স্বয়ংক্রিয়ভাবে জনসমক্ষ থেকে সরে যায়। সংশ্লিষ্ট দপ্তরের জবাব দেওয়ার অধিকার সবসময়
          উন্মুক্ত থাকে এবং সেই জবাব সম্পাদনা করার সুযোগ সমস্যার নেই। অভিযোগকারীর পরিচয়
          এনক্রিপ্টেড অবস্থায় সংরক্ষিত।
        </p>
      </footer>
    </main>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-6">
      <h2 className="mb-2 border-b border-neutral-400 pb-1 text-[13px] font-bold">{title}</h2>
      {children}
    </section>
  )
}

function Grid({ items }: { items: [string, string][] }) {
  return (
    <table className="w-full border-collapse">
      <tbody>
        {items.map(([k, v]) => (
          <tr key={k}>
            <td className="w-[38%] py-1 pr-4 align-top text-neutral-700">{k}</td>
            <td className="py-1 align-top font-medium">{v}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
