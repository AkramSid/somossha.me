/**
 * Bilingual copy for the US surface: English and Spanish.
 *
 * A deliberate SIBLING of `lib/i18n.ts`, not an extension of it. `lib/i18n.ts`'s
 * `LANGS`/`Lang` union is threaded through the entire Bangladesh site —
 * `generateStaticParams`, `proxy.ts`, every BD component's `strings(lang)` call
 * — and widening it to include `es` would make BD try to prerender a Spanish
 * page that does not exist and has no route for it. Two catalogs, two routers,
 * same shape, so a reader never crosses between them and neither language can
 * corrupt the other's build.
 *
 * English is the source language here, the reverse of `lib/i18n.ts` where
 * Bengali is: this surface serves US readers first. Spanish is written as its
 * own copy, not translated word for word, for the same reason BD's English page
 * is its own copy of the Bengali: a literal rendering reads as stilted.
 */

export const LANGS_US = ['en', 'es'] as const
export type UsLang = (typeof LANGS_US)[number]

export const isUsLang = (v: string): v is UsLang => (LANGS_US as readonly string[]).includes(v)

/** English lives at `/us`; Spanish is prefixed, `/us/es`. Mirrors how Bengali
 *  sits at BD's root and English is prefixed there. `p` is a path relative to
 *  the /us root: `/`, `/fee`, `/fee/us-passport`, `/offices`, `/report`. */
export const path = (lang: UsLang, p: string): string => {
  const clean = p.startsWith('/') ? p : `/${p}`
  const rest = clean === '/' ? '' : clean
  return lang === 'es' ? `/us/es${rest}` : `/us${rest}`
}

/** The same page in the other language, given a pathname already under /us. */
export function swapPath(lang: UsLang, pathname: string): string {
  const bare = pathname.replace(/^\/us\/es(?=\/|$)/, '/us').replace(/^\/us/, '') || '/'
  return lang === 'en' ? path('es', bare) : path('en', bare)
}

const en = {
  brand: {
    name: 'somossha.me',
    tagline: 'A public, verifiable account of what US federal and state offices actually charge citizens, and how long they actually take.',
    titleLine: 'Public agency accountability',
  },
  nav: {
    home: 'Home',
    fees: 'Fees',
    offices: 'Offices',
    report: 'Report',
    otherLang: 'Español',
  },
  home: {
    heroTitle: 'somossha.me',
    heroLead: 'The ledger for how much it really costs to deal with a federal or state office. The official numbers are published here, with their sources. The real numbers, what people actually paid and waited, are the missing half — that is what this site exists to collect.',
    preLaunchLead: 'Just getting started.',
    preLaunch: 'No reports have been filed yet, so every figure reads zero. Reports publish immediately and readers verify them: corroborate, dispute, and flag.',
    ledgerCitizen: 'Citizen loss',
    ledgerCitizenNote: "Taken directly from a citizen's pocket and time. Backed by a receipt or first-hand experience.",
    ledgerPublic: 'Public funds',
    ledgerPublicNote: 'Estimated from documents or published sources. Never added to the citizen figure.',
    ledgerPeople: 'People affected',
    ledgerPeopleNote: 'Where harm has no price (safety, the environment, due process) people are the unit.',
    unavailable: 'These figures are unavailable right now.',
    ctaReport: 'File what happened to you',
    ctaFees: 'Browse official fees',
    feeTitle: 'Official fees & timelines',
    feeLead: 'What a service is supposed to cost and how long it is supposed to take, taken from the office’s own published figures. Every number carries its source and the source’s own date.',
    officesTitle: 'Offices',
    officesLead: 'Federal, state and local agencies a report can name, by branch.',
    reportTitle: 'Report',
    reportLead: 'A fee, a delay, or a refusal. The report form is the next milestone.',
    liveTitle: 'The complaints',
    liveNote: 'What citizens file, the moment they file it, will appear here. The report form is not live yet, so there is nothing to show.',
    liveEmpty: 'The first report has not arrived yet.',
  },
  fee: {
    indexTitle: 'Official fees & timelines',
    indexLead: 'What a US government service is supposed to cost and how long it is supposed to take, taken from the office’s own published figures. Every number carries its source and the source’s own date.',
    whyTitle: 'Why publish the official number',
    whyBody: 'A citizen who does not know the real fee cannot tell overcharge from the printed price. Publishing the official figure first, with its source, is what makes the gap a citizen reports meaningful rather than a guess.',
    officialTimeline: 'Official timeline',
    officialFees: 'Official fees',
    whatYouPayFor: 'What you pay for',
    feeCol: 'Fee',
    caveat: 'Caveat',
    source: 'Source',
    openSource: 'Open the government source',
    didItMatchTitle: 'Did the real number match?',
    didItMatchBody: 'This page publishes the official figure. If you were charged more, or kept waiting long past the published timeline, that gap is exactly what this ledger records. The report form is the next milestone; it replaces this note when it ships.',
    reportTheNumber: 'Report the real number',
    otherFees: 'Other official fees',
    back: 'Official fees & timelines',
  },
  offices: {
    title: 'US offices',
    lead: 'The agencies a report can be filed against, by branch. A report names the office; the office carries its own branch, so any chart can roll up without the reporter having to know the department chart.',
    footerNote: 'Branch totals and a transparency index over US offices land with the US report form, which is the next milestone.',
  },
  report: {
    title: 'Report',
    lead: 'The report form is the next milestone in this build. When it ships, it will accept a federal or state office, one figure, and the gap between what a government service was supposed to cost and what you paid, in dollars.',
    untilThen: 'Until then, the official-fee pages are the useful part of this site.',
    cta: 'Browse the fee charter',
  },
  cat: {
    kicker: 'Kind of complaint',
    hintLead: 'What falls under this',
    statReports: 'Reviewed reports',
    statCitizen: 'Citizen loss',
    statPublic: 'Public funds',
    listTitle: 'Complaints of this kind',
    empty: 'No reviewed complaint of this kind has been filed yet.',
    emptyCta: 'Yours could be the first.',
    siblings: 'Other kinds in the same branch',
    allKinds: 'See every kind',
    file: 'Report this kind of problem',
    lossMoney: 'Citizen money',
    lossTime: 'Citizen time',
    lossPublic: 'Public money',
    lossPeople: 'People affected',
  },
  footer: {
    about: 'somossha.me is a public ledger of what a government service is supposed to cost, and what it actually cost you.',
    disclaimer: 'Every fee published here is cited to the office’s own page, with the date it was checked.',
    browse: 'Browse',
    coverageCount: (c: string, b: string) => `${c} categories of wrongdoing, across offices in ${b} branches of government.`,
    madeIn: 'Made in New York City',
    withCare: 'with care.',
  },
  theme: { label: 'Theme', light: 'Light', dark: 'Dark', system: 'System' },
}

const es: typeof en = {
  brand: {
    name: 'somossha.me',
    tagline: 'Un registro público y verificable de lo que las oficinas federales y estatales de EE. UU. realmente cobran a los ciudadanos, y cuánto realmente tardan.',
    titleLine: 'Rendición de cuentas de oficinas públicas',
  },
  nav: {
    home: 'Inicio',
    fees: 'Tarifas',
    offices: 'Oficinas',
    report: 'Reportar',
    otherLang: 'English',
  },
  home: {
    heroTitle: 'somossha.me',
    heroLead: 'El registro de cuánto cuesta realmente tratar con una oficina federal o estatal. Las cifras oficiales se publican aquí, con sus fuentes. Las cifras reales, lo que la gente realmente pagó y esperó, son la mitad que falta: para eso existe este sitio.',
    preLaunchLead: 'Apenas comenzando.',
    preLaunch: 'Todavía no se ha presentado ningún reporte, así que cada cifra muestra cero. Los reportes se publican de inmediato y los lectores los verifican: corroboran, refutan y marcan.',
    ledgerCitizen: 'Pérdida del ciudadano',
    ledgerCitizenNote: 'Tomado directamente del bolsillo y el tiempo de un ciudadano. Respaldado por un recibo o una experiencia de primera mano.',
    ledgerPublic: 'Fondos públicos',
    ledgerPublicNote: 'Estimado a partir de documentos o fuentes publicadas. Nunca se suma a la cifra del ciudadano.',
    ledgerPeople: 'Personas afectadas',
    ledgerPeopleNote: 'Donde el daño no tiene precio (seguridad, el medio ambiente, el debido proceso), las personas son la unidad.',
    unavailable: 'Estas cifras no están disponibles en este momento.',
    ctaReport: 'Reporta lo que te pasó',
    ctaFees: 'Ver las tarifas oficiales',
    feeTitle: 'Tarifas y plazos oficiales',
    feeLead: 'Lo que un servicio debería costar y cuánto debería tardar, según las cifras publicadas por la propia oficina. Cada cifra lleva su fuente y la fecha de esa fuente.',
    officesTitle: 'Oficinas',
    officesLead: 'Agencias federales, estatales y locales contra las que se puede presentar un reporte, por rama.',
    reportTitle: 'Reportar',
    reportLead: 'Una tarifa, una demora o una negativa. El formulario de reportes es el siguiente paso.',
    liveTitle: 'Los reportes',
    liveNote: 'Lo que los ciudadanos reporten, en el momento en que lo hagan, aparecerá aquí. El formulario de reportes todavía no está activo, así que no hay nada que mostrar.',
    liveEmpty: 'Todavía no ha llegado el primer reporte.',
  },
  fee: {
    indexTitle: 'Tarifas y plazos oficiales',
    indexLead: 'Lo que un servicio del gobierno de EE. UU. debería costar y cuánto debería tardar, según las cifras publicadas por la propia oficina. Cada cifra lleva su fuente y la fecha de esa fuente.',
    whyTitle: 'Por qué publicamos la cifra oficial',
    whyBody: 'Un ciudadano que no conoce la tarifa real no puede distinguir un cobro excesivo del precio impreso. Publicar primero la cifra oficial, con su fuente, es lo que hace que la diferencia que un ciudadano reporta tenga sentido, en vez de ser una suposición.',
    officialTimeline: 'Plazo oficial',
    officialFees: 'Tarifas oficiales',
    whatYouPayFor: 'Qué estás pagando',
    feeCol: 'Tarifa',
    caveat: 'Advertencia',
    source: 'Fuente',
    openSource: 'Abrir la fuente del gobierno',
    didItMatchTitle: '¿Coincidió la cifra real?',
    didItMatchBody: 'Esta página publica la cifra oficial. Si te cobraron más, o te hicieron esperar mucho más del plazo publicado, esa diferencia es exactamente lo que este registro documenta. El formulario de reportes es el siguiente paso; reemplazará esta nota cuando esté listo.',
    reportTheNumber: 'Reporta la cifra real',
    otherFees: 'Otras tarifas oficiales',
    back: 'Tarifas y plazos oficiales',
  },
  offices: {
    title: 'Oficinas de EE. UU.',
    lead: 'Las agencias contra las que se puede presentar un reporte, por rama. Un reporte nombra la oficina; la oficina lleva su propia rama, así que cualquier gráfico puede resumirse sin que quien reporta tenga que conocer el organigrama.',
    footerNote: 'Los totales por rama y un índice de transparencia sobre las oficinas de EE. UU. llegarán con el formulario de reportes, que es el siguiente paso.',
  },
  report: {
    title: 'Reportar',
    lead: 'El formulario de reportes es el siguiente paso en esta construcción. Cuando esté listo, aceptará una oficina federal o estatal, una cifra, y la diferencia entre lo que un servicio del gobierno debía costar y lo que pagaste, en dólares.',
    untilThen: 'Mientras tanto, las páginas de tarifas oficiales son la parte útil de este sitio.',
    cta: 'Ver las tarifas oficiales',
  },
  cat: {
    kicker: 'Tipo de reporte',
    hintLead: 'Qué entra en esta categoría',
    statReports: 'Reportes revisados',
    statCitizen: 'Pérdida del ciudadano',
    statPublic: 'Fondos públicos',
    listTitle: 'Reportes de este tipo',
    empty: 'Todavía no se ha presentado ningún reporte revisado de este tipo.',
    emptyCta: 'El tuyo podría ser el primero.',
    siblings: 'Otros tipos en la misma rama',
    allKinds: 'Ver todos los tipos',
    file: 'Reporta este tipo de problema',
    lossMoney: 'Dinero del ciudadano',
    lossTime: 'Tiempo del ciudadano',
    lossPublic: 'Dinero público',
    lossPeople: 'Personas afectadas',
  },
  footer: {
    about: 'somossha.me es un registro público de lo que un servicio del gobierno debería costar, y de lo que realmente te costó.',
    disclaimer: 'Cada tarifa publicada aquí está citada a la página de la propia oficina, con la fecha en que se verificó.',
    browse: 'Explorar',
    coverageCount: (c: string, b: string) => `${c} categorías de irregularidades, en oficinas de ${b} ramas del gobierno.`,
    madeIn: 'Hecho en la ciudad de Nueva York',
    withCare: 'con cuidado.',
  },
  theme: { label: 'Tema', light: 'Claro', dark: 'Oscuro', system: 'Sistema' },
}

const DICT = { en, es } as const

export type UsStrings = typeof en
export const strings = (lang: UsLang): UsStrings => DICT[lang]
