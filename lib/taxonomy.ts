// Taxonomy. Deliberately broader than bribery — see 00_SESSION_CONTEXT.md.
// ghush.site's largest category is their catch-all (38% of 2816 reports) because
// their users report things that are not bribes. Our categories are the specificity
// their name carries, which is why the name can stay general.

export const CATEGORIES = [
  { id: 'ghush',       bn: 'ঘুষ',                 hint: 'সেবার বিনিময়ে টাকা দাবি' },
  { id: 'overcharge',  bn: 'অতিরিক্ত ফি',          hint: 'সরকারি নির্ধারিত ফি-র চেয়ে বেশি আদায়' },
  { id: 'no_receipt',  bn: 'রসিদ ছাড়া টাকা',       hint: 'টাকা নেওয়া হয়েছে, রসিদ দেওয়া হয়নি' },
  { id: 'horrani',     bn: 'হয়রানি',              hint: 'বারবার ঘোরানো, অপমান, ভয় দেখানো' },
  { id: 'absent',      bn: 'অনুপস্থিতি',           hint: 'কর্মঘণ্টায় দায়িত্বপ্রাপ্ত ব্যক্তি অনুপস্থিত' },
  { id: 'refusal',     bn: 'সেবা প্রত্যাখ্যান',     hint: 'কাগজপত্র ঠিক থাকা সত্ত্বেও সেবা দেওয়া হয়নি' },
  { id: 'delay',       bn: 'ইচ্ছাকৃত বিলম্ব',       hint: 'নির্ধারিত সময়ের বাইরে ঝুলিয়ে রাখা' },
  { id: 'favour',      bn: 'স্বজনপ্রীতি',           hint: 'সিরিয়াল ভেঙে পরিচিতজনকে আগে সেবা' },
  { id: 'fund_abuse',  bn: 'তহবিল অপব্যবহার',      hint: 'বরাদ্দ বা প্রাপ্য আটকে রাখা বা সরানো' },
  { id: 'power_abuse', bn: 'ক্ষমতার অপব্যবহার',     hint: 'পদ ব্যবহার করে চাপ, দখল বা সুবিধা আদায়' },
] as const

export const DIVISIONS = [
  'ঢাকা', 'চট্টগ্রাম', 'রাজশাহী', 'খুলনা', 'বরিশাল', 'সিলেট', 'রংপুর', 'ময়মনসিংহ',
] as const

// Office types, not office names. A specific office is free text on the report.
export const OFFICE_TYPES = [
  'ইউনিয়ন পরিষদ', 'পৌরসভা', 'সিটি কর্পোরেশন', 'উপজেলা পরিষদ', 'ভূমি অফিস',
  'সাব-রেজিস্ট্রি অফিস', 'পাসপোর্ট অফিস', 'বিআরটিএ', 'থানা / পুলিশ', 'আদালত',
  'হাসপাতাল / স্বাস্থ্য', 'শিক্ষা প্রতিষ্ঠান', 'বিদ্যুৎ / পল্লী বিদ্যুৎ', 'ওয়াসা / গ্যাস',
  'সমাজসেবা', 'কৃষি অফিস', 'ব্যাংক / আর্থিক প্রতিষ্ঠান', 'বেসরকারি প্রতিষ্ঠান', 'অন্যান্য',
] as const

export type CategoryId = (typeof CATEGORIES)[number]['id']
