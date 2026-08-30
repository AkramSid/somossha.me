import {
  SITE, button, callout, factsTable, heading, idBlock, langRule, para, shell,
  type Fact,
} from './shell'

/**
 * The two message types, matching the two sender identities.
 *
 *   somossha@  speaks TO a citizen about their own report.
 *   ops@       speaks TO an office on the record, and is the reply-to for both.
 *
 * Both are bilingual in one message rather than two language variants, because
 * we do not know which the reader prefers and an office may route a Bangla
 * notice differently from an English one. Bengali leads; English follows under a
 * rule. Every string exists in both.
 */

export type Built = { subject: string; html: string; text: string }

// ---------------------------------------------------------------------------
// 1. Citizen receipt, sent from somossha@
// ---------------------------------------------------------------------------

export type ReceiptArgs = {
  id: string
  subject: string
  officeBn: string; officeEn: string
  districtBn: string; districtEn: string
  categoriesBn: string[]; categoriesEn: string[]
  occurredOn: string        // already formatted, Bengali
  occurredOnEn: string      // already formatted, English
  figuresBn: Fact[]
  figuresEn: Fact[]
}

export function citizenReceipt(a: ReceiptArgs): Built {
  const track = `${SITE}/track?id=${a.id}`

  const bn = [
    heading('আপনার রিপোর্ট জমা হয়েছে'),
    para('ধন্যবাদ। আপনার রিপোর্টটি নিরাপদে সংরক্ষিত হয়েছে। নিচের আইডিটি রেখে দিন, এটি দিয়ে যেকোনো সময় রিপোর্টের অবস্থা দেখতে পারবেন।'),
    idBlock(a.id, 'রিপোর্ট আইডি'),
    factsTable([
      { label: 'বিষয়', value: esc(a.subject) },
      { label: 'দপ্তর', value: esc(a.officeBn) },
      { label: 'জেলা', value: esc(a.districtBn) },
      { label: 'ধরন', value: esc(a.categoriesBn.join(', ')) },
      { label: 'ঘটনার তারিখ', value: esc(a.occurredOn) },
      ...a.figuresBn,
    ]),
    callout('রিপোর্টটি এখনো প্রকাশিত হয়নি। প্রকাশের আগে প্রতিটি রিপোর্ট যাচাই করা হয়, এবং যাচাই না হওয়া পর্যন্ত কোনো সংখ্যা প্রকাশ্য হিসাবে যোগ হয় না।'),
    button(track, 'রিপোর্টের অবস্থা দেখুন'),
    para('আপনার ইমেইল আমাদের ডেটাবেসে পাঠযোগ্য অবস্থায় নেই। এটি একটি অপরিবর্তনীয় হ্যাশ এবং একটি এনক্রিপ্টেড কপি হিসেবে রাখা আছে, যার চাবি ডেটাবেসের বাইরে থাকে।', true),
  ].join('')

  const en = [
    heading('Your report has been received'),
    para('Thank you. Your report is stored safely. Keep the ID above; it lets you check the status at any time.'),
    factsTable([
      { label: 'Subject', value: esc(a.subject) },
      { label: 'Office', value: esc(a.officeEn) },
      { label: 'District', value: esc(a.districtEn) },
      { label: 'Categories', value: esc(a.categoriesEn.join(', ')) },
      { label: 'Date of incident', value: esc(a.occurredOnEn) },
      ...a.figuresEn,
    ]),
    para('The report is not published yet. Every report is reviewed before publication, and no figure enters the public ledger until that review is complete.'),
    para('Your email address is not stored in readable form. It is kept as a one way hash plus an encrypted copy whose key lives outside the database.', true),
  ].join('')

  return {
    subject: `আপনার রিপোর্ট জমা হয়েছে · Report received · ${a.id}`,
    html: shell({
      contact: 'somossha@somossha.me',
      preheader: `রিপোর্ট আইডি ${a.id}. Your report was received and is awaiting review.`,
      body: bn + langRule('English') + en,
      footer: 'এই বার্তাটি আপনি পেয়েছেন কারণ somossha.me-তে রিপোর্ট জমা দেওয়ার সময় আপনি এই ঠিকানাটি দিয়েছিলেন।<br>You are receiving this because you gave this address when submitting a report on somossha.me.',
    }),
    text: [
      'আপনার রিপোর্ট জমা হয়েছে / Your report has been received',
      '',
      `রিপোর্ট আইডি / Report ID: ${a.id}`,
      `বিষয় / Subject: ${a.subject}`,
      `দপ্তর / Office: ${a.officeBn} (${a.officeEn})`,
      `জেলা / District: ${a.districtBn} (${a.districtEn})`,
      `ধরন / Categories: ${a.categoriesBn.join(', ')}`,
      `তারিখ / Date: ${a.occurredOn}`,
      ...a.figuresBn.map(f => `${f.label}: ${f.value}`),
      '',
      `অবস্থা দেখুন / Check status: ${track}`,
      '',
      'রিপোর্টটি এখনো প্রকাশিত হয়নি। প্রকাশের আগে প্রতিটি রিপোর্ট যাচাই করা হয়।',
      'The report is not published yet. Every report is reviewed before publication.',
      '',
      'somossha.me | somossha@somossha.me',
    ].join('\n'),
  }
}

// ---------------------------------------------------------------------------
// 2. Right of reply, sent from ops@ to an office
// ---------------------------------------------------------------------------

export type ReplyArgs = {
  id: string
  subject: string
  officeBn: string; officeEn: string
  districtBn: string; districtEn: string
  occurredOn: string; occurredOnEn: string
  summaryBn: string
  replyByBn: string; replyByEn: string   // deadline, already formatted
  /** The one-time link the office answers on. Carries the bearer token, so this
   *  string is a credential: it belongs in the message body and nowhere else,
   *  never in a log line and never in a subject. */
  replyUrl: string
}

export function officeNotice(a: ReplyArgs): Built {
  const url = `${SITE}/r/${a.id}`

  const bn = [
    heading('জবাব দেওয়ার সুযোগ'),
    para(`সমস্যা একটি নাগরিক হিসাব, যেখানে সরকারি দপ্তর সম্পর্কে নাগরিকদের অভিযোগ প্রকাশ করা হয়। <strong>${esc(a.officeBn)}</strong> সম্পর্কিত একটি রিপোর্ট যাচাইয়ের পর্যায়ে আছে।`),
    // SAY THE SCALE OF IT, in the second line, before the facts table. An
    // office that receives an unexpected letter about itself from a website
    // reads it as the opening of a campaign, and answers, or refuses to, on
    // that assumption. It is one person's account of one visit. Saying so is
    // both true and the thing most likely to get a real reply rather than a
    // referral to a press officer.
    para('এটি একজন নাগরিকের একটি অভিযোগ, কোনো সংগঠন, প্রচারাভিযান বা রাজনৈতিক পক্ষের বক্তব্য নয়।'),
    para('সংশ্লিষ্ট দপ্তরকে জবাব দেওয়ার সুযোগ দেওয়া হয়। আপনার জবাব রিপোর্টের পাতাতেই, সম্পূর্ণ ও অসম্পাদিত অবস্থায় প্রকাশ করা হবে।'),
    factsTable([
      { label: 'রিপোর্ট আইডি', value: a.id, strong: true },
      { label: 'বিষয়', value: esc(a.subject) },
      { label: 'দপ্তর', value: esc(a.officeBn) },
      { label: 'জেলা', value: esc(a.districtBn) },
      { label: 'ঘটনার তারিখ', value: esc(a.occurredOn) },
      { label: 'জবাবের সময়সীমা', value: esc(a.replyByBn), strong: true },
    ]),
    callout(esc(a.summaryBn)),
    para('নিচের বোতামে ক্লিক করে জবাব দিন। লিংকটি শুধু এই একটি রিপোর্টের জন্য, এবং একবারই ব্যবহার করা যায়। জবাব না পেলে রিপোর্টের পাতায় "জবাব চাওয়া হয়েছে, এখনো পাওয়া যায়নি" লেখা থাকবে।'),
    button(a.replyUrl, 'জবাব দিন'),
    para(`রিপোর্টটি দেখুন: ${esc(url)}`, true),
    para('অভিযোগ মানেই দোষ প্রমাণিত নয়। কোনো ব্যক্তির নাম বা ছবি প্রকাশ করা হয় না, শুধু পদ ও দপ্তর।', true),
  ].join('')

  const en = [
    heading('Right of reply'),
    para(`Somossha is a citizens' ledger that publishes reports about public offices. A report concerning <strong>${esc(a.officeEn)}</strong> is currently under review.`),
    para('This concerns one complaint from a single citizen about one office. It is not an organisation, a campaign or a political party speaking.'),
    para('The office concerned is offered the right of reply. Your response is published on the report\u2019s own page, in full and unedited.'),
    factsTable([
      { label: 'Report ID', value: a.id, strong: true },
      { label: 'Subject', value: esc(a.subject) },
      { label: 'Office', value: esc(a.officeEn) },
      { label: 'District', value: esc(a.districtEn) },
      { label: 'Date of incident', value: esc(a.occurredOnEn) },
      { label: 'Reply by', value: esc(a.replyByEn), strong: true },
    ]),
    para(`Use the button above to reply. The link is specific to this one report and works a single time. If no reply arrives, the report\u2019s page says that a reply was requested and has not been received. The report itself is <a href="${esc(url)}">here</a>.`),
    para('An allegation is not a finding of guilt. No individual is named or pictured, only the role and the office.', true),
  ].join('')

  return {
    subject: `জবাব দেওয়ার সুযোগ · Right of reply · ${a.id}`,
    html: shell({
      contact: 'ops@somossha.me',
      preheader: `${a.officeEn}: a report is under review and your office may reply before publication.`,
      body: bn + langRule('English') + en,
      footer: 'এই বার্তাটি somossha.me-এর সম্পাদকীয় প্রক্রিয়ার অংশ।<br>This message is part of the editorial process at somossha.me. Questions about this notice: ops@somossha.me.',
    }),
    text: [
      'জবাব দেওয়ার সুযোগ / Right of reply',
      '',
      `রিপোর্ট আইডি / Report ID: ${a.id}`,
      `বিষয় / Subject: ${a.subject}`,
      `দপ্তর / Office: ${a.officeBn} (${a.officeEn})`,
      `জেলা / District: ${a.districtBn}`,
      `তারিখ / Date: ${a.occurredOn}`,
      `জবাবের সময়সীমা / Reply by: ${a.replyByBn} (${a.replyByEn})`,
      '',
      a.summaryBn,
      '',
      'এটি একজন নাগরিকের একটি অভিযোগ, কোনো সংগঠন বা প্রচারাভিযান নয়।',
      'This is one complaint from a single citizen about one office, not an organisation or a campaign.',
      '',
      `জবাব দিন / Reply here: ${a.replyUrl}`,
      `রিপোর্ট / Report: ${url}`,
      '',
      'লিংকটি শুধু এই রিপোর্টের জন্য, একবারই ব্যবহার করা যায়। জবাব সম্পূর্ণ অবস্থায় প্রকাশিত হবে।',
      'That link is specific to this report and works once. Your reply is published in full.',
      '',
      'somossha.me | ops@somossha.me',
    ].join('\n'),
  }
}

/** Report text is attacker-controlled and lands in HTML mail. Escape it. */
function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;')
}
