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
  hint: { bn: string; en: string }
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
    hint: { bn: 'সেবার বিনিময়ে টাকা দাবি', en: 'Money demanded in exchange for a service' }, losses: ['citizen_money', 'citizen_time'] },
  { id: 'overcharge', bn: 'অতিরিক্ত ফি', en: 'Overcharging', group: 'service', gravity: 1,
    hint: { bn: 'সরকারি নির্ধারিত ফি-র চেয়ে বেশি আদায়', en: 'More collected than the official fee' }, losses: ['citizen_money'] },
  { id: 'no_receipt', bn: 'রসিদ ছাড়া টাকা', en: 'Money taken without a receipt', group: 'service', gravity: 1,
    hint: { bn: 'টাকা নেওয়া হয়েছে, রসিদ দেওয়া হয়নি', en: 'Money was taken, no receipt was given' }, losses: ['citizen_money'] },
  { id: 'refusal', bn: 'সেবা প্রত্যাখ্যান', en: 'Service refused', group: 'service', gravity: 2,
    hint: { bn: 'কাগজপত্র ঠিক থাকা সত্ত্বেও সেবা দেওয়া হয়নি', en: 'Service withheld although the paperwork was in order' }, losses: ['citizen_time'] },
  { id: 'delay', bn: 'ইচ্ছাকৃত বিলম্ব', en: 'Deliberate delay', group: 'service', gravity: 1,
    hint: { bn: 'নির্ধারিত সময়ের বাইরে ঝুলিয়ে রাখা', en: 'Held up well beyond the time allowed' }, losses: ['citizen_time'] },
  { id: 'absent', bn: 'অনুপস্থিতি', en: 'Absent from duty', group: 'service', gravity: 1,
    hint: { bn: 'কর্মঘণ্টায় দায়িত্বপ্রাপ্ত ব্যক্তি অনুপস্থিত', en: 'The responsible official was not there during working hours' }, losses: ['citizen_time'] },
  { id: 'favour', bn: 'স্বজনপ্রীতি', en: 'Favouritism', group: 'service', gravity: 1,
    hint: { bn: 'সিরিয়াল ভেঙে পরিচিতজনকে আগে সেবা', en: 'Someone known to the staff served ahead of the queue' }, losses: ['citizen_time'] },
  { id: 'harassment', bn: 'হয়রানি', en: 'Harassment', group: 'service', gravity: 2,
    hint: { bn: 'বারবার ঘোরানো, অপমান, ভয় দেখানো', en: 'Repeated trips, insults, or being made to feel afraid' }, losses: ['citizen_time'] },
  // Distinct from 'refusal', which is a no on the merits with the papers in
  // order. This is the office declining to work while it is still open: reached
  // at three, the counter shuts at four, told to come back another day.
  { id: 'turned_away', bn: 'কর্মঘণ্টাতেই ফিরিয়ে দেওয়া', en: 'Turned away during working hours', group: 'service', gravity: 2,
    hint: { bn: 'অফিস খোলা থাকা সত্ত্বেও "আজ আর হবে না" বলে ফেরত পাঠানো', en: 'Sent away for the day although the office was open' }, losses: ['citizen_time'] },
  // The cost of wrong information is a wasted journey, which is why it sits in
  // the service group and carries citizen_time rather than living under
  // 'information', where the categories are about disclosure duties.
  { id: 'misinformation', bn: 'ভুল বা পুরনো তথ্য', en: 'Wrong or outdated information', group: 'service', gravity: 1,
    hint: { bn: 'ভুল কাগজের তালিকা, পুরনো ফি, এক কাউন্টারে এক কথা আরেক কাউন্টারে আরেক', en: 'A wrong document list, an out-of-date fee, one answer at one counter and another at the next' }, losses: ['citizen_time'] },

  // --- ক্ষমতার অপব্যবহার ---
  { id: 'extortion', bn: 'চাঁদাবাজি', en: 'Extortion', group: 'power', gravity: 3,
    hint: { bn: 'পদ বা বাহিনীর নাম ব্যবহার করে নিয়মিত টাকা আদায়', en: 'Regular payments taken by trading on a post or a uniform' }, losses: ['citizen_money', 'people'] },
  { id: 'intimidation', bn: 'ভয়ভীতি ও হুমকি', en: 'Threats and intimidation', group: 'power', gravity: 3,
    hint: { bn: 'অভিযোগ তুললে পরিণতির হুমকি', en: 'Threatened with consequences for complaining' }, losses: ['people', 'citizen_time'] },
  { id: 'false_case', bn: 'মিথ্যা মামলা', en: 'False case', group: 'power', gravity: 3,
    hint: { bn: 'হয়রানির উদ্দেশ্যে সাজানো মামলা বা জিডি', en: 'A case or a GD built to harass' }, losses: ['citizen_money', 'citizen_time'] },
  { id: 'custody_abuse', bn: 'হেফাজতে নির্যাতন', en: 'Custodial abuse', group: 'power', gravity: 3,
    hint: { bn: 'আটক অবস্থায় শারীরিক বা মানসিক নির্যাতন', en: 'Physical or mental abuse while in custody' }, losses: ['people'] },
  { id: 'land_grab', bn: 'জমি দখল', en: 'Land grabbing', group: 'power', gravity: 3,
    hint: { bn: 'ক্ষমতা ব্যবহার করে জমি বা সম্পত্তি দখল', en: 'Land or property taken by use of position' }, losses: ['citizen_money', 'people'] },
  { id: 'eviction', bn: 'অন্যায় উচ্ছেদ', en: 'Unlawful eviction', group: 'power', gravity: 3,
    hint: { bn: 'নোটিশ বা পুনর্বাসন ছাড়া উচ্ছেদ', en: 'Evicted with no notice and no resettlement' }, losses: ['people', 'citizen_money'] },

  // --- সরকারি অর্থ ও প্রকল্প ---
  { id: 'tender_rigging', bn: 'টেন্ডার কারচুপি', en: 'Tender rigging', group: 'funds', gravity: 3,
    hint: { bn: 'দরপত্রে সিন্ডিকেট, ভাগাভাগি বা পূর্বনির্ধারিত ঠিকাদার', en: 'A syndicate, a carve-up, or a contractor chosen in advance' }, losses: ['public_money'] },
  { id: 'substandard_work', bn: 'নিম্নমানের কাজ', en: 'Substandard work', group: 'funds', gravity: 3,
    hint: { bn: 'রাস্তা, সেতু বা ভবন, অল্প সময়েই নষ্ট', en: 'A road, bridge or building that fails within a short time' }, losses: ['public_money', 'people'] },
  { id: 'ghost_project', bn: 'ভুতুড়ে প্রকল্প', en: 'Ghost project', group: 'funds', gravity: 3,
    hint: { bn: 'কাগজে সম্পন্ন, বাস্তবে হয়নি', en: 'Complete on paper, never built' }, losses: ['public_money', 'people'] },
  { id: 'fund_embezzle', bn: 'তহবিল আত্মসাৎ', en: 'Embezzlement of funds', group: 'funds', gravity: 3,
    hint: { bn: 'বরাদ্দ সরিয়ে নেওয়া বা আটকে রাখা', en: 'An allocation diverted or held back' }, losses: ['public_money'] },
  { id: 'relief_theft', bn: 'ত্রাণ ও ভাতা আত্মসাৎ', en: 'Relief and allowance theft', group: 'funds', gravity: 3,
    hint: { bn: 'টিআর, কাবিখা, ভিজিএফ, বয়স্ক ও বিধবা ভাতা', en: 'TR, KABIKHA, VGF, old-age and widow allowances' }, losses: ['public_money', 'people'] },
  { id: 'overpricing', bn: 'ক্রয়ে অতিরিক্ত দাম', en: 'Procurement overpricing', group: 'funds', gravity: 2,
    hint: { bn: 'বাজারদরের বহু গুণ বেশি দামে সরকারি ক্রয়', en: 'Public purchases at many times the market rate' }, losses: ['public_money'] },
  { id: 'ghost_worker', bn: 'ভুয়া নিয়োগ ও ভুতুড়ে কর্মী', en: 'Ghost workers', group: 'funds', gravity: 2,
    hint: { bn: 'কাগজে কর্মী আছে, বাস্তবে নেই, বেতন উঠছে', en: 'Staff who exist on paper only, drawing pay' }, losses: ['public_money'] },

  // --- নিয়োগ ও পরীক্ষা ---
  { id: 'job_sale', bn: 'চাকরি বিক্রি', en: 'Selling government jobs', group: 'recruitment', gravity: 3,
    hint: { bn: 'সরকারি পদের বিনিময়ে টাকা', en: 'Money in exchange for a government post' }, losses: ['citizen_money', 'people'] },
  { id: 'question_leak', bn: 'প্রশ্নফাঁস', en: 'Question paper leak', group: 'recruitment', gravity: 3,
    hint: { bn: 'পরীক্ষার আগে প্রশ্ন ফাঁস বা বিক্রি', en: 'Question papers leaked or sold before the exam' }, losses: ['people'] },
  { id: 'exam_fraud', bn: 'পরীক্ষায় জালিয়াতি', en: 'Exam fraud', group: 'recruitment', gravity: 2,
    hint: { bn: 'ফল পরিবর্তন, প্রক্সি, নম্বর কারচুপি', en: 'Results altered, a proxy sitting, marks tampered with' }, losses: ['people'] },

  // --- নির্বাচন ---
  { id: 'vote_rig', bn: 'ভোট কারচুপি', en: 'Vote rigging', group: 'election', gravity: 3,
    hint: { bn: 'জাল ভোট, ফল পরিবর্তন, ব্যালট কারচুপি', en: 'Fake votes, altered results, ballot tampering' }, losses: ['people'] },
  { id: 'booth_capture', bn: 'কেন্দ্র দখল', en: 'Booth capture', group: 'election', gravity: 3,
    hint: { bn: 'ভোটকেন্দ্র দখল করে ভোট প্রদান', en: 'A polling centre taken over and votes cast' }, losses: ['people'] },
  { id: 'voter_block', bn: 'ভোটারকে বাধা', en: 'Voters blocked', group: 'election', gravity: 3,
    hint: { bn: 'ভোটার বা এজেন্টকে কেন্দ্রে যেতে বাধা', en: 'Voters or agents stopped from reaching the centre' }, losses: ['people'] },
  { id: 'candidate_block', bn: 'মনোনয়নে বাধা', en: 'Nomination blocked', group: 'election', gravity: 2,
    hint: { bn: 'মনোনয়নপত্র জমা বা প্রচারে বাধা', en: 'Blocked from filing a nomination or from campaigning' }, losses: ['people'] },
  { id: 'ec_inaction', bn: 'কমিশনের নিষ্ক্রিয়তা', en: 'Election Commission inaction', group: 'election', gravity: 3,
    hint: { bn: 'অভিযোগ সত্ত্বেও নির্বাচন কমিশনের ব্যবস্থা না নেওয়া', en: 'The Election Commission took no action despite a complaint' }, losses: ['people'] },

  // --- আর্থিক ও বাজার ---
  { id: 'market_manipulation', bn: 'শেয়ার কারসাজি', en: 'Stock market manipulation', group: 'financial', gravity: 3,
    hint: { bn: 'দাম কারসাজি, ইনসাইডার ট্রেডিং, সিরিয়াল ট্রেডিং', en: 'Price manipulation, insider trading, serial trading' }, losses: ['public_money', 'people'] },
  { id: 'loan_default', bn: 'ইচ্ছাকৃত ঋণখেলাপি', en: 'Wilful loan default', group: 'financial', gravity: 3,
    hint: { bn: 'যোগসাজশে ঋণ নিয়ে পরিশোধ না করা', en: 'Loans taken in collusion and never repaid' }, losses: ['public_money'] },
  { id: 'company_fraud', bn: 'কোম্পানি জালিয়াতি', en: 'Company fraud', group: 'financial', gravity: 3,
    hint: { bn: 'ভুয়া হিসাব, ভুয়া কোম্পানি, বিনিয়োগকারী প্রতারণা', en: 'False accounts, shell companies, investors defrauded' }, losses: ['public_money', 'people'] },
  { id: 'laundering', bn: 'অর্থ পাচার', en: 'Money laundering', group: 'financial', gravity: 3,
    hint: { bn: 'ওভার-ইনভয়েসিং, হুন্ডি, বিদেশে সম্পদ', en: 'Over-invoicing, hundi, assets moved abroad' }, losses: ['public_money'] },
  { id: 'revenue_loss', bn: 'কর ফাঁকি ও রাজস্ব ক্ষতি', en: 'Tax evasion and revenue loss', group: 'financial', gravity: 2,
    hint: { bn: 'যোগসাজশে শুল্ক, ভ্যাট বা কর ফাঁকি', en: 'Duty, VAT or tax evaded in collusion' }, losses: ['public_money'] },
  { id: 'regulator_inaction', bn: 'নিয়ন্ত্রকের নিষ্ক্রিয়তা', en: 'Regulator inaction', group: 'financial', gravity: 3,
    hint: { bn: 'প্রমাণ থাকা সত্ত্বেও নিয়ন্ত্রক সংস্থার ব্যবস্থা না নেওয়া', en: 'The regulator took no action despite the evidence' }, losses: ['public_money', 'people'] },

  // --- পরিবেশ ও জনসম্পদ ---
  { id: 'river_grab', bn: 'নদী ও খাল দখল', en: 'River and canal grabbing', group: 'environment', gravity: 3,
    hint: { bn: 'সরকারি জলাশয় ভরাট বা দখল', en: 'A public waterbody filled in or occupied' }, losses: ['public_money', 'people'] },
  { id: 'illegal_sand', bn: 'অবৈধ বালু ও মাটি উত্তোলন', en: 'Illegal sand extraction', group: 'environment', gravity: 2,
    hint: { bn: 'ইজারার বাইরে বা নিষিদ্ধ এলাকায় উত্তোলন', en: 'Extraction outside the lease or in a prohibited area' }, losses: ['public_money', 'people'] },
  { id: 'forest_loss', bn: 'বন ও পাহাড় ধ্বংস', en: 'Forest and hill destruction', group: 'environment', gravity: 3,
    hint: { bn: 'সংরক্ষিত বন উজাড় বা পাহাড় কাটা', en: 'Reserved forest cleared or a hill cut' }, losses: ['public_money', 'people'] },
  { id: 'pollution', bn: 'দূষণ ও ছাড়পত্র', en: 'Pollution and clearance', group: 'environment', gravity: 2,
    hint: { bn: 'ছাড়পত্র ছাড়া দূষণ, বা ছাড়পত্র বিক্রি', en: 'Polluting with no clearance, or a clearance sold' }, losses: ['people'] },

  // --- তথ্য ও স্বচ্ছতা ---
  { id: 'rti_denial', bn: 'তথ্য অধিকারে অস্বীকৃতি', en: 'Right to information denied', group: 'information', gravity: 2,
    hint: { bn: 'তথ্য অধিকার আইনে আবেদনের জবাব না দেওয়া', en: 'No answer to a Right to Information request' }, losses: ['citizen_time'] },
  { id: 'no_disclosure', bn: 'বাধ্যতামূলক তথ্য গোপন', en: 'Mandatory disclosure withheld', group: 'information', gravity: 2,
    hint: { bn: 'সিটিজেন চার্টার, ফি তালিকা বা টেন্ডার ফল প্রকাশ না করা', en: 'Citizens charter, fee list or tender results not published' }, losses: ['citizen_time'] },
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
