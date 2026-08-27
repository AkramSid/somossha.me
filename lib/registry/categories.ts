// What can be reported, and what each kind of wrongdoing costs.
//
// The old taxonomy had ten categories, all of them variations on "a citizen was
// mistreated at a counter". That cannot express a rigged tender, a stolen relief
// allocation, a captured regulator or a captured polling station, and those are
// exactly the reports with the largest numbers attached.
//
// Each category declares which LOSS CLASSES it can carry. That single field does
// three jobs: it decides which inputs the form shows, which ledger the report
// feeds, and which chart it appears in. Adding a category is therefore a
// one-line change with no downstream edits.

/**
 * The four things a report can measure.
 *
 * These are kept apart on purpose and are never summed into one headline.
 * See LEDGERS in lib/model/ledger.ts for the reasoning, it is the single most
 * important decision in this codebase and the easiest one to undo by accident.
 */
export type LossClass =
  | 'citizen_money'   // টাকা out of one citizen's pocket, a receipt, high confidence
  | 'citizen_time'    // দিন out of one citizen's life
  | 'public_money'    // টাকা of public funds at issue, an estimate, lower confidence
  | 'people'          // how many people the act affected, for harm that has no price

export type CategoryGroup =
  | 'service' | 'power' | 'funds' | 'recruitment'
  | 'election' | 'financial' | 'environment' | 'information'

export const GROUPS: readonly { id: CategoryGroup; bn: string; en: string }[] = [
  { id: 'service',     bn: 'সেবা ও ঘুষ',            en: 'Service & bribery' },
  { id: 'power',       bn: 'ক্ষমতার অপব্যবহার',      en: 'Abuse of power' },
  { id: 'funds',       bn: 'সরকারি অর্থ ও প্রকল্প',  en: 'Public funds & projects' },
  { id: 'recruitment', bn: 'নিয়োগ ও পরীক্ষা',       en: 'Recruitment & exams' },
  { id: 'election',    bn: 'নির্বাচন',              en: 'Election integrity' },
  { id: 'financial',   bn: 'আর্থিক ও বাজার',        en: 'Financial & markets' },
  { id: 'environment', bn: 'পরিবেশ ও জনসম্পদ',      en: 'Environment & commons' },
  { id: 'information', bn: 'তথ্য ও স্বচ্ছতা',        en: 'Information & transparency' },
] as const

export type Category = {
  id: string
  bn: string
  en: string
  group: CategoryGroup
  hint: string
  losses: LossClass[]
  /**
   * Baseline gravity, 1–3. Ranking is driven by measured magnitude, not by
   * category, but some acts have no number attached and must still outrank a
   * ৳৫০ overcharge. Custody abuse is the case this exists for.
   */
  gravity: 1 | 2 | 3
}

export const CATEGORIES: readonly Category[] = [
  // --- সেবা ও ঘুষ ---
  { id: 'ghush', bn: 'ঘুষ', en: 'Bribery', group: 'service', gravity: 2,
    hint: 'সেবার বিনিময়ে টাকা দাবি', losses: ['citizen_money', 'citizen_time'] },
  { id: 'overcharge', bn: 'অতিরিক্ত ফি', en: 'Overcharging', group: 'service', gravity: 1,
    hint: 'সরকারি নির্ধারিত ফি-র চেয়ে বেশি আদায়', losses: ['citizen_money'] },
  { id: 'no_receipt', bn: 'রসিদ ছাড়া টাকা', en: 'Money taken without a receipt', group: 'service', gravity: 1,
    hint: 'টাকা নেওয়া হয়েছে, রসিদ দেওয়া হয়নি', losses: ['citizen_money'] },
  { id: 'refusal', bn: 'সেবা প্রত্যাখ্যান', en: 'Service refused', group: 'service', gravity: 2,
    hint: 'কাগজপত্র ঠিক থাকা সত্ত্বেও সেবা দেওয়া হয়নি', losses: ['citizen_time'] },
  { id: 'delay', bn: 'ইচ্ছাকৃত বিলম্ব', en: 'Deliberate delay', group: 'service', gravity: 1,
    hint: 'নির্ধারিত সময়ের বাইরে ঝুলিয়ে রাখা', losses: ['citizen_time'] },
  { id: 'absent', bn: 'অনুপস্থিতি', en: 'Absent from duty', group: 'service', gravity: 1,
    hint: 'কর্মঘণ্টায় দায়িত্বপ্রাপ্ত ব্যক্তি অনুপস্থিত', losses: ['citizen_time'] },
  { id: 'favour', bn: 'স্বজনপ্রীতি', en: 'Favouritism', group: 'service', gravity: 1,
    hint: 'সিরিয়াল ভেঙে পরিচিতজনকে আগে সেবা', losses: ['citizen_time'] },
  { id: 'harassment', bn: 'হয়রানি', en: 'Harassment', group: 'service', gravity: 2,
    hint: 'বারবার ঘোরানো, অপমান, ভয় দেখানো', losses: ['citizen_time'] },
  // Distinct from 'refusal', which is a no on the merits with the papers in
  // order. This is the office declining to work while it is still open: reached
  // at three, the counter shuts at four, told to come back another day.
  { id: 'turned_away', bn: 'কর্মঘণ্টাতেই ফিরিয়ে দেওয়া', en: 'Turned away during working hours', group: 'service', gravity: 2,
    hint: 'অফিস খোলা থাকা সত্ত্বেও "আজ আর হবে না" বলে ফেরত পাঠানো', losses: ['citizen_time'] },
  // The cost of wrong information is a wasted journey, which is why it sits in
  // the service group and carries citizen_time rather than living under
  // 'information', where the categories are about disclosure duties.
  { id: 'misinformation', bn: 'ভুল বা পুরনো তথ্য', en: 'Wrong or outdated information', group: 'service', gravity: 1,
    hint: 'ভুল কাগজের তালিকা, পুরনো ফি, এক কাউন্টারে এক কথা আরেক কাউন্টারে আরেক', losses: ['citizen_time'] },

  // --- ক্ষমতার অপব্যবহার ---
  { id: 'extortion', bn: 'চাঁদাবাজি', en: 'Extortion', group: 'power', gravity: 3,
    hint: 'পদ বা বাহিনীর নাম ব্যবহার করে নিয়মিত টাকা আদায়', losses: ['citizen_money', 'people'] },
  { id: 'intimidation', bn: 'ভয়ভীতি ও হুমকি', en: 'Threats and intimidation', group: 'power', gravity: 3,
    hint: 'অভিযোগ তুললে পরিণতির হুমকি', losses: ['people', 'citizen_time'] },
  { id: 'false_case', bn: 'মিথ্যা মামলা', en: 'False case', group: 'power', gravity: 3,
    hint: 'হয়রানির উদ্দেশ্যে সাজানো মামলা বা জিডি', losses: ['citizen_money', 'citizen_time'] },
  { id: 'custody_abuse', bn: 'হেফাজতে নির্যাতন', en: 'Custodial abuse', group: 'power', gravity: 3,
    hint: 'আটক অবস্থায় শারীরিক বা মানসিক নির্যাতন', losses: ['people'] },
  { id: 'land_grab', bn: 'জমি দখল', en: 'Land grabbing', group: 'power', gravity: 3,
    hint: 'ক্ষমতা ব্যবহার করে জমি বা সম্পত্তি দখল', losses: ['citizen_money', 'people'] },
  { id: 'eviction', bn: 'অন্যায় উচ্ছেদ', en: 'Unlawful eviction', group: 'power', gravity: 3,
    hint: 'নোটিশ বা পুনর্বাসন ছাড়া উচ্ছেদ', losses: ['people', 'citizen_money'] },

  // --- সরকারি অর্থ ও প্রকল্প ---
  { id: 'tender_rigging', bn: 'টেন্ডার কারচুপি', en: 'Tender rigging', group: 'funds', gravity: 3,
    hint: 'দরপত্রে সিন্ডিকেট, ভাগাভাগি বা পূর্বনির্ধারিত ঠিকাদার', losses: ['public_money'] },
  { id: 'substandard_work', bn: 'নিম্নমানের কাজ', en: 'Substandard work', group: 'funds', gravity: 3,
    hint: 'রাস্তা, সেতু বা ভবন, অল্প সময়েই নষ্ট', losses: ['public_money', 'people'] },
  { id: 'ghost_project', bn: 'ভুতুড়ে প্রকল্প', en: 'Ghost project', group: 'funds', gravity: 3,
    hint: 'কাগজে সম্পন্ন, বাস্তবে হয়নি', losses: ['public_money', 'people'] },
  { id: 'fund_embezzle', bn: 'তহবিল আত্মসাৎ', en: 'Embezzlement of funds', group: 'funds', gravity: 3,
    hint: 'বরাদ্দ সরিয়ে নেওয়া বা আটকে রাখা', losses: ['public_money'] },
  { id: 'relief_theft', bn: 'ত্রাণ ও ভাতা আত্মসাৎ', en: 'Relief and allowance theft', group: 'funds', gravity: 3,
    hint: 'টিআর, কাবিখা, ভিজিএফ, বয়স্ক ও বিধবা ভাতা', losses: ['public_money', 'people'] },
  { id: 'overpricing', bn: 'ক্রয়ে অতিরিক্ত দাম', en: 'Procurement overpricing', group: 'funds', gravity: 2,
    hint: 'বাজারদরের বহু গুণ বেশি দামে সরকারি ক্রয়', losses: ['public_money'] },
  { id: 'ghost_worker', bn: 'ভুয়া নিয়োগ ও ভুতুড়ে কর্মী', en: 'Ghost workers', group: 'funds', gravity: 2,
    hint: 'কাগজে কর্মী আছে, বাস্তবে নেই, বেতন উঠছে', losses: ['public_money'] },

  // --- নিয়োগ ও পরীক্ষা ---
  { id: 'job_sale', bn: 'চাকরি বিক্রি', en: 'Selling government jobs', group: 'recruitment', gravity: 3,
    hint: 'সরকারি পদের বিনিময়ে টাকা', losses: ['citizen_money', 'people'] },
  { id: 'question_leak', bn: 'প্রশ্নফাঁস', en: 'Question paper leak', group: 'recruitment', gravity: 3,
    hint: 'পরীক্ষার আগে প্রশ্ন ফাঁস বা বিক্রি', losses: ['people'] },
  { id: 'exam_fraud', bn: 'পরীক্ষায় জালিয়াতি', en: 'Exam fraud', group: 'recruitment', gravity: 2,
    hint: 'ফল পরিবর্তন, প্রক্সি, নম্বর কারচুপি', losses: ['people'] },

  // --- নির্বাচন ---
  { id: 'vote_rig', bn: 'ভোট কারচুপি', en: 'Vote rigging', group: 'election', gravity: 3,
    hint: 'জাল ভোট, ফল পরিবর্তন, ব্যালট কারচুপি', losses: ['people'] },
  { id: 'booth_capture', bn: 'কেন্দ্র দখল', en: 'Booth capture', group: 'election', gravity: 3,
    hint: 'ভোটকেন্দ্র দখল করে ভোট প্রদান', losses: ['people'] },
  { id: 'voter_block', bn: 'ভোটারকে বাধা', en: 'Voters blocked', group: 'election', gravity: 3,
    hint: 'ভোটার বা এজেন্টকে কেন্দ্রে যেতে বাধা', losses: ['people'] },
  { id: 'candidate_block', bn: 'মনোনয়নে বাধা', en: 'Nomination blocked', group: 'election', gravity: 2,
    hint: 'মনোনয়নপত্র জমা বা প্রচারে বাধা', losses: ['people'] },
  { id: 'ec_inaction', bn: 'কমিশনের নিষ্ক্রিয়তা', en: 'Election Commission inaction', group: 'election', gravity: 3,
    hint: 'অভিযোগ সত্ত্বেও নির্বাচন কমিশনের ব্যবস্থা না নেওয়া', losses: ['people'] },

  // --- আর্থিক ও বাজার ---
  { id: 'market_manipulation', bn: 'শেয়ার কারসাজি', en: 'Stock market manipulation', group: 'financial', gravity: 3,
    hint: 'দাম কারসাজি, ইনসাইডার ট্রেডিং, সিরিয়াল ট্রেডিং', losses: ['public_money', 'people'] },
  { id: 'loan_default', bn: 'ইচ্ছাকৃত ঋণখেলাপি', en: 'Wilful loan default', group: 'financial', gravity: 3,
    hint: 'যোগসাজশে ঋণ নিয়ে পরিশোধ না করা', losses: ['public_money'] },
  { id: 'company_fraud', bn: 'কোম্পানি জালিয়াতি', en: 'Company fraud', group: 'financial', gravity: 3,
    hint: 'ভুয়া হিসাব, ভুয়া কোম্পানি, বিনিয়োগকারী প্রতারণা', losses: ['public_money', 'people'] },
  { id: 'laundering', bn: 'অর্থ পাচার', en: 'Money laundering', group: 'financial', gravity: 3,
    hint: 'ওভার-ইনভয়েসিং, হুন্ডি, বিদেশে সম্পদ', losses: ['public_money'] },
  { id: 'revenue_loss', bn: 'কর ফাঁকি ও রাজস্ব ক্ষতি', en: 'Tax evasion and revenue loss', group: 'financial', gravity: 2,
    hint: 'যোগসাজশে শুল্ক, ভ্যাট বা কর ফাঁকি', losses: ['public_money'] },
  { id: 'regulator_inaction', bn: 'নিয়ন্ত্রকের নিষ্ক্রিয়তা', en: 'Regulator inaction', group: 'financial', gravity: 3,
    hint: 'প্রমাণ থাকা সত্ত্বেও নিয়ন্ত্রক সংস্থার ব্যবস্থা না নেওয়া', losses: ['public_money', 'people'] },

  // --- পরিবেশ ও জনসম্পদ ---
  { id: 'river_grab', bn: 'নদী ও খাল দখল', en: 'River and canal grabbing', group: 'environment', gravity: 3,
    hint: 'সরকারি জলাশয় ভরাট বা দখল', losses: ['public_money', 'people'] },
  { id: 'illegal_sand', bn: 'অবৈধ বালু ও মাটি উত্তোলন', en: 'Illegal sand extraction', group: 'environment', gravity: 2,
    hint: 'ইজারার বাইরে বা নিষিদ্ধ এলাকায় উত্তোলন', losses: ['public_money', 'people'] },
  { id: 'forest_loss', bn: 'বন ও পাহাড় ধ্বংস', en: 'Forest and hill destruction', group: 'environment', gravity: 3,
    hint: 'সংরক্ষিত বন উজাড় বা পাহাড় কাটা', losses: ['public_money', 'people'] },
  { id: 'pollution', bn: 'দূষণ ও ছাড়পত্র', en: 'Pollution and clearance', group: 'environment', gravity: 2,
    hint: 'ছাড়পত্র ছাড়া দূষণ, বা ছাড়পত্র বিক্রি', losses: ['people'] },

  // --- তথ্য ও স্বচ্ছতা ---
  { id: 'rti_denial', bn: 'তথ্য অধিকারে অস্বীকৃতি', en: 'Right to information denied', group: 'information', gravity: 2,
    hint: 'তথ্য অধিকার আইনে আবেদনের জবাব না দেওয়া', losses: ['citizen_time'] },
  { id: 'no_disclosure', bn: 'বাধ্যতামূলক তথ্য গোপন', en: 'Mandatory disclosure withheld', group: 'information', gravity: 2,
    hint: 'সিটিজেন চার্টার, ফি তালিকা বা টেন্ডার ফল প্রকাশ না করা', losses: ['citizen_time'] },
] as const

const BY_ID: Map<string, Category> = new Map(CATEGORIES.map(c => [c.id, c]))
export const categoryById = (id: string): Category | undefined => BY_ID.get(id)
export const CATEGORY_IDS = CATEGORIES.map(c => c.id) as [string, ...string[]]
export const categoriesIn = (g: CategoryGroup): Category[] => CATEGORIES.filter(c => c.group === g)

/** The union of loss classes across the selected categories, drives the form. */
export function lossesFor(ids: readonly string[]): Set<LossClass> {
  const out = new Set<LossClass>()
  for (const id of ids) for (const l of BY_ID.get(id)?.losses ?? []) out.add(l)
  return out
}

/** Highest baseline gravity among the selected categories. */
export function gravityOf(ids: readonly string[]): number {
  return Math.max(1, ...ids.map(id => BY_ID.get(id)?.gravity ?? 1))
}
