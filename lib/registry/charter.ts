/**
 * What a government service is SUPPOSED to cost, and how long it is SUPPOSED
 * to take, taken from the government's own published figures.
 *
 * WHY THIS EXISTS, and it is the answer to a distribution problem rather than a
 * content one. Measured 2026-09-11: 230 landings, 20 form opens, 0 reports ever
 * filed by a member of the public. The site asked a stranger to perform an act
 * that 89.7% of people who paid a bribe never perform, for an anonymous site
 * they had never heard of, in exchange for nothing, and it had nothing to show
 * them until other people had already filed. A ledger is worthless at zero rows
 * and that is exactly where it starts.
 *
 * This inverts the ask. The most-searched Bangla question about every one of
 * these services is "কত টাকা, কত দিন", nobody publishes a clean correct answer,
 * and the highest-ranking answer on Quora for the passport version of it is
 * both wrong and recommends using a দালাল. So the page answers the question the
 * visitor already came for, and the report becomes the second step: you have
 * just read the official number, now tell us the real one.
 *
 * The site is then useful at zero reports, which is the only way out of the
 * cold start. And the gap between the printed figure and the real one is the
 * product: `charter_gap` and `reports.charterDays` have been collecting the
 * second half of that comparison since migration 0017 without the first half
 * ever being published.
 *
 * ---
 *
 * THE RULE FOR THIS FILE, and it is not negotiable. See rule F2 in
 * `~/second-brain/raw/Somossha Outreach/campaign-citizens.md`.
 *
 * EVERY figure here comes from a government source, with that source's URL and
 * its own last-updated date recorded beside it. Never from a blog, a news
 * article, a search summary or memory. A wrong number on a page built to rank
 * in Bangla search is a permanent, searchable argument that this project does
 * not know what it is talking about, and it hands any office a free reply.
 *
 * When a source page is old, `caveat` says so on the page itself rather than
 * hiding it. A reader who can see the date can judge the number; a reader who
 * cannot has been misled by omission.
 */

export type FeeRow = {
  /** What is being paid for. */
  bn: string
  en: string
  /** The amount, already in the numerals of its language. Free is a value. */
  feeBn: string
  feeEn: string
}

export type Service = {
  id: string
  bn: string
  en: string
  /** Which registry office this service belongs to, for the report link. */
  officeId: string
  /** One line under the heading. Plain, no selling. */
  leadBn: string
  leadEn: string
  rows: readonly FeeRow[]
  /** The headline day count, as the charter words it. */
  daysBn: string
  daysEn: string
  /** Anything about the day count a reader would otherwise get wrong. */
  daysNoteBn?: string
  daysNoteEn?: string
  source: {
    url: string
    bn: string
    en: string
    /** The source page's OWN stamp, not the day it was read. */
    dateBn: string
    dateEn: string
  }
  caveatBn?: string
  caveatEn?: string
}

export const SERVICES: readonly Service[] = [
  {
    id: 'passport',
    bn: 'ই-পাসপোর্ট',
    en: 'E-passport',
    officeId: 'passport',
    leadBn: 'নতুন আবেদন ও রি-ইস্যু, দুটোর ফি একই। সব অঙ্কে ১৫% ভ্যাট ধরা আছে।',
    leadEn: 'The same fees apply to a new application and to a re-issue. Every amount includes 15% VAT.',
    rows: [
      { bn: '৪৮ পাতা, ৫ বছর, সাধারণ',        en: '48 pages, 5 years, regular',       feeBn: '৪,০২৫ টাকা',  feeEn: 'BDT 4,025' },
      { bn: '৪৮ পাতা, ৫ বছর, জরুরি',          en: '48 pages, 5 years, express',       feeBn: '৬,৩২৫ টাকা',  feeEn: 'BDT 6,325' },
      { bn: '৪৮ পাতা, ৫ বছর, অতি জরুরি',      en: '48 pages, 5 years, super express', feeBn: '৮,৬২৫ টাকা',  feeEn: 'BDT 8,625' },
      { bn: '৪৮ পাতা, ১০ বছর, সাধারণ',       en: '48 pages, 10 years, regular',      feeBn: '৫,৭৫০ টাকা',  feeEn: 'BDT 5,750' },
      { bn: '৪৮ পাতা, ১০ বছর, জরুরি',         en: '48 pages, 10 years, express',      feeBn: '৮,০৫০ টাকা',  feeEn: 'BDT 8,050' },
      { bn: '৪৮ পাতা, ১০ বছর, অতি জরুরি',     en: '48 pages, 10 years, super express',feeBn: '১০,৩৫০ টাকা', feeEn: 'BDT 10,350' },
      { bn: '৬৪ পাতা, ৫ বছর, সাধারণ',        en: '64 pages, 5 years, regular',       feeBn: '৬,৩২৫ টাকা',  feeEn: 'BDT 6,325' },
      { bn: '৬৪ পাতা, ১০ বছর, সাধারণ',       en: '64 pages, 10 years, regular',      feeBn: '৮,০৫০ টাকা',  feeEn: 'BDT 8,050' },
    ],
    daysBn: 'অতি জরুরি ২ কর্মদিবস, জরুরি ৭ কর্মদিবস, সাধারণ ১৫ কর্মদিবস',
    daysEn: 'Super express 2 working days, express 7, regular 15',
    daysNoteBn: 'এই সময়সীমা শর্তযুক্ত। চার্টারের ভাষায় "অনুকূল পুলিশ প্রতিবেদন প্রাপ্তি সাপেক্ষে", অর্থাৎ ঘড়ি থেমে থাকে ভেরিফিকেশন ধাপে, পাসপোর্ট অফিসে নয়।',
    daysNoteEn: 'The clock is conditional. The charter words it as "subject to receipt of a favourable police report", so the delay most people meet sits in verification rather than at the passport office.',
    source: {
      url: 'https://dip.gov.bd/pages/static-pages/6922e033933eb65569e25f86',
      bn: 'ইমিগ্রেশন ও পাসপোর্ট অধিদপ্তরের সিটিজেন চার্টার, এবং আঞ্চলিক পাসপোর্ট অফিসের প্রকাশিত ফি তালিকা',
      en: "Citizen's charter of the Department of Immigration and Passports, with the fee table published by its regional offices",
      dateBn: 'সময়সীমা হালনাগাদ ১৮ মার্চ ২০২৫, ফি তালিকার পাতা ৭ অক্টোবর ২০২০',
      dateEn: 'Timelines updated 18 March 2025; the fee table page is stamped 7 October 2020',
    },
    caveatBn: 'ফি তালিকার সরকারি পাতাটি ২০২০ সালের। টাকা জমা দেওয়ার আগে epassport.gov.bd-এর পেমেন্ট পাতায় অঙ্কটি মিলিয়ে নিন।',
    caveatEn: 'The government page carrying the fee table is stamped 2020. Confirm the amount on the payment screen at epassport.gov.bd before paying.',
  },
  {
    id: 'birth',
    bn: 'জন্ম নিবন্ধন',
    en: 'Birth registration',
    officeId: 'union_parishad',
    leadBn: 'জন্মের ৪৫ দিনের মধ্যে নিবন্ধন সম্পূর্ণ বিনামূল্যে। সংশোধনের পর নতুন সনদের কপিও বিনামূল্যে।',
    leadEn: 'Registration within 45 days of birth is free. So is the replacement certificate after a correction.',
    rows: [
      { bn: 'জন্ম বা মৃত্যুর ৪৫ দিন পর্যন্ত নিবন্ধন',      en: 'Registration within 45 days of the birth or death', feeBn: 'বিনা ফিসে', feeEn: 'Free' },
      { bn: '৪৫ দিন পর থেকে ৫ বছর পর্যন্ত',              en: 'From 45 days up to 5 years',                       feeBn: '২৫ টাকা',   feeEn: 'BDT 25' },
      { bn: '৫ বছর পর থেকে',                            en: 'After 5 years',                                    feeBn: '৫০ টাকা',   feeEn: 'BDT 50' },
      { bn: 'তথ্য সংশোধনের আবেদন',                      en: 'Application to correct information',               feeBn: '১০০ টাকা',  feeEn: 'BDT 100' },
      { bn: 'নাম, পিতা-মাতার নাম বা ঠিকানা সংশোধনের আবেদন', en: "Correcting a name, a parent's name or an address", feeBn: '৫০ টাকা',   feeEn: 'BDT 50' },
      { bn: 'মূল সনদ, বা সংশোধনের পর সনদের কপি',         en: 'The original certificate, or a copy after a correction', feeBn: 'বিনা ফিসে', feeEn: 'Free' },
      { bn: 'সনদের নকল সরবরাহ',                         en: 'A duplicate copy of the certificate',              feeBn: '৫০ টাকা',   feeEn: 'BDT 50' },
    ],
    daysBn: 'স্থানীয় নিবন্ধক কার্যালয়ভেদে আলাদা, দপ্তরের নিজস্ব চার্টারে লেখা থাকে',
    daysEn: 'Set by each local registrar office and printed on that office’s own charter',
    daysNoteBn: 'জেলা প্রশাসকের সংশোধন-সংক্রান্ত আদেশে সংক্ষুব্ধ হলে আদেশের ৩০ দিনের মধ্যে রেজিস্ট্রার জেনারেলের কাছে আপিল করা যায়। আপিল বিনামূল্যে, নিষ্পত্তির সময়সীমা ৬০ কার্যদিবস।',
    daysNoteEn: 'If you are aggrieved by a District Commissioner’s order on a correction, you may appeal to the Registrar General within 30 days. The appeal is free and carries a 60 working day limit.',
    source: {
      url: 'https://orgbdr.gov.bd/pages/notices/6922e2d3dbfbab28ce08252c',
      bn: 'রেজিস্ট্রার জেনারেলের কার্যালয়, জন্ম ও মৃত্যু নিবন্ধন। "জন্ম ও মৃত্যু নিবন্ধন ফিসের হার"',
      en: 'Office of the Registrar General, Birth and Death Registration, "Schedule of birth and death registration fees"',
      dateBn: 'বিজ্ঞপ্তি প্রকাশ ২২ ফেব্রুয়ারি ২০২৩',
      dateEn: 'Notice published 22 February 2023',
    },
  },
  {
    id: 'mutation',
    bn: 'নামজারি ও জমাভাগ',
    en: 'Land mutation',
    officeId: 'land_office',
    leadBn: 'জমির পরিমাণ যত‌ই হোক, একটি আবেদনের সরকারি ফি একই।',
    leadEn: 'The government fee for one application is the same whatever the size of the land.',
    rows: [
      { bn: 'আবেদনের কোর্ট ফি',          en: 'Court fee on the application',      feeBn: '২০ টাকা',    feeEn: 'BDT 20' },
      { bn: 'আবেদন নোটিশ জারি ফি',       en: 'Notice service fee',                feeBn: '৫০ টাকা',    feeEn: 'BDT 50' },
      { bn: 'ডিসিআর ফি',                 en: 'DCR fee',                           feeBn: '১,১০০ টাকা', feeEn: 'BDT 1,100' },
      { bn: 'সব মিলিয়ে',                 en: 'Total',                             feeBn: '১,১৭০ টাকা', feeEn: 'BDT 1,170' },
      { bn: 'রিভিউ আবেদনের কোর্ট ফি ও নোটিশ ফি', en: 'Court and notice fee on a review application', feeBn: '৭০ টাকা', feeEn: 'BDT 70' },
      { bn: 'রিভিউ ডিসিআর ফি',           en: 'DCR fee on a review',               feeBn: '১,১০০ টাকা', feeEn: 'BDT 1,100' },
      { bn: 'খতিয়ান, অনলাইন আবেদনে',     en: 'Khatian, applied for online',       feeBn: '১০০ টাকা',   feeEn: 'BDT 100' },
      { bn: 'খতিয়ান সংশোধনের আবেদন',     en: 'Application to correct a khatian',  feeBn: '২০ টাকা',    feeEn: 'BDT 20' },
      { bn: 'মৌজা ম্যাপ, ডাক মাশুলসহ',    en: 'Mouza map, including postage',      feeBn: '৬৩০ টাকা',   feeEn: 'BDT 630' },
    ],
    daysBn: 'সাধারণ ক্ষেত্রে ২৮ কার্যদিবস',
    daysEn: '28 working days in the ordinary case',
    source: {
      url: 'https://land.gov.bd/vumisheba-fee?lang=bn',
      bn: 'ভূমি মন্ত্রণালয়ের ভূমিসেবা পোর্টাল, "ভূমিসেবার নির্ধারিত ফি"',
      en: 'Ministry of Land service portal, "Prescribed fees for land services"',
      dateBn: 'পোর্টালে সরাসরি প্রকাশিত, ১১ সেপ্টেম্বর ২০২৬ তারিখে দেখা',
      dateEn: 'Published live on the portal, read 11 September 2026',
    },
  },
  {
    id: 'driving',
    bn: 'ড্রাইভিং লাইসেন্স',
    en: 'Driving licence',
    officeId: 'brta_office',
    leadBn: 'লার্নার, স্মার্ট কার্ড ও নবায়ন, তিনটির ফি আলাদা।',
    leadEn: 'Learner, smart card and renewal each carry their own fee.',
    rows: [
      { bn: 'লার্নার, এক ক্যাটাগরি',                   en: 'Learner, one category',                     feeBn: '৩৪৫ টাকা',   feeEn: 'BDT 345' },
      { bn: 'লার্নার, দুই ক্যাটাগরি',                  en: 'Learner, two categories',                   feeBn: '৫১৮ টাকা',   feeEn: 'BDT 518' },
      { bn: 'স্মার্ট কার্ড, পেশাদার (৫ বছরের নবায়নসহ)', en: 'Smart card, professional (5-year renewal included)', feeBn: '১,৬৮০ টাকা', feeEn: 'BDT 1,680' },
      { bn: 'স্মার্ট কার্ড, অপেশাদার (১০ বছরের নবায়নসহ)', en: 'Smart card, non-professional (10-year renewal included)', feeBn: '২,৫৪২ টাকা', feeEn: 'BDT 2,542' },
      { bn: 'নবায়ন, পেশাদার, মেয়াদ শেষের ১৫ দিনের মধ্যে', en: 'Renewal, professional, within 15 days of expiry', feeBn: '১,৫৬৫ টাকা', feeEn: 'BDT 1,565' },
      { bn: 'নবায়ন, অপেশাদার, মেয়াদ শেষের ১৫ দিনের মধ্যে', en: 'Renewal, non-professional, within 15 days of expiry', feeBn: '২,৪২৭ টাকা', feeEn: 'BDT 2,427' },
      { bn: 'দেরিতে নবায়নের জরিমানা, প্রতি বছরে',       en: 'Late renewal penalty, per year',            feeBn: '২৩০ টাকা',   feeEn: 'BDT 230' },
      { bn: 'প্রতিলিপি, হাই সিকিউরিটি লাইসেন্স',        en: 'Duplicate, high security licence',          feeBn: '৮৭৫ টাকা',   feeEn: 'BDT 875' },
    ],
    daysBn: 'সার্কেল অফিসভেদে আলাদা, দপ্তরের নিজস্ব চার্টারে লেখা থাকে',
    daysEn: 'Set by each circle office and printed on that office’s own charter',
    source: {
      url: 'https://brta.barisaldiv.gov.bd/pages/static-pages/6978a7ce35ce18e1c06763ce',
      bn: 'বাংলাদেশ সড়ক পরিবহন কর্তৃপক্ষের বিভাগীয় কার্যালয়ের প্রকাশিত ফি তালিকা',
      en: 'Fee schedule published by a divisional office of the Bangladesh Road Transport Authority',
      dateBn: 'পাতাটি হালনাগাদ ১৬ জুলাই ২০১৮',
      dateEn: 'Page last updated 16 July 2018',
    },
    caveatBn: 'সরকারি পাতাটি ২০১৮ সালের। টাকা জমা দেওয়ার আগে বিআরটিএ সার্ভিস পোর্টালে অঙ্কটি মিলিয়ে নিন।',
    caveatEn: 'The government page is stamped 2018. Confirm the amount on the BRTA service portal before paying.',
  },
  {
    id: 'holding-tax',
    bn: 'হোল্ডিং ট্যাক্স',
    en: 'Holding tax',
    officeId: 'citycorp',
    leadBn: 'কর ধরা হয় বাড়ির নির্ধারিত বার্ষিক মূল্যায়নের উপর শতকরা হারে, থোক অঙ্কে নয়।',
    leadEn: 'The tax is a percentage of the property’s assessed annual value, not a flat amount.',
    rows: [
      { bn: 'আবাসিক ব্যবহারে, বার্ষিক মূল্যায়নের উপর',   en: 'Residential use, on the assessed annual value',          feeBn: 'বছরে ১২%', feeEn: '12% a year' },
      { bn: 'বাণিজ্যিক বা শিল্প ব্যবহারে, বার্ষিক মূল্যায়নের উপর', en: 'Commercial or industrial use, on the assessed annual value', feeBn: 'বছরে ২৩%', feeEn: '23% a year' },
    ],
    daysBn: 'বার্ষিক মূল্যায়ন নির্ধারণে ৯০ দিন',
    daysEn: '90 days to fix the annual assessment',
    daysNoteBn: 'প্রয়োজনীয় সব তথ্য ও দলিল পাওয়ার সাপেক্ষে ৯০ দিন। নতুন নির্মাণে কর আইনের ২৬(১) ধারা, পরিবর্তন বা পরিবর্ধনে ২৬(১)এ, ভাড়া বৃদ্ধিতে ২৭ ধারা। শুনানির নোটিশ পেলে জবাব দিতে ৭ দিন সময় দেওয়ার কথা।',
    daysNoteEn: 'Ninety days, subject to receipt of all required information and documents. New construction falls under section 26(1) of the tax law, alteration or extension under 26(1)A, a rent increase under 27. A hearing notice is supposed to give you 7 days to respond.',
    source: {
      url: 'https://dncc.gov.bd/pages/static-pages/6922de25933eb65569e188c5',
      bn: 'ঢাকা উত্তর সিটি কর্পোরেশন, "হোল্ডিং ট্যাক্স সার্ভিস কার্যপ্রণালী"',
      en: 'Dhaka North City Corporation, "Holding tax service procedure"',
      dateBn: 'পাতাটি হালনাগাদ ২৯ এপ্রিল ২০২৫',
      dateEn: 'Page last updated 29 April 2025',
    },
    caveatBn: 'এই হার ঢাকা উত্তর সিটি কর্পোরেশনের প্রকাশিত হার। অন্য সিটি কর্পোরেশন বা পৌরসভার হার আলাদা হতে পারে, নিজের দপ্তরের চার্টার দেখে নিন।',
    caveatEn: 'These are the rates published by Dhaka North City Corporation. Another city corporation or pourashava may set different ones, so check your own office’s charter.',
  },
  {
    id: 'trade-licence',
    bn: 'ট্রেড লাইসেন্স',
    en: 'Trade licence',
    officeId: 'citycorp',
    leadBn: 'আবেদন অনলাইনে। ঝুঁকিপূর্ণ বা জনসংবেদনশীল ব্যবসা ছাড়া লাইসেন্স এখন পেমেন্টের সঙ্গে সঙ্গেই পাওয়া যায়।',
    leadEn: 'The application is online. Except for risky or publicly sensitive businesses, the licence now issues the moment payment goes through.',
    rows: [
      { bn: 'নির্ধারিত ফি', en: 'The prescribed fee', feeBn: 'দপ্তরের পাতায় অঙ্কটি লেখা নেই', feeEn: 'Not stated on the office’s own page' },
    ],
    daysBn: 'ইস্যু ও নবায়নে ৩ কর্মদিবস',
    daysEn: '3 working days to issue or renew',
    daysNoteBn: 'অটো জেনারেটেড ট্রেড লাইসেন্স, অর্থাৎ ঝুঁকিপূর্ণ বা জনসংবেদনশীল ব্যবসা ছাড়া বাকি সব, আবেদন দাখিলের পর পেমেন্টের সঙ্গে সঙ্গেই পাওয়া যায়। লাইসেন্স ডাকে বা কুরিয়ারে আসে, আর নিজের ইউজারে লগইন করে প্রিন্টও করা যায়।',
    daysNoteEn: 'An auto-generated trade licence, meaning anything other than a risky or publicly sensitive business, issues as soon as payment goes through. It arrives by post or courier, and you can also log into your own account and print it.',
    source: {
      url: 'https://dncc.gov.bd/pages/static-pages/6922e06d933eb65569e27049',
      bn: 'ঢাকা উত্তর সিটি কর্পোরেশন, "ট্রেড লাইসেন্স ইস্যু ও নবায়ন পদ্ধতি"',
      en: 'Dhaka North City Corporation, "Trade licence issue and renewal procedure"',
      dateBn: 'পাতাটি হালনাগাদ ১৭ জুলাই ২০২৫',
      dateEn: 'Page last updated 17 July 2025',
    },
    caveatBn: 'ফি-র অঙ্কটি দপ্তর নিজের সেবা-পাতায় লেখে না। পাতায় শুধু লেখা আছে "সিটি কর্পোরেশন আদর্শ কর তফসিল, ২০১৬ এর ১০(৪) ধারা অনুযায়ী নির্ধারিত ফি"। অর্থাৎ ফি কত তা জানতে হলে নাগরিককে একটি তফসিল খুঁজে বের করতে হয়, আর যে সেবার দাম প্রকাশ্যে লেখা থাকে না, সেখানেই বেশি নেওয়া সবচেয়ে সহজ।',
    caveatEn: 'The office does not print the amount on its own service page. It says only "the fee prescribed under section 10(4) of the City Corporation Model Tax Schedule, 2016". So a citizen who wants to know the price has to go and find a schedule, and a service whose price is not written down in public is the easiest kind to be overcharged for.',
  },
  {
    id: 'police-clearance',
    bn: 'পুলিশ ক্লিয়ারেন্স সনদ',
    en: 'Police clearance certificate',
    officeId: 'police',
    leadBn: 'বিদেশে যাওয়া বা থাকার জন্য এই সনদ চাই। আবেদন অনলাইনে পুলিশের পোর্টালে, ফি জমা দিতে হয় ট্রেজারি চালানে।',
    leadEn: 'The certificate people need to travel or live abroad. The application is online on the police portal, and the fee goes through a treasury challan.',
    rows: [
      { bn: 'আবেদন ফি, ট্রেজারি চালানে (কোড ১-৭৩০১-০০০১-২৬৮১)', en: 'Application fee, by treasury challan (code 1-7301-0001-2681)', feeBn: '১,৫০০ টাকা', feeEn: 'BDT 1,500' },
    ],
    daysBn: 'সরকারি পোর্টালে কোনো নির্ধারিত দিনসংখ্যা প্রকাশ করা নেই; ঠিকানা যাচাই-বাছাই শেষ হলে সনদ দেওয়া হয়',
    daysEn: 'The official portal publishes no fixed day count; the certificate issues once the address verification is done',
    daysNoteBn: 'চলতি ঠিকানা পাসপোর্টের ঠিকানার সঙ্গে মিলতে হয়, আর পাসপোর্টের মেয়াদ থাকতে হয় কমপক্ষে ৩ মাস। দেশের ভিতরে (যেমন চাকরির জন্য) প্রয়োজনে সরাসরি সংশ্লিষ্ট জেলা ডিএসবি বা সিটি স্পেশাল ব্রাঞ্চ অফিসে যোগাযোগ করতে বলা হয়েছে।',
    daysNoteEn: 'Your present address must match the address in your passport, and the passport must be valid for at least 3 more months. For uses inside Bangladesh (such as employment), the portal says to contact the concerned district DSB or city Special Branch office directly.',
    source: {
      url: 'https://pcc.police.gov.bd/ords/r/pcc/pcc/9',
      bn: 'বাংলাদেশ পুলিশের পুলিশ ক্লিয়ারেন্স পোর্টাল, "Terms and conditions for obtaining Police Clearance Certificate"',
      en: 'Bangladesh Police police clearance portal, "Terms and conditions for obtaining Police Clearance Certificate"',
      dateBn: 'পোর্টালে প্রকাশিত, ১৫ সেপ্টেম্বর ২০২৬ তারিখে দেখা',
      dateEn: 'Published on the portal, read 15 September 2026',
    },
    caveatBn: 'সার্চে ৫০০ টাকার পুরনো অঙ্কও মিলতে পারে, কিন্তু পুলিশের নিজস্ব পোর্টালে এখন ১,৫০০ টাকা লেখা। টাকা জমা দেওয়ার আগে পোর্টালে অঙ্কটি দেখে নিন। ফি ছাড়াও কার্ড বা ব্যাংক পেমেন্টে প্রযোজ্য সার্ভিস চার্জ আলাদা।',
    caveatEn: 'Search results still turn up the old figure of 500 taka, but the police’s own portal now states 1,500. Check the amount on the portal before paying. Applicable service charges on card or bank payments are separate from the fee.',
  },
] as const

export const serviceById = (id: string): Service | undefined =>
  SERVICES.find(s => s.id === id)

export const SERVICE_IDS = SERVICES.map(s => s.id)
