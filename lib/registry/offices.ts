// The office registry: who a report can be filed against.
//
// The old model had `officeType` as a flat list of 19 counter types, which was
// right for "a citizen at a window" and useless for everything else. A tender
// award, a rigged election, a captured regulator and a stolen relief allocation
// are not counter interactions and have no `officeType` in that list.
//
// So the registry is a tree of the actual state: branch → ministry → division →
// agency, plus elected offices, courts, oversight bodies and financial
// regulators. A report names the office; the office carries its own branch, so
// every chart can roll up without the report having to know how.
//
// Names are offices, never officeholders. That is a legal constraint, not a
// stylistic one, see the Cyber Security Ordinance note in AGENTS/README.

export type Branch =
  | 'executive'      // নির্বাহী বিভাগ
  | 'legislative'    // আইনসভা
  | 'judicial'       // বিচার বিভাগ
  | 'oversight'      // সাংবিধানিক ও তদারকি সংস্থা
  | 'local'          // স্থানীয় সরকার
  | 'financial'      // আর্থিক নিয়ন্ত্রক ও বাজার
  | 'security'       // আইনশৃঙ্খলা রক্ষাকারী বাহিনী
  | 'field'          // মাঠ প্রশাসন ও সেবা দপ্তর

export const BRANCHES: readonly { id: Branch; bn: string; en: string; blurb: string; blurbEn: string }[] = [
  { id: 'executive',   bn: 'নির্বাহী বিভাগ',        en: 'Executive',
    blurb: 'প্রধানমন্ত্রী, মন্ত্রিসভা ও ৩৯টি মন্ত্রণালয়',
    blurbEn: 'The Prime Minister, the Cabinet and 39 ministries' },
  { id: 'legislative', bn: 'আইনসভা',               en: 'Legislative',
    blurb: 'জাতীয় সংসদ ও ৩০০ সংসদীয় আসন',
    blurbEn: 'The Jatiya Sangsad and its 300 constituencies' },
  { id: 'judicial',    bn: 'বিচার বিভাগ',           en: 'Judiciary',
    blurb: 'সুপ্রিম কোর্ট ও অধস্তন আদালত',
    blurbEn: 'The Supreme Court and the subordinate courts' },
  { id: 'oversight',   bn: 'সাংবিধানিক ও তদারকি',   en: 'Constitutional & oversight',
    blurb: 'নির্বাচন কমিশন, দুদক, মহাহিসাব নিরীক্ষক, পিএসসি',
    blurbEn: 'Election Commission, ACC, Comptroller and Auditor General, PSC' },
  { id: 'local',       bn: 'স্থানীয় সরকার',         en: 'Local government',
    blurb: 'সিটি কর্পোরেশন, পৌরসভা, উপজেলা ও ইউনিয়ন পরিষদ',
    blurbEn: 'City corporations, pourashavas, upazila and union parishads' },
  { id: 'financial',   bn: 'আর্থিক নিয়ন্ত্রক',       en: 'Financial regulators',
    blurb: 'বাংলাদেশ ব্যাংক, বিএসইসি, এনবিআর, শেয়ারবাজার',
    blurbEn: 'Bangladesh Bank, BSEC, NBR and the stock exchanges' },
  { id: 'security',    bn: 'আইনশৃঙ্খলা',            en: 'Law enforcement',
    blurb: 'পুলিশ, র‍্যাব, বিজিবি, আনসার',
    blurbEn: 'Police, RAB, BGB and Ansar' },
  { id: 'field',       bn: 'মাঠ প্রশাসন ও সেবা',    en: 'Field administration',
    blurb: 'পাসপোর্ট, বিআরটিএ, ডিসি ও ইউএনও অফিস, ভূমি, রেজিস্ট্রি',
    blurbEn: 'Passport, BRTA, DC and UNO offices, land and registry' },
] as const

export type OfficeKind =
  | 'ministry' | 'division' | 'agency' | 'elected' | 'court' | 'body' | 'counter'

export type Office = {
  id: string
  bn: string
  en: string
  branch: Branch
  kind: OfficeKind
  parent?: string
  /** Extra search terms: acronyms, common spellings, the Bangla short name. */
  alias?: string[]
  /**
   * Who you go to when THIS office fails you.
   *
   * This is the escalation ladder, and it is the difference between a ledger and
   * a remedy. A citizen wronged by a union parishad member has a real, named next
   * step (the UP chairman, then the UNO, then the DC), but almost nobody knows the
   * chain, and that ignorance is most of why complaints die at the first desk.
   *
   * Encoding it here means a petition can be addressed correctly and automatically,
   * and can climb one rung at a time when an authority does not respond.
   */
  escalatesTo?: string
}

// ---------------------------------------------------------------------------
// Executive: 39 ministries and their divisions.
// Source: Cabinet of Bangladesh / Rules of Business allocation.
// ---------------------------------------------------------------------------

type MinistrySpec = {
  id: string
  bn: string
  en: string
  divisions?: [string, string, string][]  // [id, bn, en]
  agencies?: [string, string, string][]
}

const MINISTRIES: MinistrySpec[] = [
  { id: 'defence', bn: 'প্রতিরক্ষা মন্ত্রণালয়', en: 'Ministry of Defence',
    divisions: [['afd', 'সশস্ত্র বাহিনী বিভাগ', 'Armed Forces Division']] },

  { id: 'home', bn: 'স্বরাষ্ট্র মন্ত্রণালয়', en: 'Ministry of Home Affairs',
    divisions: [
      ['psd', 'জননিরাপত্তা বিভাগ', 'Public Security Division'],
      ['ssd', 'সুরক্ষা সেবা বিভাগ', 'Security Services Division'],
    ],
    agencies: [
      ['dip', 'ইমিগ্রেশন ও পাসপোর্ট অধিদপ্তর', 'Dept. of Immigration & Passports'],
      ['prisons', 'কারা অধিদপ্তর', 'Department of Prisons'],
      ['nid', 'জাতীয় পরিচয় নিবন্ধন', 'National Identity Registration'],
    ] },

  { id: 'foreign', bn: 'পররাষ্ট্র মন্ত্রণালয়', en: 'Ministry of Foreign Affairs',
    agencies: [['mission', 'বিদেশস্থ দূতাবাস ও মিশন', 'Embassies & Missions Abroad']] },

  { id: 'finance', bn: 'অর্থ মন্ত্রণালয়', en: 'Ministry of Finance',
    divisions: [
      ['fd',  'অর্থ বিভাগ', 'Finance Division'],
      ['ird', 'অভ্যন্তরীণ সম্পদ বিভাগ', 'Internal Resources Division'],
      ['erd', 'অর্থনৈতিক সম্পর্ক বিভাগ', 'Economic Relations Division'],
      ['fid', 'আর্থিক প্রতিষ্ঠান বিভাগ', 'Financial Institutions Division'],
    ] },

  { id: 'education', bn: 'শিক্ষা মন্ত্রণালয়', en: 'Ministry of Education',
    divisions: [
      ['shed', 'মাধ্যমিক ও উচ্চশিক্ষা বিভাগ', 'Secondary & Higher Education Division'],
      ['tmed', 'কারিগরি ও মাদ্রাসা শিক্ষা বিভাগ', 'Technical & Madrasah Education Division'],
    ],
    agencies: [
      ['dshe',  'মাধ্যমিক ও উচ্চশিক্ষা অধিদপ্তর', 'DSHE'],
      ['ugc',   'বিশ্ববিদ্যালয় মঞ্জুরি কমিশন', 'University Grants Commission'],
      ['board', 'শিক্ষা বোর্ড', 'Education Board'],
    ] },

  { id: 'law', bn: 'আইন, বিচার ও সংসদ বিষয়ক মন্ত্রণালয়', en: 'Ministry of Law, Justice & Parliamentary Affairs',
    divisions: [
      ['lpad', 'লেজিসলেটিভ ও সংসদ বিষয়ক বিভাগ', 'Legislative & Parliamentary Affairs Division'],
      ['ljd',  'আইন ও বিচার বিভাগ', 'Law & Justice Division'],
    ],
    agencies: [['registry', 'নিবন্ধন অধিদপ্তর', 'Directorate of Registration']] },

  { id: 'lgrd', bn: 'স্থানীয় সরকার, পল্লী উন্নয়ন ও সমবায় মন্ত্রণালয়', en: 'Ministry of LGRD & Co-operatives',
    divisions: [
      ['lgd', 'স্থানীয় সরকার বিভাগ', 'Local Government Division'],
      ['rdcd', 'পল্লী উন্নয়ন ও সমবায় বিভাগ', 'Rural Development & Co-operatives Division'],
    ],
    agencies: [
      ['lged', 'স্থানীয় সরকার প্রকৌশল অধিদপ্তর', 'LGED'],
      ['dphe', 'জনস্বাস্থ্য প্রকৌশল অধিদপ্তর', 'DPHE'],
      ['brdb', 'বাংলাদেশ পল্লী উন্নয়ন বোর্ড', 'BRDB'],
    ] },

  { id: 'pubadmin', bn: 'জনপ্রশাসন মন্ত্রণালয়', en: 'Ministry of Public Administration' },

  { id: 'ict', bn: 'ডাক, টেলিযোগাযোগ ও তথ্যপ্রযুক্তি মন্ত্রণালয়', en: 'Ministry of Posts, Telecom & ICT',
    divisions: [
      ['ictd', 'তথ্য ও যোগাযোগ প্রযুক্তি বিভাগ', 'ICT Division'],
      ['ptd',  'ডাক ও টেলিযোগাযোগ বিভাগ', 'Posts & Telecommunications Division'],
    ],
    agencies: [
      ['btcl', 'বিটিসিএল', 'BTCL'],
      ['post', 'বাংলাদেশ ডাক বিভাগ', 'Bangladesh Post Office'],
    ] },

  { id: 'industries', bn: 'শিল্প মন্ত্রণালয়', en: 'Ministry of Industries',
    agencies: [
      ['bsti',  'বিএসটিআই', 'BSTI'],
      ['bscic', 'বিসিক', 'BSCIC'],
      ['bcic',  'বিসিআইসি', 'BCIC'],
    ] },

  { id: 'housing', bn: 'গৃহায়ন ও গণপূর্ত মন্ত্রণালয়', en: 'Ministry of Housing & Public Works',
    agencies: [
      ['pwd',   'গণপূর্ত অধিদপ্তর', 'Public Works Department'],
      ['rajuk', 'রাজউক', 'RAJUK'],
      ['nha',   'জাতীয় গৃহায়ন কর্তৃপক্ষ', 'National Housing Authority'],
    ] },

  { id: 'youth', bn: 'যুব ও ক্রীড়া মন্ত্রণালয়', en: 'Ministry of Youth & Sports',
    agencies: [['dyd', 'যুব উন্নয়ন অধিদপ্তর', 'Department of Youth Development']] },

  { id: 'expatriate', bn: 'প্রবাসী কল্যাণ ও বৈদেশিক কর্মসংস্থান মন্ত্রণালয়', en: "Ministry of Expatriates' Welfare",
    agencies: [
      ['bmet',  'জনশক্তি কর্মসংস্থান ও প্রশিক্ষণ ব্যুরো', 'BMET'],
      ['boesl', 'বোয়েসেল', 'BOESL'],
      ['wewb',  'ওয়েজ আর্নার্স কল্যাণ বোর্ড', 'Wage Earners Welfare Board'],
    ] },

  { id: 'religion', bn: 'ধর্ম বিষয়ক মন্ত্রণালয়', en: 'Ministry of Religious Affairs',
    agencies: [
      ['hajj', 'হজ অফিস', 'Hajj Office'],
      ['waqf', 'ওয়াক্ফ প্রশাসক', 'Waqf Administrator'],
      ['if',   'ইসলামিক ফাউন্ডেশন', 'Islamic Foundation'],
    ] },

  { id: 'agriculture', bn: 'কৃষি মন্ত্রণালয়', en: 'Ministry of Agriculture',
    agencies: [
      ['dae',  'কৃষি সম্প্রসারণ অধিদপ্তর', 'DAE'],
      ['badc', 'বিএডিসি', 'BADC'],
    ] },

  { id: 'science', bn: 'বিজ্ঞান ও প্রযুক্তি মন্ত্রণালয়', en: 'Ministry of Science & Technology',
    agencies: [['baec', 'পরমাণু শক্তি কমিশন', 'Atomic Energy Commission']] },

  { id: 'commerce', bn: 'বাণিজ্য মন্ত্রণালয়', en: 'Ministry of Commerce',
    agencies: [
      ['tcb',    'ট্রেডিং কর্পোরেশন অব বাংলাদেশ', 'TCB'],
      ['tariff', 'বাংলাদেশ ট্যারিফ কমিশন', 'Tariff Commission'],
      ['ccp',    'প্রতিযোগিতা কমিশন', 'Competition Commission'],
    ] },

  { id: 'textiles', bn: 'বস্ত্র ও পাট মন্ত্রণালয়', en: 'Ministry of Textiles & Jute',
    agencies: [['bjmc', 'বিজেএমসি', 'BJMC']] },

  { id: 'aviation', bn: 'বেসামরিক বিমান পরিবহন ও পর্যটন মন্ত্রণালয়', en: 'Ministry of Civil Aviation & Tourism',
    agencies: [
      ['caab',  'বেসামরিক বিমান চলাচল কর্তৃপক্ষ', 'CAAB'],
      ['biman', 'বিমান বাংলাদেশ এয়ারলাইন্স', 'Biman Bangladesh Airlines'],
    ] },

  { id: 'primary', bn: 'প্রাথমিক ও গণশিক্ষা মন্ত্রণালয়', en: 'Ministry of Primary & Mass Education',
    agencies: [['dpe', 'প্রাথমিক শিক্ষা অধিদপ্তর', 'DPE']] },

  { id: 'food', bn: 'খাদ্য মন্ত্রণালয়', en: 'Ministry of Food',
    agencies: [['dgfood', 'খাদ্য অধিদপ্তর', 'Directorate General of Food']] },

  { id: 'land', bn: 'ভূমি মন্ত্রণালয়', en: 'Ministry of Land',
    agencies: [
      ['dlrs', 'ভূমি রেকর্ড ও জরিপ অধিদপ্তর', 'Land Records & Survey'],
      ['dlac', 'ভূমি প্রশাসন', 'Land Administration'],
    ] },

  { id: 'power', bn: 'বিদ্যুৎ, জ্বালানি ও খনিজ সম্পদ মন্ত্রণালয়', en: 'Ministry of Power, Energy & Mineral Resources',
    divisions: [
      ['powerd', 'বিদ্যুৎ বিভাগ', 'Power Division'],
      ['emrd',   'জ্বালানি ও খনিজ সম্পদ বিভাগ', 'Energy & Mineral Resources Division'],
    ],
    agencies: [
      ['pbs',  'পল্লী বিদ্যুৎ সমিতি', 'Palli Bidyut Samity'],
      ['desco','ডেসকো / ডিপিডিসি', 'DESCO / DPDC'],
      ['titas','তিতাস গ্যাস', 'Titas Gas'],
    ] },

  { id: 'roads', bn: 'সড়ক পরিবহন ও সেতু মন্ত্রণালয়', en: 'Ministry of Road Transport & Bridges',
    divisions: [
      ['rthd', 'সড়ক পরিবহন ও মহাসড়ক বিভাগ', 'Road Transport & Highways Division'],
      ['bd',   'সেতু বিভাগ', 'Bridges Division'],
    ],
    agencies: [
      ['rhd',   'সড়ক ও জনপথ অধিদপ্তর', 'Roads & Highways Department'],
      ['brta',  'বিআরটিএ', 'BRTA'],
      ['brtc',  'বিআরটিসি', 'BRTC'],
    ] },

  { id: 'railways', bn: 'রেলপথ মন্ত্রণালয়', en: 'Ministry of Railways',
    agencies: [['br', 'বাংলাদেশ রেলওয়ে', 'Bangladesh Railway']] },

  { id: 'cht', bn: 'পার্বত্য চট্টগ্রাম বিষয়ক মন্ত্রণালয়', en: 'Ministry of CHT Affairs' },

  { id: 'socialwelfare', bn: 'সমাজকল্যাণ মন্ত্রণালয়', en: 'Ministry of Social Welfare',
    agencies: [['dss', 'সমাজসেবা অধিদপ্তর', 'Department of Social Services']] },

  { id: 'women', bn: 'মহিলা ও শিশু বিষয়ক মন্ত্রণালয়', en: 'Ministry of Women & Children Affairs',
    agencies: [['dwa', 'মহিলা বিষয়ক অধিদপ্তর', 'Department of Women Affairs']] },

  { id: 'health', bn: 'স্বাস্থ্য ও পরিবার কল্যাণ মন্ত্রণালয়', en: 'Ministry of Health & Family Welfare',
    divisions: [
      ['hsd',  'স্বাস্থ্য সেবা বিভাগ', 'Health Services Division'],
      ['mefwd','চিকিৎসা শিক্ষা ও পরিবার কল্যাণ বিভাগ', 'Medical Education & Family Welfare Division'],
    ],
    agencies: [
      ['dghs', 'স্বাস্থ্য অধিদপ্তর', 'DGHS'],
      ['dgda', 'ঔষধ প্রশাসন অধিদপ্তর', 'Directorate General of Drug Administration'],
    ] },

  { id: 'planning', bn: 'পরিকল্পনা মন্ত্রণালয়', en: 'Ministry of Planning',
    divisions: [
      ['pd',    'পরিকল্পনা বিভাগ', 'Planning Division'],
      ['sid',   'পরিসংখ্যান ও তথ্য ব্যবস্থাপনা বিভাগ', 'Statistics & Informatics Division'],
      ['imed',  'বাস্তবায়ন পরিবীক্ষণ ও মূল্যায়ন বিভাগ', 'IMED'],
    ],
    agencies: [
      ['bbs',  'বাংলাদেশ পরিসংখ্যান ব্যুরো', 'BBS'],
      ['cptu', 'কেন্দ্রীয় ক্রয় কারিগরি ইউনিট', 'CPTU / BPPA'],
    ] },

  { id: 'culture', bn: 'সংস্কৃতি বিষয়ক মন্ত্রণালয়', en: 'Ministry of Cultural Affairs' },
  { id: 'liberation', bn: 'মুক্তিযুদ্ধ বিষয়ক মন্ত্রণালয়', en: 'Ministry of Liberation War Affairs' },

  { id: 'disaster', bn: 'দুর্যোগ ব্যবস্থাপনা ও ত্রাণ মন্ত্রণালয়', en: 'Ministry of Disaster Management & Relief',
    agencies: [['ddm', 'দুর্যোগ ব্যবস্থাপনা অধিদপ্তর', 'Department of Disaster Management']] },

  { id: 'environment', bn: 'পরিবেশ, বন ও জলবায়ু পরিবর্তন মন্ত্রণালয়', en: 'Ministry of Environment, Forest & Climate Change',
    agencies: [
      ['doe',    'পরিবেশ অধিদপ্তর', 'Department of Environment'],
      ['forest', 'বন অধিদপ্তর', 'Forest Department'],
    ] },

  { id: 'water', bn: 'পানি সম্পদ মন্ত্রণালয়', en: 'Ministry of Water Resources',
    agencies: [['bwdb', 'পানি উন্নয়ন বোর্ড', 'BWDB']] },

  { id: 'fisheries', bn: 'মৎস্য ও প্রাণিসম্পদ মন্ত্রণালয়', en: 'Ministry of Fisheries & Livestock',
    agencies: [
      ['dof', 'মৎস্য অধিদপ্তর', 'Department of Fisheries'],
      ['dls', 'প্রাণিসম্পদ অধিদপ্তর', 'Department of Livestock Services'],
    ] },

  { id: 'labour', bn: 'শ্রম ও কর্মসংস্থান মন্ত্রণালয়', en: 'Ministry of Labour & Employment',
    agencies: [['dife', 'কলকারখানা ও প্রতিষ্ঠান পরিদর্শন অধিদপ্তর', 'DIFE']] },

  { id: 'shipping', bn: 'নৌপরিবহন মন্ত্রণালয়', en: 'Ministry of Shipping',
    agencies: [
      ['cpa',   'চট্টগ্রাম বন্দর কর্তৃপক্ষ', 'Chattogram Port Authority'],
      ['biwta', 'বিআইডব্লিউটিএ', 'BIWTA'],
      ['biwtc', 'বিআইডব্লিউটিসি', 'BIWTC'],
    ] },

  { id: 'information', bn: 'তথ্য ও সম্প্রচার মন্ত্রণালয়', en: 'Ministry of Information & Broadcasting',
    agencies: [
      ['btv',  'বাংলাদেশ টেলিভিশন', 'Bangladesh Television'],
      ['betar','বাংলাদেশ বেতার', 'Bangladesh Betar'],
      ['pid',  'তথ্য অধিদপ্তর', 'Press Information Department'],
    ] },
]

// ---------------------------------------------------------------------------
// Everything that is not a ministry.
// ---------------------------------------------------------------------------

const STANDALONE: Office[] = [
  // --- executive apex ---
  { id: 'pmo',      bn: 'প্রধানমন্ত্রীর কার্যালয়', en: "Prime Minister's Office",  branch: 'executive', kind: 'body', alias: ['পিএমও', 'PMO'] },
  { id: 'cabinet',  bn: 'মন্ত্রিপরিষদ বিভাগ',      en: 'Cabinet Division',        branch: 'executive', kind: 'division' },
  { id: 'president',bn: 'রাষ্ট্রপতির কার্যালয়',    en: "President's Office",      branch: 'executive', kind: 'body', alias: ['বঙ্গভবন'] },
  { id: 'minister', bn: 'মন্ত্রী / প্রতিমন্ত্রী / উপদেষ্টা', en: 'Minister / Adviser', branch: 'executive', kind: 'elected' },
  { id: 'secretary',bn: 'সচিব / মন্ত্রণালয়ের সচিবালয়', en: 'Secretary / Secretariat', branch: 'executive', kind: 'body' },

  // --- legislative ---
  { id: 'sangsad',  bn: 'জাতীয় সংসদ',            en: 'Jatiya Sangsad',          branch: 'legislative', kind: 'body', alias: ['সংসদ', 'parliament'] },
  { id: 'mp',       bn: 'সংসদ সদস্য (এমপি)',      en: 'Member of Parliament',    branch: 'legislative', kind: 'elected', alias: ['এমপি', 'MP'] },
  { id: 'opposition', bn: 'বিরোধী দলীয় নেতার কার্যালয়', en: 'Leader of the Opposition', branch: 'legislative', kind: 'elected' },
  { id: 'committee',bn: 'সংসদীয় স্থায়ী কমিটি',    en: 'Parliamentary Standing Committee', branch: 'legislative', kind: 'body' },

  // --- judiciary ---
  { id: 'appellate',bn: 'আপিল বিভাগ',             en: 'Appellate Division',      branch: 'judicial', kind: 'court' },
  { id: 'highcourt',bn: 'হাইকোর্ট বিভাগ',          en: 'High Court Division',     branch: 'judicial', kind: 'court' },
  { id: 'district_judge', bn: 'জেলা ও দায়রা জজ আদালত', en: 'District & Sessions Judge Court', branch: 'judicial', kind: 'court' },
  { id: 'magistrate', bn: 'ম্যাজিস্ট্রেট আদালত',   en: 'Magistrate Court',        branch: 'judicial', kind: 'court' },
  { id: 'tribunal', bn: 'ট্রাইব্যুনাল / বিশেষ আদালত', en: 'Tribunal / Special Court', branch: 'judicial', kind: 'court' },

  // --- oversight ---
  { id: 'ec',   bn: 'নির্বাচন কমিশন',              en: 'Election Commission',     branch: 'oversight', kind: 'body', alias: ['ইসি', 'EC'] },
  { id: 'acc',  bn: 'দুর্নীতি দমন কমিশন',          en: 'Anti-Corruption Commission', branch: 'oversight', kind: 'body', alias: ['দুদক', 'ACC'] },
  { id: 'cag',  bn: 'মহাহিসাব নিরীক্ষক ও নিয়ন্ত্রকের কার্যালয়', en: 'Comptroller & Auditor General', branch: 'oversight', kind: 'body', alias: ['সিএজি', 'CAG'] },
  { id: 'psc',  bn: 'সরকারি কর্ম কমিশন',          en: 'Public Service Commission', branch: 'oversight', kind: 'body', alias: ['পিএসসি', 'PSC', 'BCS'] },
  { id: 'nhrc', bn: 'জাতীয় মানবাধিকার কমিশন',    en: 'National Human Rights Commission', branch: 'oversight', kind: 'body' },
  { id: 'ic',   bn: 'তথ্য কমিশন',                 en: 'Information Commission',  branch: 'oversight', kind: 'body', alias: ['RTI', 'তথ্য অধিকার'] },

  // --- local government ---
  { id: 'citycorp',  bn: 'সিটি কর্পোরেশন',        en: 'City Corporation',        branch: 'local', kind: 'body',
    alias: ['ট্রেড লাইসেন্স', 'trade licence', 'trade license', 'হোল্ডিং ট্যাক্স', 'holding tax', 'জন্ম নিবন্ধন', 'জন্ম সনদ', 'birth certificate', 'মৃত্যু নিবন্ধন'] },
  { id: 'mayor',     bn: 'মেয়র',                 en: 'Mayor',                   branch: 'local', kind: 'elected' },
  { id: 'councillor',bn: 'ওয়ার্ড কাউন্সিলর',      en: 'Ward Councillor',         branch: 'local', kind: 'elected' },
  { id: 'pourashava',bn: 'পৌরসভা',               en: 'Pourashava (Municipality)', branch: 'local', kind: 'body',
    alias: ['ট্রেড লাইসেন্স', 'trade licence', 'trade license', 'হোল্ডিং ট্যাক্স', 'holding tax', 'জন্ম নিবন্ধন', 'জন্ম সনদ', 'birth certificate'] },
  { id: 'upazila_parishad', bn: 'উপজেলা পরিষদ',  en: 'Upazila Parishad',        branch: 'local', kind: 'body' },
  { id: 'upazila_chairman', bn: 'উপজেলা চেয়ারম্যান', en: 'Upazila Chairman',    branch: 'local', kind: 'elected' },
  { id: 'union_parishad', bn: 'ইউনিয়ন পরিষদ',    en: 'Union Parishad',          branch: 'local', kind: 'body',
    alias: ['ইউপি', 'UP', 'জন্ম নিবন্ধন', 'জন্ম সনদ', 'birth certificate', 'মৃত্যু নিবন্ধন', 'ওয়ারিশ সনদ', 'নাগরিক সনদ', 'ট্রেড লাইসেন্স', 'trade licence'] },
  { id: 'up_chairman',bn: 'ইউপি চেয়ারম্যান',      en: 'Union Parishad Chairman', branch: 'local', kind: 'elected' },
  { id: 'up_member', bn: 'ইউপি সদস্য (মেম্বার)',  en: 'Union Parishad Member',   branch: 'local', kind: 'elected', alias: ['মেম্বার'] },
  { id: 'zila_parishad', bn: 'জেলা পরিষদ',       en: 'Zila Parishad',           branch: 'local', kind: 'body' },

  // --- financial regulators & markets ---
  { id: 'bb',    bn: 'বাংলাদেশ ব্যাংক',           en: 'Bangladesh Bank',         branch: 'financial', kind: 'body', alias: ['কেন্দ্রীয় ব্যাংক'] },
  { id: 'bsec',  bn: 'বাংলাদেশ সিকিউরিটিজ ও এক্সচেঞ্জ কমিশন', en: 'BSEC', branch: 'financial', kind: 'body', alias: ['বিএসইসি', 'SEC', 'শেয়ারবাজার নিয়ন্ত্রক'] },
  { id: 'dse',   bn: 'ঢাকা স্টক এক্সচেঞ্জ',        en: 'Dhaka Stock Exchange',    branch: 'financial', kind: 'body', alias: ['ডিএসই', 'DSE'] },
  { id: 'cse',   bn: 'চট্টগ্রাম স্টক এক্সচেঞ্জ',     en: 'Chittagong Stock Exchange', branch: 'financial', kind: 'body', alias: ['সিএসই', 'CSE'] },
  { id: 'nbr',   bn: 'জাতীয় রাজস্ব বোর্ড',        en: 'National Board of Revenue', branch: 'financial', kind: 'body', alias: ['এনবিআর', 'NBR', 'কর', 'ভ্যাট'] },
  { id: 'rjsc',  bn: 'যৌথ মূলধন কোম্পানি ও ফার্মসমূহের পরিদপ্তর', en: 'RJSC', branch: 'financial', kind: 'body', alias: ['আরজেএসসি', 'RJSC'] },
  { id: 'idra',  bn: 'বীমা উন্নয়ন ও নিয়ন্ত্রণ কর্তৃপক্ষ', en: 'IDRA', branch: 'financial', kind: 'body' },
  { id: 'bfiu',  bn: 'বাংলাদেশ ফিনান্সিয়াল ইন্টেলিজেন্স ইউনিট', en: 'BFIU', branch: 'financial', kind: 'body', alias: ['মানি লন্ডারিং'] },
  { id: 'sob',   bn: 'রাষ্ট্রায়ত্ত ব্যাংক',         en: 'State-owned Bank',        branch: 'financial', kind: 'body', alias: ['সোনালী', 'জনতা', 'অগ্রণী', 'রূপালী'] },
  { id: 'btrc',  bn: 'বিটিআরসি',                  en: 'BTRC',                    branch: 'financial', kind: 'body' },
  { id: 'berc',  bn: 'বাংলাদেশ এনার্জি রেগুলেটরি কমিশন', en: 'BERC',            branch: 'financial', kind: 'body' },

  // --- law enforcement ---
  { id: 'police',  bn: 'বাংলাদেশ পুলিশ / থানা',   en: 'Bangladesh Police / Thana', branch: 'security', kind: 'counter', alias: ['থানা', 'ওসি', 'এসআই'] },
  { id: 'db',      bn: 'গোয়েন্দা পুলিশ (ডিবি)',   en: 'Detective Branch',        branch: 'security', kind: 'counter' },
  { id: 'traffic', bn: 'ট্রাফিক পুলিশ',           en: 'Traffic Police',          branch: 'security', kind: 'counter' },
  { id: 'rab',     bn: 'র‍্যাব',                   en: 'RAB',                     branch: 'security', kind: 'body' },
  { id: 'bgb',     bn: 'বর্ডার গার্ড বাংলাদেশ',    en: 'Border Guard Bangladesh', branch: 'security', kind: 'body' },
  { id: 'ansar',   bn: 'আনসার ও ভিডিপি',         en: 'Ansar & VDP',             branch: 'security', kind: 'body' },

  // --- field administration: the counters citizens actually stand at ---
  { id: 'dc',        bn: 'জেলা প্রশাসকের কার্যালয়', en: 'Deputy Commissioner Office', branch: 'field', kind: 'counter', alias: ['ডিসি অফিস'] },
  { id: 'uno',       bn: 'উপজেলা নির্বাহী অফিসারের কার্যালয়', en: 'UNO Office',   branch: 'field', kind: 'counter', alias: ['ইউএনও'] },
  { id: 'ac_land',   bn: 'সহকারী কমিশনার (ভূমি) অফিস', en: 'AC (Land) Office',   branch: 'field', kind: 'counter', alias: ['এসিল্যান্ড', 'এসি ল্যান্ড'] },
  { id: 'land_office',bn: 'ইউনিয়ন ভূমি অফিস',     en: 'Union Land Office',       branch: 'field', kind: 'counter', alias: ['তহশিল', 'নামজারি', 'খতিয়ান'] },
  { id: 'subregistry',bn: 'সাব-রেজিস্ট্রি অফিস',   en: 'Sub-Registry Office',     branch: 'field', kind: 'counter', alias: ['দলিল', 'রেজিস্ট্রি'] },
  { id: 'passport',  bn: 'পাসপোর্ট অফিস',         en: 'Passport Office',         branch: 'field', kind: 'counter',
    alias: ['ই-পাসপোর্ট', 'e-passport', 'passport', 'MRP', 'পুলিশ ভেরিফিকেশন'] },
  { id: 'brta_office',bn: 'বিআরটিএ সার্কেল অফিস',  en: 'BRTA Circle Office',      branch: 'field', kind: 'counter',
    alias: ['লাইসেন্স', 'ফিটনেস', 'ড্রাইভিং লাইসেন্স', 'driving licence', 'driving license', 'গাড়ির রেজিস্ট্রেশন', 'ট্যাক্স টোকেন'] },
  { id: 'hospital',  bn: 'সরকারি হাসপাতাল / স্বাস্থ্য কমপ্লেক্স', en: 'Government Hospital', branch: 'field', kind: 'counter' },
  { id: 'school',    bn: 'সরকারি স্কুল / কলেজ / মাদ্রাসা', en: 'Government School / College', branch: 'field', kind: 'counter' },
  { id: 'electricity',bn: 'বিদ্যুৎ অফিস / পল্লী বিদ্যুৎ', en: 'Electricity Office', branch: 'field', kind: 'counter' },
  { id: 'wasa',      bn: 'ওয়াসা / গ্যাস অফিস',     en: 'WASA / Gas Office',       branch: 'field', kind: 'counter' },
  { id: 'social_office',bn: 'সমাজসেবা অফিস',      en: 'Social Services Office',  branch: 'field', kind: 'counter', alias: ['ভাতা', 'বয়স্ক ভাতা'] },
  { id: 'agri_office',bn: 'কৃষি অফিস',            en: 'Agriculture Office',      branch: 'field', kind: 'counter', alias: ['সার', 'বীজ'] },
  { id: 'election_office', bn: 'নির্বাচন অফিস / এনআইডি', en: 'Election Office / NID', branch: 'field', kind: 'counter',
    alias: ['ভোটার', 'এনআইডি', 'NID', 'জাতীয় পরিচয়পত্র', 'পরিচয়পত্র', 'আইডি কার্ড', 'স্মার্ট কার্ড', 'ভোটার আইডি', 'সংশোধন'] },
  { id: 'sp_office', bn: 'পুলিশ সুপারের কার্যালয়', en: 'Superintendent of Police', branch: 'security', kind: 'counter', alias: ['এসপি'] },
  { id: 'range_dig', bn: 'রেঞ্জ ডিআইজি', en: 'Range DIG', branch: 'security', kind: 'body' },
  { id: 'igp',       bn: 'পুলিশ মহাপরিদর্শক', en: 'Inspector General of Police', branch: 'security', kind: 'body', alias: ['আইজিপি'] },
  { id: 'civil_surgeon', bn: 'সিভিল সার্জন', en: 'Civil Surgeon', branch: 'field', kind: 'counter' },
  { id: 'ueo',       bn: 'উপজেলা শিক্ষা অফিসার', en: 'Upazila Education Officer', branch: 'field', kind: 'counter' },
  { id: 'div_commissioner', bn: 'বিভাগীয় কমিশনার', en: 'Divisional Commissioner', branch: 'field', kind: 'body' },
  { id: 'other',     bn: 'অন্যান্য সরকারি দপ্তর',   en: 'Other government office', branch: 'field', kind: 'counter' },
]

/**
 * The ladder, as one table.
 *
 * Kept separate from the office literals so the chain can be read and audited in
 * one place: a wrong rung sends a citizen's petition to an authority with no
 * jurisdiction, which wastes the one attempt most people make.
 *
 * Where a chain runs out, it ends at the ministry with the mandate, and from
 * there the remaining routes are the ACC for corruption and the Information
 * Commission for withheld information. Those are terminal by design.
 */
const ESCALATION: Record<string, string> = {
  // local government
  up_member:        'up_chairman',
  up_chairman:      'uno',
  union_parishad:   'uno',
  councillor:       'mayor',
  mayor:            'citycorp',
  citycorp:         'div.lgd',
  pourashava:       'uno',
  upazila_chairman: 'dc',
  upazila_parishad: 'dc',
  zila_parishad:    'div.lgd',

  // field administration
  land_office:  'ac_land',
  ac_land:      'uno',
  uno:          'dc',
  dc:           'div_commissioner',
  div_commissioner: 'min.pubadmin',
  subregistry:  'ag.registry',
  passport:     'ag.dip',
  brta_office:  'ag.brta',
  election_office: 'ec',
  social_office: 'ag.dss',
  agri_office:  'ag.dae',
  electricity:  'div.powerd',
  wasa:         'min.lgrd',

  // police
  police:   'sp_office',
  traffic:  'sp_office',
  db:       'sp_office',
  sp_office:'range_dig',
  range_dig:'igp',
  igp:      'div.psd',

  // health and education
  hospital:       'civil_surgeon',
  civil_surgeon:  'ag.dghs',
  school:         'ueo',
  ueo:            'ag.dpe',

  // agencies roll up to their ministry
  'ag.registry': 'div.ljd',
  'ag.dip':      'div.ssd',
  'ag.brta':     'div.rthd',
  'ag.dss':      'min.socialwelfare',
  'ag.dae':      'min.agriculture',
  'ag.dghs':     'div.hsd',
  'ag.dpe':      'min.primary',
  'ag.lged':     'div.lgd',
  'ag.rhd':      'div.rthd',
  'ag.pwd':      'min.housing',
}

/** The full chain above an office, ending where the ladder runs out. */
export function escalationPath(officeId: string): Office[] {
  const out: Office[] = []
  const seen = new Set<string>([officeId])
  let next = ESCALATION[officeId]
  while (next && !seen.has(next)) {
    seen.add(next)
    const o = BY_ID_LAZY().get(next)
    if (!o) break
    out.push(o)
    next = ESCALATION[next]
  }
  return out
}

/** The single next rung, or undefined at the top. */
export const nextAuthority = (officeId: string): Office | undefined =>
  escalationPath(officeId)[0]

/**
 * Terminal routes that stay open no matter how far the ladder went. An office
 * ignoring every rung is itself the thing the ACC exists for.
 */
export const FINAL_ROUTES = ['acc', 'ic', 'nhrc'] as const

// ---------------------------------------------------------------------------
// Flatten the ministry tree into the same shape as everything else.
// ---------------------------------------------------------------------------

function flatten(): Office[] {
  const out: Office[] = [...STANDALONE]
  for (const m of MINISTRIES) {
    out.push({ id: `min.${m.id}`, bn: m.bn, en: m.en, branch: 'executive', kind: 'ministry' })
    for (const [id, bn, en] of m.divisions ?? [])
      out.push({ id: `div.${id}`, bn, en, branch: 'executive', kind: 'division', parent: `min.${m.id}` })
    for (const [id, bn, en] of m.agencies ?? [])
      out.push({ id: `ag.${id}`, bn, en, branch: 'executive', kind: 'agency', parent: `min.${m.id}` })
  }
  return out
}

export const OFFICES: readonly Office[] = flatten()

const BY_ID: Map<string, Office> = new Map(OFFICES.map(o => [o.id, o]))

// escalationPath() is defined above OFFICES so the ladder table sits beside the
// office literals it refers to. This defers the lookup until first call.
function BY_ID_LAZY(): Map<string, Office> { return BY_ID }

export const officeById = (id: string): Office | undefined => BY_ID.get(id)
export const OFFICE_IDS = OFFICES.map(o => o.id) as [string, ...string[]]

export const officesInBranch = (b: Branch): Office[] => OFFICES.filter(o => o.branch === b)

/** Ministry → its divisions and agencies, for the office browser. */
export const childrenOf = (id: string): Office[] => OFFICES.filter(o => o.parent === id)

/** Walk up to the ministry/branch root. Used for roll-up aggregation. */
export function ancestry(id: string): Office[] {
  const chain: Office[] = []
  let cur = BY_ID.get(id)
  while (cur) {
    chain.push(cur)
    cur = cur.parent ? BY_ID.get(cur.parent) : undefined
  }
  return chain
}

/**
 * The offices a first-time reporter is most likely to want, shown before search.
 *
 * ORDER IS THE CLAIM. This list is the first thing anyone opening the field
 * sees, and `rank()` below promotes whatever is in it a whole tier, so it
 * decides both what is browsed and what is found.
 *
 * It used to lead with the two land offices, which was an assumption nobody had
 * checked. Measured 2026-09-11 it is the wrong one: TIB's June 2026 household
 * survey puts passport and BRTA above land for bribery, the largest
 * single-service citizens' group in the country is a passport group, and across
 * every Bangladeshi Reddit room নামজারি, AC Land and land mutation return zero
 * hits while NID, passport, birth certificate, trade licence, holding tax and
 * driving licence are what people actually write. `election_office` is the NID
 * counter and was missing from this list altogether.
 *
 * Land stays on the list. It is a real grievance and the ledger is built for
 * it; it is simply not what a first-time reporter arrives holding.
 */
export const COMMON_OFFICES = [
  'passport', 'election_office', 'union_parishad', 'brta_office', 'citycorp',
  'hospital', 'police', 'land_office', 'subregistry', 'ac_land',
  'social_office', 'electricity',
] as const

// ---------------------------------------------------------------------------
// Search.
//
// 190 offices in a native <select> is a list nobody scrolls: the office you
// want is somewhere past the fortieth ministry. `alias` has carried acronyms
// and short names since the registry was written; this is what finally reads it.

const norm = (v: string): string =>
  v.toLowerCase()
    // Bangla and Latin punctuation, so "সাব-রেজিস্ট্রি" is reached by "সাব রেজিস্ট্রি".
    .replace(/[-/(),.'’৤৥]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

/** Every string an office answers to, in both languages plus its aliases. */
const haystack = (o: Office): string[] => [o.bn, o.en, ...(o.alias ?? [])].map(norm)

/**
 * Rank, low is better. A name that starts with the query beats one that starts
 * a later word, which beats a match buried mid-word.
 *
 * The two adjustments matter more than the base tiers. A commonly reported
 * office is promoted one tier, and ties break toward the counter you stand at
 * rather than the ministry you write to. Without them "পুলিশ" answers with the
 * Superintendent's office and "ভূমি" with the ministry, when the thana and the
 * union land office are what almost everybody filing means.
 */
function rank(o: Office, q: string): number {
  let best = Infinity
  for (const h of haystack(o)) {
    if (h === q) best = Math.min(best, 0)
    else if (h.startsWith(q)) best = Math.min(best, 1)
    else if (h.includes(' ' + q)) best = Math.min(best, 2)
    else if (h.includes(q)) best = Math.min(best, 3)
  }
  if (best === Infinity) return Infinity
  const common = (COMMON_OFFICES as readonly string[]).includes(o.id)
  const tier = Math.max(0, best - (common ? 1 : 0))
  return tier * 10 + (common ? 0 : o.kind === 'counter' ? 1 : 2)
}

/** Offices matching `query`, best first. An empty query returns nothing. */
export function searchOffices(query: string, limit = 40): Office[] {
  const q = norm(query)
  if (!q) return []
  return OFFICES
    .map(o => ({ o, r: rank(o, q) }))
    .filter(x => x.r !== Infinity)
    .sort((a, b) => a.r - b.r)
    .slice(0, limit)
    .map(x => x.o)
}
