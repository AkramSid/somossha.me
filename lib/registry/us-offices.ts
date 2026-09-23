// The US office registry: who a report can be filed against.
//
// The Bangladesh registry (`lib/registry/offices.ts`) is the template this was
// cut from: branch → department → bureau → the counter, plus elected offices,
// courts, oversight bodies and regulators. A report names the office; the
// office carries its own branch, so every chart can roll up without the report
// having to know how.
//
// Shape kept deliberately parallel to the BD registry so the pages, the report
// model and the escalation logic already built for Bangladesh take this tree
// without a second set of machinery — the only real differences are that the
// US registry is English-only (the /us surface has no Bengali) and that
// `escalatesTo` walks toward a Cabinet secretary, an independent commission,
// or the elected official with the mandate rather than toward a ministry.
//
// THE FELONIOUS-NAMES RULE STILL APPLIES. Names are offices, never
// officeholders (18 U.S.C. § 912 bars impersonating a federal officer, and
// naming a person is how a ledger becomes a target). Where the BD registry
// calls the DC "Deputy Commissioner", this registry calls the county official
// "County Clerk" — the office, not the person.

export type USBranch =
  | 'executive'    // Cabinet departments and their bureaus
  | 'legislative'  // Congress
  | 'judicial'     // Federal courts
  | 'oversight'    // GAO, OIGs, commissions that hold agencies to account
  | 'financial'    // Financial regulators & markets
  | 'security'     // Law enforcement & immigration enforcement
  | 'field'        // State & local counters a citizen stands at

// `es`/`blurbEs` translate the branch heading and its one-line description,
// the two things the /us offices page actually renders as prose. Individual
// office and bureau names below stay English-only for now: they are official
// proper nouns (agencies keep their English names even on Spanish-language
// federal pages, e.g. USCIS's own sitio en español), and translating roughly
// a hundred of them accurately is real content work, not a rename — tracked
// as follow-up rather than guessed here.
export const US_BRANCHES: readonly { id: USBranch; en: string; es: string; blurbEn: string; blurbEs: string }[] = [
  { id: 'executive',   en: 'Executive',   es: 'Ejecutivo',    blurbEn: 'The Cabinet departments and the bureaus that run them', blurbEs: 'Los departamentos del Gabinete y las oficinas que los dirigen' },
  { id: 'legislative', en: 'Legislative', es: 'Legislativo',  blurbEn: 'Congress: the House and the Senate', blurbEs: 'El Congreso: la Cámara de Representantes y el Senado' },
  { id: 'judicial',    en: 'Judiciary',   es: 'Judicial',     blurbEn: 'The federal courts, from the Supreme Court down', blurbEs: 'Los tribunales federales, desde la Corte Suprema hacia abajo' },
  { id: 'oversight',   en: 'Oversight',   es: 'Supervisión',  blurbEn: 'GAO, inspectors general, civil-rights and ethics commissions', blurbEs: 'GAO, inspectores generales, comisiones de derechos civiles y ética' },
  { id: 'financial',   en: 'Financial regulators', es: 'Reguladores financieros', blurbEn: 'The Fed, SEC, FDIC, CFPB and the market infrastructure', blurbEs: 'La Reserva Federal, la SEC, la FDIC, la CFPB y la infraestructura de mercado' },
  { id: 'security',    en: 'Law enforcement', es: 'Fuerzas del orden', blurbEn: 'FBI, DHS, DEA, ATF and the uniformed services', blurbEs: 'El FBI, el DHS, la DEA, la ATF y los servicios uniformados' },
  { id: 'field',       en: 'State & local', es: 'Estatal y local', blurbEn: 'DMV, county clerk, SSA field office, city hall', blurbEs: 'El DMV, la oficina del secretario del condado, la oficina local de la SSA, el ayuntamiento' },
]

export type USOfficeKind =
  | 'dept' | 'bureau' | 'agency' | 'commission' | 'elected' | 'court' | 'counter'

export const US_OFFICE_KIND_ES: Record<USOfficeKind, string> = {
  dept: 'departamento', bureau: 'oficina', agency: 'agencia',
  commission: 'comisión', elected: 'cargo electo', court: 'tribunal', counter: 'ventanilla',
}

export type USOffice = {
  id: string
  en: string
  branch: USBranch
  kind: USOfficeKind
  parent?: string
  /** Extra search terms: acronyms, common spellings, the name people type. */
  alias?: string[]
  /** The next rung when this office fails you. Terminal at the Cabinet seat. */
  escalatesTo?: string
}

// ---------------------------------------------------------------------------
// Executive: the Cabinet departments and their biggest bureaus.
// ---------------------------------------------------------------------------

type DeptSpec = {
  id: string
  en: string
  bureaus?: [string, string, string][]  // [id, en, acronym]
}

const DEPARTMENTS: DeptSpec[] = [
  { id: 'state', en: 'Department of State',
    bureaus: [
      ['passport', 'Bureau of Consular Affairs', 'Passport Services'],
      ['visa', 'Bureau of Consular Affairs', 'Visa Services'],
    ] },
  { id: 'treasury', en: 'Department of the Treasury',
    bureaus: [
      ['irs', 'Internal Revenue Service', 'IRS'],
      ['fiscal', 'Bureau of the Fiscal Service', ''],
      ['mm', 'U.S. Mint', ''],
    ] },
  { id: 'justice', en: 'Department of Justice',
    bureaus: [
      ['fb', 'Federal Bureau of Investigation', 'FBI'],
      ['dea', 'Drug Enforcement Administration', 'DEA'],
      ['atf', 'Bureau of Alcohol, Tobacco, Firearms and Explosives', 'ATF'],
      ['usms', 'U.S. Marshals Service', 'USMS'],
      ['uscis-crim', 'Executive Office for Immigration Review', 'EOIR'],
      ['bop', 'Federal Bureau of Prisons', 'BOP'],
    ] },
  { id: 'interior', en: 'Department of the Interior',
    bureaus: [
      ['nps', 'National Park Service', 'NPS'],
      ['blm', 'Bureau of Land Management', 'BLM'],
      ['bia', 'Bureau of Indian Affairs', 'BIA'],
    ] },
  { id: 'agriculture', en: 'Department of Agriculture',
    bureaus: [
      ['fsis', 'Food Safety and Inspection Service', 'FSIS'],
      ['usfs', 'Forest Service', ''],
      ['snap', 'Food and Nutrition Service', 'SNAP'],
    ] },
  { id: 'commerce', en: 'Department of Commerce',
    bureaus: [
      ['census', 'U.S. Census Bureau', ''],
      ['noaa', 'National Oceanic and Atmospheric Administration', 'NOAA'],
      ['pto', 'Patent and Trademark Office', 'USPTO'],
    ] },
  { id: 'labor', en: 'Department of Labor',
    bureaus: [
      ['osha', 'Occupational Safety and Health Administration', 'OSHA'],
      ['dol-wage', 'Wage and Hour Division', ''],
      ['ul', 'Unemployment Insurance Service', 'UI'],
      ['eeb', 'Employee Benefits Security Administration', 'EBSA'],
    ] },
  { id: 'hhs', en: 'Department of Health and Human Services',
    bureaus: [
      ['cms', 'Centers for Medicare & Medicaid Services', 'CMS'],
      ['fda', 'Food and Drug Administration', 'FDA'],
      ['cdc', 'Centers for Disease Control and Prevention', 'CDC'],
      ['nia', 'National Institutes of Health', 'NIH'],
    ] },
  { id: 'hud', en: 'Department of Housing and Urban Development',
    bureaus: [['fha', 'Federal Housing Administration', 'FHA']] },
  { id: 'dot', en: 'Department of Transportation',
    bureaus: [
      ['faa', 'Federal Aviation Administration', 'FAA'],
      ['fmcsa', 'Federal Motor Carrier Safety Administration', 'FMCSA'],
      ['fhtsa', 'National Highway Traffic Safety Administration', 'NHTSA'],
    ] },
  { id: 'energy', en: 'Department of Energy' },
  { id: 'education', en: 'Department of Education',
    bureaus: [['fed-student-aid', 'Federal Student Aid', 'FSA']] },
  { id: 'va', en: 'Department of Veterans Affairs',
    bureaus: [
      ['va-health', 'Veterans Health Administration', 'VHA'],
      ['va-benefits', 'Veterans Benefits Administration', 'VBA'],
    ] },
  { id: 'dhs', en: 'Department of Homeland Security',
    bureaus: [
      ['uscis', 'U.S. Citizenship and Immigration Services', 'USCIS'],
      ['cbog', 'U.S. Customs and Border Protection', 'CBP'],
      ['ice', 'U.S. Immigration and Customs Enforcement', 'ICE'],
      ['tsa', 'Transportation Security Administration', 'TSA'],
      ['usss', 'U.S. Secret Service', 'USSS'],
      ['fema', 'Federal Emergency Management Agency', 'FEMA'],
    ] },
]

// ---------------------------------------------------------------------------
// Independent agencies, commissions and oversight bodies.
// ---------------------------------------------------------------------------

const INDEPENDENT: USOffice[] = [
  // --- oversight ---
  { id: 'gao', en: 'Government Accountability Office', branch: 'oversight', kind: 'agency', alias: ['GAO'] },
  { id: 'opm', en: 'Office of Personnel Management', branch: 'oversight', kind: 'agency', alias: ['OPM'] },
  { id: 'oig', en: 'Inspector General (the office of)', branch: 'oversight', kind: 'agency', alias: ['OIG'] },
  { id: 'eeoc', en: 'Equal Employment Opportunity Commission', branch: 'oversight', kind: 'commission', alias: ['EEOC'] },
  { id: 'osc', en: 'Office of Special Counsel', branch: 'oversight', kind: 'agency', alias: ['OSC'] },
  { id: 'osha-complaint', en: 'Worker Complaint Desk (OSHA)', branch: 'oversight', kind: 'commission' },

  // --- financial regulators ---
  { id: 'fed', en: 'Federal Reserve', branch: 'financial', kind: 'agency', alias: ['Fed', 'Federal Reserve Board'] },
  { id: 'sec', en: 'Securities and Exchange Commission', branch: 'financial', kind: 'commission', alias: ['SEC'] },
  { id: 'fdic', en: 'Federal Deposit Insurance Corporation', branch: 'financial', kind: 'agency', alias: ['FDIC'] },
  { id: 'cfpb', en: 'Consumer Financial Protection Bureau', branch: 'financial', kind: 'agency', alias: ['CFPB'] },
  { id: 'fhfa', en: 'Federal Housing Finance Agency', branch: 'financial', kind: 'agency', alias: ['FHFA'] },
  { id: 'cfcc', en: 'Commodity Futures Trading Commission', branch: 'financial', kind: 'commission', alias: ['CFTC'] },
  { id: 'ncua', en: 'National Credit Union Administration', branch: 'financial', kind: 'agency', alias: ['NCUA'] },

  { id: 'va-summary', en: 'Veterans Benefit Appeals', branch: 'oversight', kind: 'agency' },
  { id: 'intel-ombuds', en: 'Federal Public Defender', branch: 'oversight', kind: 'agency' },
]

// ---------------------------------------------------------------------------
// Legislative, judicial, security, and the counters.
// ---------------------------------------------------------------------------

const OTHER: USOffice[] = [
  // --- legislative ---
  { id: 'house', en: 'U.S. House of Representatives', branch: 'legislative', kind: 'elected', alias: ['House', 'Congress'] },
  { id: 'senate', en: 'U.S. Senate', branch: 'legislative', kind: 'elected', alias: ['Senate', 'Congress'] },
  { id: 'member-congress', en: 'Member of Congress (representative)', branch: 'legislative', kind: 'elected', alias: ['congressman', 'congresswoman'] },
  { id: 'gac', en: 'Government Accountability Committee', branch: 'legislative', kind: 'commission' },

  // --- judicial ---
  { id: 'sc', en: 'Supreme Court', branch: 'judicial', kind: 'court' },
  { id: 'appellate', en: 'U.S. Court of Appeals', branch: 'judicial', kind: 'court', alias: ['circuit court'] },
  { id: 'district-court', en: 'U.S. District Court', branch: 'judicial', kind: 'court' },
  { id: 'federal-court', en: 'Federal Court', branch: 'judicial', kind: 'court' },
  { id: 'tax-court', en: 'U.S. Tax Court', branch: 'judicial', kind: 'court' },

  // --- security ---
  { id: 'uscp', en: 'U.S. Capitol Police', branch: 'security', kind: 'counter' },
  { id: 'dhs-oig', en: 'DHS Office of Inspector General', branch: 'oversight', kind: 'agency', alias: ['DHS OIG'] },

  // --- field: the counters a citizen actually stands at ---
  { id: 'dmv', en: 'Department of Motor Vehicles', branch: 'field', kind: 'counter',
    alias: ['DMV', 'license', 'registration', 'title', 'driving licence', 'driving license'] },
  { id: 'county_clerk', en: 'County Clerk', branch: 'field', kind: 'counter',
    alias: ['county clerk', 'marriage license', 'birth certificate', 'property records'] },
  { id: 'cityhall', en: 'City Hall', branch: 'field', kind: 'counter', alias: ['city hall', 'town hall', 'mayor'] },
  { id: 'social_office', en: 'Social Security field office', branch: 'field', kind: 'counter', alias: ['SSA office'] },
  { id: 'post_office', en: 'U.S. Post Office', branch: 'field', kind: 'counter', alias: ['USPS', 'postal'] },
  { id: 'uscis_office', en: 'USCIS field office', branch: 'field', kind: 'counter', alias: ['USCIS appointment'] },
  { id: 'state_agency', en: 'State agency (general)', branch: 'field', kind: 'counter' },
  { id: 'local_police', en: 'Local police department', branch: 'security', kind: 'counter', alias: ['police', 'sheriff'] },
  { id: 'state_court', en: 'State court', branch: 'judicial', kind: 'court' },
  { id: 'other', en: 'Other government office', branch: 'field', kind: 'counter' },
]

// ---------------------------------------------------------------------------
// Flatten the department tree into the same shape as everything else.
// ---------------------------------------------------------------------------

function flattenUs(): USOffice[] {
  const out: USOffice[] = [...INDEPENDENT, ...OTHER]
  for (const d of DEPARTMENTS) {
    out.push({ id: `dept.${d.id}`, en: d.en, branch: 'executive', kind: 'dept' })
    for (const [id, en, alias] of d.bureaus ?? [])
      out.push({ id: `bu.${id}`, en, branch: 'executive', kind: 'bureau', parent: `dept.${d.id}`, alias: alias ? [alias] : undefined })
  }
  // SSA sits here rather than under a department; give it a dept-like id so the
  // tree is a single list. It is the one independent agency that is effectively
  // a counter, which is why a first-time reporter searches for it as an office.
  out.push({ id: 'dept.ssa', en: 'Social Security Administration', branch: 'executive', kind: 'dept', alias: ['SSA'] })
  return out
}

export const US_OFFICES: readonly USOffice[] = flattenUs()

const US_BY_ID = new Map(US_OFFICES.map(o => [o.id, o]))

export const usOfficeById = (id: string): USOffice | undefined => US_BY_ID.get(id)
export const US_OFFICE_IDS = US_OFFICES.map(o => o.id)

export function usOfficesInBranch(b: USBranch): USOffice[] {
  return US_OFFICES.filter(o => o.branch === b)
}

/** Department → its bureaus, for the office browser. */
export const usChildrenOf = (id: string): USOffice[] => US_OFFICES.filter(o => o.parent === id)

/** Walk up to the department/root. */
export function usAncestry(id: string): USOffice[] {
  const chain: USOffice[] = []
  let cur = US_BY_ID.get(id)
  while (cur) {
    chain.push(cur)
    cur = cur.parent ? US_BY_ID.get(cur.parent) : undefined
  }
  return chain
}

/**
 * The offices a first-time US reporter is most likely to want, shown before
 * search. Cut from the analogous BD list to the counters with the highest
 * pamphlet-and-waitload: passport, DMV and SSA lead because they are where the
 * queue is, and federal agencies follow because a reported overcharge at IRS,
 * USCIS or a federal court is the complaint this ledger exists to hold.
 */
export const US_COMMON_OFFICES = [
  'dmv', 'bu.passport', 'dept.ssa', 'bu.irs', 'bu.uscis', 'social_office',
  'local_police', 'county_clerk', 'bu.cms', 'district-court', 'cityhall', 'post_office',
] as const

const normUs = (v: string): string =>
  v.toLowerCase()
    .replace(/[-/(),.'’]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

const haystab = (o: USOffice): string[] => [o.en, ...(o.alias ?? [])].map(normUs)

function rankUs(o: USOffice, q: string): number {
  let best = Infinity
  for (const h of haystab(o)) {
    if (h === q) best = Math.min(best, 0)
    else if (h.startsWith(q)) best = Math.min(best, 1)
    else if (h.includes(' ' + q)) best = Math.min(best, 2)
    else if (h.includes(q)) best = Math.min(best, 3)
  }
  if (best === Infinity) return Infinity
  const common = (US_COMMON_OFFICES as readonly string[]).includes(o.id)
  const tier = Math.max(0, best - (common ? 1 : 0))
  return tier * 10 + (common ? 0 : o.kind === 'counter' ? 1 : 2)
}

/** US offices matching `query`, best first. */
export function searchUsOffices(query: string, limit = 40): USOffice[] {
  const q = normUs(query)
  if (!q) return []
  return US_OFFICES
    .map(o => ({ o, r: rankUs(o, q) }))
    .filter(x => x.r !== Infinity)
    .sort((a, b) => a.r - b.r)
    .slice(0, limit)
    .map(x => x.o)
}