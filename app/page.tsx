import Link from 'next/link'
import { fetchTotals } from '@/lib/db'
import { days, taka, toBn } from '@/lib/format'
import { CATEGORIES } from '@/lib/taxonomy'

// Until the database and the review queue exist there are no real reports, so the
// figures below come from placeholder rows. A live public page must say so plainly:
// a ledger that has ever shown invented numbers as genuine has nothing left to sell.
// Real reports now, read from the database. The banner stays until the first
// reviewed report exists — an empty ledger should say it is empty, not look broken.
export const revalidate = 60

export default async function Home() {
  const { totals: t, ok } = await fetchTotals()
  const PRE_LAUNCH = t.reports === 0

  return (
    <main className="mx-auto max-w-3xl px-6 py-16">
      {PRE_LAUNCH && (
        <p className="mb-10 rounded-md border border-signal-dim bg-signal/5 px-4 py-3 text-sm text-signal">
          প্রস্তুতি চলছে। এখনো কোনো <strong>যাচাই করা</strong> রিপোর্ট নেই, তাই হিসাব শূন্য।
          প্রতিটি রিপোর্ট প্রকাশের আগে যাচাই করা হয় — যাচাই না হওয়া পর্যন্ত কোনো সংখ্যা এখানে যোগ হয় না।
        </p>
      )}
      <header className="mb-16">
        {/* The pun is the brand: the first সমস্যা is the logotype. */}
        <h1 className="text-3xl font-bold tracking-tight">
          <span className="text-signal">সমস্যা</span>
        </h1>
        <p className="mt-3 text-lg text-paper-dim">
          <span className="text-signal">সমস্যা</span>ই সব সমস্যার সমাধান।
        </p>
      </header>

      {/* Two currencies, one sentence. Both exist from day one by design —
          a দিন counter added later starts at zero and reads as broken. */}
      <section className="rounded-lg border border-line bg-ink-soft p-8">
        <p className="text-xl leading-relaxed sm:text-2xl">
          <span className="font-semibold text-signal">৳{taka(t.taka)}</span>
          <span className="text-paper-dim"> এবং </span>
          <span className="font-semibold text-signal">{days(t.days)} দিন</span>
          <span className="text-paper-dim">, নাগরিকের জীবন থেকে।</span>
        </p>
        <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-2 text-sm text-paper-dim">
          {!ok && <div className="w-full text-signal-dim">হিসাব এই মুহূর্তে পাওয়া যাচ্ছে না।</div>}
          <div><dt className="inline">যাচাই করা রিপোর্ট </dt><dd className="inline text-paper">{toBn(t.reports)}</dd></div>
          <div><dt className="inline">দাবি প্রত্যাখ্যান করেছেন </dt><dd className="inline text-paper">{toBn(t.refused)}</dd></div>
        </dl>
      </section>

      <section className="mt-10">
        <h2 className="text-sm font-medium uppercase tracking-wider text-paper-dim">কী কী রিপোর্ট করা যায়</h2>
        <ul className="mt-4 flex flex-wrap gap-2">
          {CATEGORIES.map(c => (
            <li key={c.id} className="rounded-full border border-line px-3 py-1 text-sm text-paper-dim">
              {c.bn}
            </li>
          ))}
        </ul>
        <p className="mt-4 max-w-prose text-sm leading-relaxed text-paper-dim">
          ঘুষ এখানে অনেকগুলো ধরনের একটি — একমাত্র ধরন নয়। অতিরিক্ত ফি, রসিদ ছাড়া টাকা,
          অনুপস্থিতি, ইচ্ছাকৃত বিলম্ব বা সেবা প্রত্যাখ্যান — যেটিই হোক, হিসাবটি থেকে যায়।
        </p>
      </section>

      <div className="mt-10">
        <Link
          href="/report"
          className="inline-block rounded-md bg-signal px-5 py-3 font-medium text-ink transition hover:bg-signal/90"
        >
          আপনার সমস্যাটি লিখুন
        </Link>
      </div>

      <footer className="mt-20 border-t border-line pt-6 text-xs leading-relaxed text-paper-dim">
        <p>
          অভিযোগ মানেই দোষ প্রমাণিত নয়। সমস্যা একটি নাগরিক হিসাব, কোনো সরকারি
          অভিযোগ কর্তৃপক্ষ নয়। প্রকাশের আগে প্রতিটি রিপোর্ট যাচাই করা হয়।
        </p>
        <p className="mt-2">
          কোনো ব্যক্তির নাম বা ছবি এখানে প্রকাশ করা হয় না — শুধু পদ ও দপ্তর।
        </p>
      </footer>
    </main>
  )
}
