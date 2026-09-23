// THE US FEE CHARTER: what a government service is SUPPOSED to cost and how
// long it is SUPPOSED to take, from the government's own published figures.
//
// Cut from `lib/registry/charter.ts` (Bangladesh) for the US surface. The
// rationale is the same file's, quoted here lightly: the ledger is useless at
// zero rows, and this page is useful at zero rows, so it is the only part of
// the site that can carry a first-time visitor. It answers the question the
// visitor arrived searching for — "how much, how long" — and asks its own
// question second.
//
// THE RULE FOR THIS FILE IS THE SAME AS THE BD ONE, rule F2, and it is not
// negotiable. EVERY figure here comes from a government source, with that
// source's URL and its own last-updated date recorded beside it. Never from a
// blog, a news article, a search summary or memory. A wrong number on a page
// built to rank in search is a permanent, searchable argument that this project
// does not know what it is talking about, and it hands any office a free reply.
//
// When a source page is old, `caveat` says so on the page itself rather than
// hiding it.
//
// The first four services are the ones every US conversation about a federal
// counter actually has: the passport (and its facility acceptance fee), the
// USCIS naturalization and green-card numbers, and the Social Security card
// that the SSA itself says is free. All four were verified against the
// government's own pages on 2026-09-22 (the dates below are the pages' own).

export type USFeeRow = {
  /** What is being paid for. */
  en: string
  /** The amount, already formatted. Free is a value. */
  feeEn: string
}

export type USService = {
  id: string
  en: string
  /** Which registry office this service belongs to, for the report link. */
  officeId: string
  /** One line under the heading. Plain, no selling. */
  leadEn: string
  rows: readonly USFeeRow[]
  /** The headline day count, as the charter words it. */
  daysEn: string
  /** Anything about the day count a reader would otherwise get wrong. */
  daysNoteEn?: string
  source: {
    url: string
    en: string
    dateEn: string
  }
  caveatEn?: string
}

export const US_SERVICES: readonly USService[] = [
  {
    id: 'us-passport',
    en: 'U.S. passport',
    officeId: 'bu.passport',
    leadEn: 'Two separate fees: one to the State Department, one to the facility that accepts your application.',
    rows: [
      { en: 'Adult (16+) passport book, first-time (DS-11)', feeEn: '$130' },
      { en: 'Adult passport card, first-time (DS-11)', feeEn: '$30' },
      { en: 'Adult book and card, first-time (DS-11)', feeEn: '$160' },
      { en: 'Facility acceptance fee (paid where you apply)', feeEn: '$35' },
      { en: 'Adult renewal by mail or online (DS-82), book', feeEn: '$130' },
      { en: 'Adult renewal, card', feeEn: '$30' },
      { en: 'Expedited service (added to the application fee)', feeEn: '$60' },
    ],
    daysEn: 'Routine 6–8 weeks; expedited 2–3 weeks, plus delivery',
    daysNoteEn: 'The clock does not include mailing time to the agency. The State Department prints these as current estimates on its own page.',
    source: {
      url: 'https://travel.state.gov/content/travel/en/passports/how-apply/fees.html',
      en: 'U.S. Department of State, "Passport Fees", with the Passport Fee Chart for acceptance facilities',
      dateEn: 'Fee chart stamped February 2026; the fees page last updated 19 March 2026 (read 22 September 2026)',
    },
    caveatEn: 'A private expediting service will charge more than the $60 expedite fee; the $35 acceptance fee goes to the facility, not the State Department.',
  },
  {
    id: 'us-naturalization',
    en: 'U.S. citizenship (naturalization)',
    officeId: 'bu.uscis',
    leadEn: 'The USCIS filing fee depends on how you file: paper costs more than online.',
    rows: [
      { en: 'Form N-400, naturalization, filing online', feeEn: '$710' },
      { en: 'Form N-400, naturalization, paper filing', feeEn: '$760' },
      { en: 'Reduced fee, income at or below 400% of Federal Poverty Guidelines', feeEn: '$380' },
      { en: 'Form N-600, certificate of citizenship', feeEn: '$1,385' },
      { en: 'Form N-336, hearing on a naturalization denial', feeEn: '$830' },
    ],
    daysEn: 'No published agency-wide day count; processing time varies by field office',
    daysNoteEn: 'USCIS publishes processing times per field office, not a single national figure, so this page does not invent one.',
    source: {
      url: 'https://www.uscis.gov/g-1055',
      en: 'U.S. Citizenship and Immigration Services, "G-1055, Fee Schedule", and 8 CFR Part 106',
      dateEn: 'Fee schedule updated 9 September 2026 (read 22 September 2026)',
    },
    caveatEn: 'Immigration lawyers and notarios charge their own fees on top of the filing fee. A free naturalization exists only for military service under sections 328/329 of the INA.',
  },
  {
    id: 'us-green-card',
    en: 'Green card (permanent residence)',
    officeId: 'bu.uscis',
    leadEn: 'The I-485 adjustment fee, which is separate from any medical exam and from a lawyer.',
    rows: [
      { en: 'Form I-485, adjustment of status, 14 and older, online', feeEn: '$1,390' },
      { en: 'Form I-485, adjustment of status, 14 and older, paper', feeEn: '$1,440' },
      { en: 'Form I-485, under 14, filed with a parent (concurrent)', feeEn: '$950' },
      { en: 'Form I-130, immigrant petition for a relative', feeEn: '$675' },
    ],
    daysEn: 'No published agency-wide day count; processing time varies by field office',
    daysNoteEn: 'A medical exam by a designated civil surgeon is billed separately and is not part of the USCIS fee.',
    source: {
      url: 'https://www.uscis.gov/g-1055',
      en: 'U.S. Citizenship and Immigration Services, "G-1055, Fee Schedule", and 8 CFR Part 106',
      dateEn: 'Fee schedule updated 9 September 2026 (read 22 September 2026)',
    },
    caveatEn: 'The I-485 fee is a filing fee. Premium processing and biometrics, where they apply, are separate line items.',
  },
  {
    id: 'us-ssn-card',
    en: 'Social Security number card',
    officeId: 'dept.ssa',
    leadEn: 'Free to get, free to replace, and most people never need the card at all — knowing the number is enough.',
    rows: [
      { en: 'Original Social Security card (SS-5)', feeEn: 'Free' },
      { en: 'Replacement card', feeEn: 'Free' },
    ],
    daysEn: '5–10 business days to receive the card by mail after the request completes',
    daysNoteEn: 'Advice of any private company charging a "card service fee" is to decline: the SSA charges nothing, and the company adds no advantage.',
    source: {
      url: 'https://www.ssa.gov/faqs/en/questions/KA-02029.html',
      en: 'Social Security Administration, "What does it cost to get a Social Security card?" and the replacement-card page',
      dateEn: 'FAQ updated 7 October 2022; replacement page in print at the time of reading (read 22 September 2026)',
    },
    caveatEn: 'A private company may charge a few hundred dollars to do nothing more than the free government form. The SSA page warns about exactly this.',
  },
]

export const usServiceById = (id: string): USService | undefined =>
  US_SERVICES.find(s => s.id === id)

export const US_SERVICE_IDS = US_SERVICES.map(s => s.id)