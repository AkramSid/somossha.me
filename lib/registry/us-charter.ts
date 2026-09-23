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
  es: string
  /** The amount, already formatted. Free is a value. Same figure both
   *  languages: a dollar amount does not translate. */
  feeEn: string
  feeEs: string
}

export type USService = {
  id: string
  en: string
  es: string
  /** Which registry office this service belongs to, for the report link. */
  officeId: string
  /** One line under the heading. Plain, no selling. */
  leadEn: string
  leadEs: string
  rows: readonly USFeeRow[]
  /** The headline day count, as the charter words it. */
  daysEn: string
  daysEs: string
  /** Anything about the day count a reader would otherwise get wrong. */
  daysNoteEn?: string
  daysNoteEs?: string
  source: {
    url: string
    en: string
    es: string
    dateEn: string
    dateEs: string
  }
  caveatEn?: string
  caveatEs?: string
}

export const US_SERVICES: readonly USService[] = [
  {
    id: 'us-passport',
    en: 'U.S. passport',
    es: 'Pasaporte estadounidense',
    officeId: 'bu.passport',
    leadEn: 'Two separate fees: one to the State Department, one to the facility that accepts your application.',
    leadEs: 'Dos tarifas separadas: una para el Departamento de Estado, otra para la instalación que acepta tu solicitud.',
    rows: [
      { en: 'Adult (16+) passport book, first-time (DS-11)', es: 'Libreta de pasaporte para adulto (16+), primera vez (DS-11)', feeEn: '$130', feeEs: '$130' },
      { en: 'Adult passport card, first-time (DS-11)', es: 'Tarjeta de pasaporte para adulto, primera vez (DS-11)', feeEn: '$30', feeEs: '$30' },
      { en: 'Adult book and card, first-time (DS-11)', es: 'Libreta y tarjeta de adulto, primera vez (DS-11)', feeEn: '$160', feeEs: '$160' },
      { en: 'Facility acceptance fee (paid where you apply)', es: 'Tarifa de aceptación de la instalación (se paga donde solicitas)', feeEn: '$35', feeEs: '$35' },
      { en: 'Adult renewal by mail or online (DS-82), book', es: 'Renovación de adulto por correo o en línea (DS-82), libreta', feeEn: '$130', feeEs: '$130' },
      { en: 'Adult renewal, card', es: 'Renovación de adulto, tarjeta', feeEn: '$30', feeEs: '$30' },
      { en: 'Expedited service (added to the application fee)', es: 'Servicio acelerado (se suma a la tarifa de solicitud)', feeEn: '$60', feeEs: '$60' },
    ],
    daysEn: 'Routine 6–8 weeks; expedited 2–3 weeks, plus delivery',
    daysEs: 'Trámite normal de 6 a 8 semanas; acelerado de 2 a 3 semanas, más el envío',
    daysNoteEn: 'The clock does not include mailing time to the agency. The State Department prints these as current estimates on its own page.',
    daysNoteEs: 'El plazo no incluye el tiempo de envío por correo a la agencia. El Departamento de Estado publica estos como estimados vigentes en su propia página.',
    source: {
      url: 'https://travel.state.gov/content/travel/en/passports/how-apply/fees.html',
      en: 'U.S. Department of State, "Passport Fees", with the Passport Fee Chart for acceptance facilities',
      es: 'Departamento de Estado de EE. UU., "Passport Fees", con la tabla de tarifas para instalaciones de aceptación',
      dateEn: 'Fee chart stamped February 2026; the fees page last updated 19 March 2026 (read 22 September 2026)',
      dateEs: 'Tabla de tarifas fechada en febrero de 2026; página de tarifas actualizada por última vez el 19 de marzo de 2026 (consultada el 22 de septiembre de 2026)',
    },
    caveatEn: 'A private expediting service will charge more than the $60 expedite fee; the $35 acceptance fee goes to the facility, not the State Department.',
    caveatEs: 'Un servicio privado de trámite acelerado cobrará más que la tarifa de $60; la tarifa de aceptación de $35 va a la instalación, no al Departamento de Estado.',
  },
  {
    id: 'us-naturalization',
    en: 'U.S. citizenship (naturalization)',
    es: 'Ciudadanía estadounidense (naturalización)',
    officeId: 'bu.uscis',
    leadEn: 'The USCIS filing fee depends on how you file: paper costs more than online.',
    leadEs: 'La tarifa de USCIS depende de cómo presentes la solicitud: en papel cuesta más que en línea.',
    rows: [
      { en: 'Form N-400, naturalization, filing online', es: 'Formulario N-400, naturalización, presentado en línea', feeEn: '$710', feeEs: '$710' },
      { en: 'Form N-400, naturalization, paper filing', es: 'Formulario N-400, naturalización, presentado en papel', feeEn: '$760', feeEs: '$760' },
      { en: 'Reduced fee, income at or below 400% of Federal Poverty Guidelines', es: 'Tarifa reducida, ingresos iguales o menores al 400% de las Pautas Federales de Pobreza', feeEn: '$380', feeEs: '$380' },
      { en: 'Form N-600, certificate of citizenship', es: 'Formulario N-600, certificado de ciudadanía', feeEn: '$1,385', feeEs: '$1,385' },
      { en: 'Form N-336, hearing on a naturalization denial', es: 'Formulario N-336, audiencia por negación de naturalización', feeEn: '$830', feeEs: '$830' },
    ],
    daysEn: 'No published agency-wide day count; processing time varies by field office',
    daysEs: 'No hay un plazo publicado a nivel nacional; el tiempo de trámite varía según la oficina local',
    daysNoteEn: 'USCIS publishes processing times per field office, not a single national figure, so this page does not invent one.',
    daysNoteEs: 'USCIS publica los tiempos de trámite por oficina local, no una sola cifra nacional, así que esta página no inventa una.',
    source: {
      url: 'https://www.uscis.gov/g-1055',
      en: 'U.S. Citizenship and Immigration Services, "G-1055, Fee Schedule", and 8 CFR Part 106',
      es: 'Servicio de Ciudadanía e Inmigración de EE. UU., "G-1055, Fee Schedule", y 8 CFR Parte 106',
      dateEn: 'Fee schedule updated 9 September 2026 (read 22 September 2026)',
      dateEs: 'Tabla de tarifas actualizada el 9 de septiembre de 2026 (consultada el 22 de septiembre de 2026)',
    },
    caveatEn: 'Immigration lawyers and notarios charge their own fees on top of the filing fee. A free naturalization exists only for military service under sections 328/329 of the INA.',
    caveatEs: 'Los abogados de inmigración y notarios cobran sus propias tarifas además de la tarifa de solicitud. La naturalización gratuita solo existe por servicio militar bajo las secciones 328/329 de la INA.',
  },
  {
    id: 'us-green-card',
    en: 'Green card (permanent residence)',
    es: 'Tarjeta de residencia permanente (green card)',
    officeId: 'bu.uscis',
    leadEn: 'The I-485 adjustment fee, which is separate from any medical exam and from a lawyer.',
    leadEs: 'La tarifa de ajuste I-485, que es aparte de cualquier examen médico y de un abogado.',
    rows: [
      { en: 'Form I-485, adjustment of status, 14 and older, online', es: 'Formulario I-485, ajuste de estatus, 14 años o más, en línea', feeEn: '$1,390', feeEs: '$1,390' },
      { en: 'Form I-485, adjustment of status, 14 and older, paper', es: 'Formulario I-485, ajuste de estatus, 14 años o más, en papel', feeEn: '$1,440', feeEs: '$1,440' },
      { en: 'Form I-485, under 14, filed with a parent (concurrent)', es: 'Formulario I-485, menor de 14 años, presentado con un padre (concurrente)', feeEn: '$950', feeEs: '$950' },
      { en: 'Form I-130, immigrant petition for a relative', es: 'Formulario I-130, petición de inmigrante para un familiar', feeEn: '$675', feeEs: '$675' },
    ],
    daysEn: 'No published agency-wide day count; processing time varies by field office',
    daysEs: 'No hay un plazo publicado a nivel nacional; el tiempo de trámite varía según la oficina local',
    daysNoteEn: 'A medical exam by a designated civil surgeon is billed separately and is not part of the USCIS fee.',
    daysNoteEs: 'Un examen médico realizado por un cirujano civil designado se cobra por separado y no forma parte de la tarifa de USCIS.',
    source: {
      url: 'https://www.uscis.gov/g-1055',
      en: 'U.S. Citizenship and Immigration Services, "G-1055, Fee Schedule", and 8 CFR Part 106',
      es: 'Servicio de Ciudadanía e Inmigración de EE. UU., "G-1055, Fee Schedule", y 8 CFR Parte 106',
      dateEn: 'Fee schedule updated 9 September 2026 (read 22 September 2026)',
      dateEs: 'Tabla de tarifas actualizada el 9 de septiembre de 2026 (consultada el 22 de septiembre de 2026)',
    },
    caveatEn: 'The I-485 fee is a filing fee. Premium processing and biometrics, where they apply, are separate line items.',
    caveatEs: 'La tarifa del I-485 es solo la tarifa de presentación. El trámite premium y la toma de biometría, cuando aplican, son cargos aparte.',
  },
  {
    id: 'us-ssn-card',
    en: 'Social Security number card',
    es: 'Tarjeta de número de Seguro Social',
    officeId: 'dept.ssa',
    leadEn: 'Free to get, free to replace, and most people never need the card at all — knowing the number is enough.',
    leadEs: 'Gratis de obtener, gratis de reemplazar, y la mayoría de las personas nunca necesita la tarjeta en sí: basta con conocer el número.',
    rows: [
      { en: 'Original Social Security card (SS-5)', es: 'Tarjeta original de Seguro Social (SS-5)', feeEn: 'Free', feeEs: 'Gratis' },
      { en: 'Replacement card', es: 'Tarjeta de reemplazo', feeEn: 'Free', feeEs: 'Gratis' },
    ],
    daysEn: '5–10 business days to receive the card by mail after the request completes',
    daysEs: 'De 5 a 10 días hábiles para recibir la tarjeta por correo tras completar la solicitud',
    daysNoteEn: 'Advice of any private company charging a "card service fee" is to decline: the SSA charges nothing, and the company adds no advantage.',
    daysNoteEs: 'Si una empresa privada cobra una "tarifa de servicio de tarjeta", la recomendación es rechazarla: la SSA no cobra nada, y la empresa no aporta ninguna ventaja.',
    source: {
      url: 'https://www.ssa.gov/faqs/en/questions/KA-02029.html',
      en: 'Social Security Administration, "What does it cost to get a Social Security card?" and the replacement-card page',
      es: 'Administración del Seguro Social, "What does it cost to get a Social Security card?" y la página de tarjeta de reemplazo',
      dateEn: 'FAQ updated 7 October 2022; replacement page in print at the time of reading (read 22 September 2026)',
      dateEs: 'Preguntas frecuentes actualizadas el 7 de octubre de 2022; página de reemplazo vigente al momento de la consulta (22 de septiembre de 2026)',
    },
    caveatEn: 'A private company may charge a few hundred dollars to do nothing more than the free government form. The SSA page warns about exactly this.',
    caveatEs: 'Una empresa privada puede cobrar varios cientos de dólares por no hacer más que el trámite gratuito del gobierno. La propia página de la SSA advierte exactamente sobre esto.',
  },
]

export const usServiceById = (id: string): USService | undefined =>
  US_SERVICES.find(s => s.id === id)

export const US_SERVICE_IDS = US_SERVICES.map(s => s.id)