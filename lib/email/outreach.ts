import { button, callout, factsTable, heading, langRule, para, shell, SITE } from './shell'

/**
 * The invitation an upazila administration receives. Sent from ops@.
 *
 * A DIFFERENT KIND OF MAIL FROM EVERYTHING ELSE IN THIS DIRECTORY. The receipt
 * and the right-of-reply notice are both transactional: something happened, and
 * the recipient is told. This one is unsolicited, goes to a government address
 * that never asked for it, and is the first thing most officers will ever know
 * about this site. It is therefore written to be deletable in five seconds by
 * someone who is not interested, and answerable in one line by someone who is.
 *
 * WHAT THAT MEANS IN PRACTICE, and why the shape is not the letter's shape:
 *
 *  - The ask is at the top, not after five sections of context. A UNO reads the
 *    first screen and decides. The formal letter (attached as a PDF where one is
 *    sent) is where the reasoning lives; this is the covering note.
 *  - It never claims the reports are verified. They are not: a report publishes
 *    on submission. Saying otherwise to an officer who then finds out is how the
 *    whole thing loses standing, and the truthful version is stronger anyway.
 *  - The right of reply is stated before the complaint figures, not after. An
 *    officer who reads "a website is publishing complaints about my upazila"
 *    with no answer in sight stops reading and forwards it to someone else.
 *  - No deadline, no threat, no numbered demands. Nothing here obliges the
 *    office to anything, and the mail says so in as many words.
 */

export type InviteArgs = {
  /** Officer's name if the upazila portal published it, otherwise omitted and
   *  the greeting falls back to the designation alone. Never guess one. */
  officerName?: string
  upazilaBn: string
  districtBn: string
  upazilaEn: string
  districtEn: string
  /** The upazila's own page on the ledger. */
  placeUrl: string
  /**
   * A published report from THIS upazila, when one exists.
   *
   * Optional because on the day this goes out most upazilas have none, and an
   * invitation that gestures at local complaints it cannot show is worse than
   * one that does not mention them. Where it is present it is introduced as a
   * specimen of the format, not as an accusation the office must answer: the
   * office's own reply link arrives separately, through officeNotice(), which
   * is the only mail that asks anyone to respond to anything.
   */
  sample?: {
    id: string
    subject: string
    officeBn: string
    officialFee: string
    amountPaid: string
    reportUrl: string
  }
  /**
   * Printed verbatim above the signature when set.
   *
   * Exists for one situation and should be used whenever it applies: the sender
   * has a personal or family connection to the office a cited report concerns.
   * Disclosing it costs a sentence. Being found to have concealed it costs the
   * ledger the only asset it has.
   */
  disclosure?: string
  senders: string
}

export type Built = { subject: string; html: string; text: string }

export function unoInvite(a: InviteArgs): Built {
  const greetBn = a.officerName ? `জনাব ${esc(a.officerName)},` : 'জনাব,'
  const greetEn = a.officerName ? `Dear ${esc(a.officerName)},` : 'Sir or Madam,'

  const asks = [
    'আপনার উপজেলার পাতাটি সপ্তাহে একবার দেখার জন্য একজন কর্মকর্তাকে দায়িত্ব দেওয়া',
    'দপ্তর সংশ্লিষ্ট কোনো এন্ট্রি থাকলে তার বিপরীতে দপ্তরের বক্তব্য যুক্ত করা',
    'সেবা কেন্দ্রের নোটিশ বোর্ডে ঠিকানাটি প্রদর্শনের অনুমতি দেওয়া',
  ]
  const asksEn = [
    'Ask one officer to look at your upazila’s page once a week',
    'Add the office’s own account to any entry that concerns you',
    'Allow the address to be displayed on the service centre notice board',
  ]

  const list = (items: string[]): string =>
    `<ul style="margin:0 0 16px;padding-left:20px;font:15px/1.75 -apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#3d3d40">` +
    items.map(i => `<li style="margin:0 0 7px">${i}</li>`).join('') + '</ul>'

  const bn = [
    heading(`${esc(a.upazilaBn)} উপজেলার নাগরিক সেবার হিসাব`),
    para(greetBn),
    para(`আমরা <strong>somossha.me</strong> তৈরি করেছি, একটি বিনামূল্যের ওয়েবসাইট যেখানে নাগরিক কোনো অ্যাকাউন্ট ছাড়াই সরকারি সেবা নিতে গিয়ে তাঁর অভিজ্ঞতা লিখতে পারেন। প্রতিটি এন্ট্রিতে ব্যয়িত অর্থ, ব্যয়িত সময় এবং সেবাটি শেষ পর্যন্ত পাওয়া গিয়েছিল কি না, আলাদাভাবে লিপিবদ্ধ হয় এবং উপজেলাভিত্তিক পাতায় তাৎক্ষণিকভাবে দেখা যায়।`),
    // BEFORE the figures, deliberately. See the note at the top of this file.
    callout('দপ্তর যেকোনো এন্ট্রির বিপরীতে নিজের বক্তব্য যুক্ত করতে পারে এবং তা মূল এন্ট্রির সঙ্গে সমমর্যাদায় প্রকাশিত হয়। সেই বক্তব্য মুছে ফেলার বা সম্পাদনা করার সুযোগ আমাদের নেই। কোনো নাগরিক বা কর্মকর্তার নাম কোথাও প্রকাশ করা হয় না।'),
    para('<strong>আপনার দপ্তরের কাছে অনুরোধ শুধু এইটুকু</strong> (কোনো ব্যয়, জনবল, সফটওয়্যার বা অনুমোদনের প্রয়োজন নেই):'),
    list(asks),
    ...(a.sample ? [
      para(`নমুনা হিসেবে ${esc(a.upazilaBn)} উপজেলার একটি প্রকাশিত এন্ট্রি সংযুক্ত করা হলো, যাতে প্রতিবেদনের গঠনটি দেখতে পান:`),
      factsTable([
        { label: 'প্রতিবেদন আইডি', value: esc(a.sample.id), strong: true },
        { label: 'বিষয়', value: esc(a.sample.subject) },
        { label: 'দপ্তর', value: esc(a.sample.officeBn) },
        { label: 'সরকারি নির্ধারিত ফি', value: esc(a.sample.officialFee) },
        { label: 'প্রদত্ত অর্থ', value: esc(a.sample.amountPaid), strong: true },
      ]),
      para('এটি একজন নাগরিকের নিজস্ব বিবরণ, কোনো তদন্তপ্রাপ্ত বা প্রমাণিত সিদ্ধান্ত নয়। আপত্তি জানানোর ব্যবস্থা রয়েছে এবং নির্দিষ্টসংখ্যক আপত্তিতে এন্ট্রিটি স্বয়ংক্রিয়ভাবে সরে যায়।', true),
    ] : []),
    button(a.placeUrl, `${a.upazilaBn} উপজেলার পাতা দেখুন`),
    para('বিস্তারিত প্রস্তাবনা সংযুক্ত পত্রে দেওয়া আছে। কোনো পরিবর্তন বা সংযোজন প্রয়োজন মনে করলে জানালে আমরা সানন্দে তা করব। এই বার্তার কোনো বাধ্যবাধকতা নেই; আগ্রহী না হলে উত্তর না দিলেও চলবে।'),
    ...(a.disclosure ? [callout(esc(a.disclosure))] : []),
    para(`বিনীত,<br>${esc(a.senders)}<br>somossha.me`),
  ].join('')

  const en = [
    heading(`A citizens' service record for ${esc(a.upazilaEn)}`),
    para(greetEn),
    para(`We built <strong>somossha.me</strong>, a free site where any citizen can record what happened when they went for a public service, with no account. Each entry logs the money spent, the time spent and whether the service was obtained, and appears on the upazila's own page straight away.`),
    callout('The office may add its own account to any entry, published alongside it with equal weight, and we cannot edit or remove that response. No citizen and no officer is ever named.'),
    para('<strong>All we ask of your office</strong> (no cost, no staff, no software, no approval needed):'),
    list(asksEn),
    para('The full proposal is in the attached letter. If anything needs changing or adding, tell us and we will gladly do it. Nothing here obliges your office to anything, and no reply is needed if this is not of interest.'),
    ...(a.disclosure ? [para(esc(a.disclosure), true)] : []),
    para(`Sincerely,<br>${esc(a.senders)}<br>somossha.me`),
  ].join('')

  return {
    subject: `${a.upazilaBn} উপজেলা · নাগরিক সেবা পর্যবেক্ষণে একটি বিনামূল্যের প্ল্যাটফর্ম (somossha.me)`,
    html: shell({
      contact: 'ops@somossha.me',
      preheader: `${a.upazilaEn}: a free citizens' service ledger, with a right of reply for your office.`,
      body: bn + langRule('English') + en,
      footer: 'এটি একটি একবারের পরিচিতিমূলক বার্তা, somossha.me থেকে পাঠানো।<br>A one-off introduction from somossha.me. Reply to ops@somossha.me and we will not write again.',
    }),
    text: [
      `${a.upazilaBn} উপজেলা · নাগরিক সেবা পর্যবেক্ষণে একটি বিনামূল্যের প্ল্যাটফর্ম`,
      '',
      greetBn,
      '',
      'আমরা somossha.me তৈরি করেছি, একটি বিনামূল্যের ওয়েবসাইট যেখানে নাগরিক কোনো অ্যাকাউন্ট ছাড়াই',
      'সরকারি সেবা নিতে গিয়ে তাঁর অভিজ্ঞতা লিখতে পারেন। ব্যয়িত অর্থ, ব্যয়িত সময় ও সেবা পাওয়া গেল',
      'কি না, তা আলাদাভাবে লিপিবদ্ধ হয় এবং উপজেলাভিত্তিক পাতায় তাৎক্ষণিকভাবে দেখা যায়।',
      '',
      'দপ্তর যেকোনো এন্ট্রির বিপরীতে নিজের বক্তব্য যুক্ত করতে পারে এবং তা সমমর্যাদায় প্রকাশিত হয়।',
      'সেই বক্তব্য মুছে ফেলার বা সম্পাদনা করার সুযোগ আমাদের নেই। কোনো নাগরিক বা কর্মকর্তার নাম',
      'কোথাও প্রকাশ করা হয় না।',
      '',
      'আপনার দপ্তরের কাছে অনুরোধ শুধু এইটুকু (কোনো ব্যয় বা অনুমোদন লাগবে না):',
      ...asks.map(x => `  - ${x}`),
      '',
      ...(a.sample ? [
        `নমুনা প্রতিবেদন: ${a.sample.id} · ${a.sample.subject}`,
        `  দপ্তর: ${a.sample.officeBn}`,
        `  সরকারি নির্ধারিত ফি: ${a.sample.officialFee} · প্রদত্ত অর্থ: ${a.sample.amountPaid}`,
        `  ${a.sample.reportUrl}`,
        '',
        'এটি নাগরিকের নিজস্ব বিবরণ, কোনো তদন্তপ্রাপ্ত সিদ্ধান্ত নয়।',
        '',
      ] : []),
      `${a.upazilaBn} উপজেলার পাতা: ${a.placeUrl}`,
      '',
      'বিস্তারিত প্রস্তাবনা সংযুক্ত পত্রে আছে। পরিবর্তন প্রয়োজন মনে করলে জানালে আমরা তা করব।',
      'এই বার্তার কোনো বাধ্যবাধকতা নেই; আগ্রহী না হলে উত্তর না দিলেও চলবে।',
      ...(a.disclosure ? ['', a.disclosure] : []),
      '',
      `বিনীত, ${a.senders}`,
      `somossha.me | ops@somossha.me | ${SITE}`,
    ].join('\n'),
  }
}

/** Place and office names come from a registry, but the sample fields come from
 *  a report, which is attacker-controlled text landing in HTML mail. Escape. */
function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}
