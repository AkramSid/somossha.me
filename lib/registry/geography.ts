// Bangladesh administrative geography: 8 divisions, 64 districts.
//
// This is a registry, not free text. The old schema took `district` as a string,
// which meant "ঢাকা", "Dhaka", "dhaka " and "ঢাকা জেলা" were four different
// districts as far as any aggregation was concerned. A map that splits one
// district four ways is worse than no map, so the district is now a closed set
// and the free-text field moves down a level, to upazila.

export type DivisionId =
  | 'dhaka' | 'chattogram' | 'rajshahi' | 'khulna'
  | 'barishal' | 'sylhet' | 'rangpur' | 'mymensingh'

export type Division = {
  id: DivisionId
  bn: string
  en: string
}

export const DIVISIONS: readonly Division[] = [
  { id: 'dhaka',      bn: 'ঢাকা',      en: 'Dhaka' },
  { id: 'chattogram', bn: 'চট্টগ্রাম',   en: 'Chattogram' },
  { id: 'rajshahi',   bn: 'রাজশাহী',    en: 'Rajshahi' },
  { id: 'khulna',     bn: 'খুলনা',      en: 'Khulna' },
  { id: 'barishal',   bn: 'বরিশাল',     en: 'Barishal' },
  { id: 'sylhet',     bn: 'সিলেট',      en: 'Sylhet' },
  { id: 'rangpur',    bn: 'রংপুর',      en: 'Rangpur' },
  { id: 'mymensingh', bn: 'ময়মনসিংহ',  en: 'Mymensingh' },
] as const

export type District = {
  id: string
  bn: string
  en: string
  division: DivisionId
  /**
   * Population, BBS 2022 census. Deliberately absent for now.
   *
   * Per-capita normalisation is the correct way to rank districts, raw report
   * counts mostly measure population, so Dhaka wins every chart by default and
   * the chart says nothing. But inventing 64 numbers to make a chart work is how
   * a ledger loses the right to be believed. The field exists, the code paths
   * handle it, and `perCapita` returns null until the real figures are imported.
   */
  pop?: number
}

export const DISTRICTS: readonly District[] = [
  // ঢাকা, 13
  { id: 'dhaka',          bn: 'ঢাকা',          en: 'Dhaka',          division: 'dhaka' },
  { id: 'faridpur',       bn: 'ফরিদপুর',       en: 'Faridpur',       division: 'dhaka' },
  { id: 'gazipur',        bn: 'গাজীপুর',        en: 'Gazipur',        division: 'dhaka' },
  { id: 'gopalganj',      bn: 'গোপালগঞ্জ',      en: 'Gopalganj',      division: 'dhaka' },
  { id: 'kishoreganj',    bn: 'কিশোরগঞ্জ',      en: 'Kishoreganj',    division: 'dhaka' },
  { id: 'madaripur',      bn: 'মাদারীপুর',      en: 'Madaripur',      division: 'dhaka' },
  { id: 'manikganj',      bn: 'মানিকগঞ্জ',      en: 'Manikganj',      division: 'dhaka' },
  { id: 'munshiganj',     bn: 'মুন্সিগঞ্জ',       en: 'Munshiganj',     division: 'dhaka' },
  { id: 'narayanganj',    bn: 'নারায়ণগঞ্জ',     en: 'Narayanganj',    division: 'dhaka' },
  { id: 'narsingdi',      bn: 'নরসিংদী',        en: 'Narsingdi',      division: 'dhaka' },
  { id: 'rajbari',        bn: 'রাজবাড়ী',        en: 'Rajbari',        division: 'dhaka' },
  { id: 'shariatpur',     bn: 'শরীয়তপুর',       en: 'Shariatpur',     division: 'dhaka' },
  { id: 'tangail',        bn: 'টাঙ্গাইল',        en: 'Tangail',        division: 'dhaka' },

  // চট্টগ্রাম, 11
  { id: 'bandarban',      bn: 'বান্দরবান',       en: 'Bandarban',      division: 'chattogram' },
  { id: 'brahmanbaria',   bn: 'ব্রাহ্মণবাড়িয়া',   en: 'Brahmanbaria',   division: 'chattogram' },
  { id: 'chandpur',       bn: 'চাঁদপুর',         en: 'Chandpur',       division: 'chattogram' },
  { id: 'chattogram',     bn: 'চট্টগ্রাম',        en: 'Chattogram',     division: 'chattogram' },
  { id: 'coxsbazar',      bn: 'কক্সবাজার',       en: "Cox's Bazar",    division: 'chattogram' },
  { id: 'cumilla',        bn: 'কুমিল্লা',         en: 'Cumilla',        division: 'chattogram' },
  { id: 'feni',           bn: 'ফেনী',           en: 'Feni',           division: 'chattogram' },
  { id: 'khagrachhari',   bn: 'খাগড়াছড়ি',       en: 'Khagrachhari',   division: 'chattogram' },
  { id: 'lakshmipur',     bn: 'লক্ষ্মীপুর',        en: 'Lakshmipur',     division: 'chattogram' },
  { id: 'noakhali',       bn: 'নোয়াখালী',       en: 'Noakhali',       division: 'chattogram' },
  { id: 'rangamati',      bn: 'রাঙ্গামাটি',       en: 'Rangamati',      division: 'chattogram' },

  // রাজশাহী, 8
  { id: 'bogura',         bn: 'বগুড়া',          en: 'Bogura',         division: 'rajshahi' },
  { id: 'chapainawabganj',bn: 'চাঁপাইনবাবগঞ্জ',   en: 'Chapainawabganj',division: 'rajshahi' },
  { id: 'joypurhat',      bn: 'জয়পুরহাট',       en: 'Joypurhat',      division: 'rajshahi' },
  { id: 'naogaon',        bn: 'নওগাঁ',          en: 'Naogaon',        division: 'rajshahi' },
  { id: 'natore',         bn: 'নাটোর',          en: 'Natore',         division: 'rajshahi' },
  { id: 'pabna',          bn: 'পাবনা',          en: 'Pabna',          division: 'rajshahi' },
  { id: 'rajshahi',       bn: 'রাজশাহী',        en: 'Rajshahi',       division: 'rajshahi' },
  { id: 'sirajganj',      bn: 'সিরাজগঞ্জ',       en: 'Sirajganj',      division: 'rajshahi' },

  // খুলনা, 10
  { id: 'bagerhat',       bn: 'বাগেরহাট',        en: 'Bagerhat',       division: 'khulna' },
  { id: 'chuadanga',      bn: 'চুয়াডাঙ্গা',       en: 'Chuadanga',      division: 'khulna' },
  { id: 'jashore',        bn: 'যশোর',           en: 'Jashore',        division: 'khulna' },
  { id: 'jhenaidah',      bn: 'ঝিনাইদহ',        en: 'Jhenaidah',      division: 'khulna' },
  { id: 'khulna',         bn: 'খুলনা',          en: 'Khulna',         division: 'khulna' },
  { id: 'kushtia',        bn: 'কুষ্টিয়া',         en: 'Kushtia',        division: 'khulna' },
  { id: 'magura',         bn: 'মাগুরা',          en: 'Magura',         division: 'khulna' },
  { id: 'meherpur',       bn: 'মেহেরপুর',        en: 'Meherpur',       division: 'khulna' },
  { id: 'narail',         bn: 'নড়াইল',          en: 'Narail',         division: 'khulna' },
  { id: 'satkhira',       bn: 'সাতক্ষীরা',        en: 'Satkhira',       division: 'khulna' },

  // বরিশাল, 6
  { id: 'barguna',        bn: 'বরগুনা',          en: 'Barguna',        division: 'barishal' },
  { id: 'barishal',       bn: 'বরিশাল',         en: 'Barishal',       division: 'barishal' },
  { id: 'bhola',          bn: 'ভোলা',           en: 'Bhola',          division: 'barishal' },
  { id: 'jhalokati',      bn: 'ঝালকাঠি',        en: 'Jhalokati',      division: 'barishal' },
  { id: 'patuakhali',     bn: 'পটুয়াখালী',       en: 'Patuakhali',     division: 'barishal' },
  { id: 'pirojpur',       bn: 'পিরোজপুর',        en: 'Pirojpur',       division: 'barishal' },

  // সিলেট, 4
  { id: 'habiganj',       bn: 'হবিগঞ্জ',         en: 'Habiganj',       division: 'sylhet' },
  { id: 'moulvibazar',    bn: 'মৌলভীবাজার',      en: 'Moulvibazar',    division: 'sylhet' },
  { id: 'sunamganj',      bn: 'সুনামগঞ্জ',       en: 'Sunamganj',      division: 'sylhet' },
  { id: 'sylhet',         bn: 'সিলেট',          en: 'Sylhet',         division: 'sylhet' },

  // রংপুর, 8
  { id: 'dinajpur',       bn: 'দিনাজপুর',        en: 'Dinajpur',       division: 'rangpur' },
  { id: 'gaibandha',      bn: 'গাইবান্ধা',        en: 'Gaibandha',      division: 'rangpur' },
  { id: 'kurigram',       bn: 'কুড়িগ্রাম',        en: 'Kurigram',       division: 'rangpur' },
  { id: 'lalmonirhat',    bn: 'লালমনিরহাট',      en: 'Lalmonirhat',    division: 'rangpur' },
  { id: 'nilphamari',     bn: 'নীলফামারী',       en: 'Nilphamari',     division: 'rangpur' },
  { id: 'panchagarh',     bn: 'পঞ্চগড়',         en: 'Panchagarh',     division: 'rangpur' },
  { id: 'rangpur',        bn: 'রংপুর',          en: 'Rangpur',        division: 'rangpur' },
  { id: 'thakurgaon',     bn: 'ঠাকুরগাঁও',        en: 'Thakurgaon',     division: 'rangpur' },

  // ময়মনসিংহ, 4
  { id: 'jamalpur',       bn: 'জামালপুর',        en: 'Jamalpur',       division: 'mymensingh' },
  { id: 'mymensingh',     bn: 'ময়মনসিংহ',      en: 'Mymensingh',     division: 'mymensingh' },
  { id: 'netrokona',      bn: 'নেত্রকোণা',       en: 'Netrokona',      division: 'mymensingh' },
  { id: 'sherpur',        bn: 'শেরপুর',         en: 'Sherpur',        division: 'mymensingh' },
] as const

/** The 12 city corporations. Reports against a mayor's office resolve here. */
export const CITY_CORPORATIONS = [
  { id: 'dncc', bn: 'ঢাকা উত্তর সিটি কর্পোরেশন',  district: 'dhaka' },
  { id: 'dscc', bn: 'ঢাকা দক্ষিণ সিটি কর্পোরেশন', district: 'dhaka' },
  { id: 'ccc',  bn: 'চট্টগ্রাম সিটি কর্পোরেশন',   district: 'chattogram' },
  { id: 'kcc',  bn: 'খুলনা সিটি কর্পোরেশন',      district: 'khulna' },
  { id: 'rcc',  bn: 'রাজশাহী সিটি কর্পোরেশন',    district: 'rajshahi' },
  { id: 'scc',  bn: 'সিলেট সিটি কর্পোরেশন',     district: 'sylhet' },
  { id: 'bcc',  bn: 'বরিশাল সিটি কর্পোরেশন',    district: 'barishal' },
  { id: 'rpcc', bn: 'রংপুর সিটি কর্পোরেশন',     district: 'rangpur' },
  { id: 'mcc',  bn: 'ময়মনসিংহ সিটি কর্পোরেশন', district: 'mymensingh' },
  { id: 'cucc', bn: 'কুমিল্লা সিটি কর্পোরেশন',    district: 'cumilla' },
  { id: 'gcc',  bn: 'গাজীপুর সিটি কর্পোরেশন',    district: 'gazipur' },
  { id: 'ncc',  bn: 'নারায়ণগঞ্জ সিটি কর্পোরেশন', district: 'narayanganj' },
] as const

// ---- lookups, built once ----

// Keyed by plain string: these lookups take untrusted input (a URL segment, a
// form field), so the caller should not have to prove the id is valid first.
const DISTRICT_BY_ID: Map<string, District> = new Map(DISTRICTS.map(d => [d.id, d]))
const DIVISION_BY_ID: Map<string, Division> = new Map(DIVISIONS.map(d => [d.id, d]))

export const districtById = (id: string): District | undefined => DISTRICT_BY_ID.get(id)
export const divisionById = (id: string): Division | undefined => DIVISION_BY_ID.get(id)

export const districtsIn = (division: DivisionId): District[] =>
  DISTRICTS.filter(d => d.division === division)

export const DISTRICT_IDS = DISTRICTS.map(d => d.id) as [string, ...string[]]
export const DIVISION_IDS = DIVISIONS.map(d => d.id) as [DivisionId, ...DivisionId[]]

/**
 * Reports per 100k people, or null when the district's population is unknown.
 * Every caller must handle null, see the note on District.pop.
 */
export function perCapita(districtId: string, reports: number): number | null {
  const pop = DISTRICT_BY_ID.get(districtId)?.pop
  if (!pop) return null
  return (reports / pop) * 100_000
}
