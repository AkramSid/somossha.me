// What can be reported against a US federal, state or local office, and what
// each kind of wrongdoing costs.
//
// Cut from `lib/registry/categories.ts` (Bangladesh) the same way the rest of
// the US surface was: same shape, same eight groups, same 43 categories and
// the same `LossClass` union (imported as a type, not duplicated — it is a
// generic concept, not a Bangladesh fact). Nearly every category translates
// directly: a bribe, an overcharge, a rigged tender, a captured regulator are
// not specific to one country's government. Two kinds of change were made
// translating the `hint` text: BD program names (TR, KABIKHA, VGF, a "GD" at
// a police station) were swapped for the closest US equivalent (SNAP, TANF,
// FEMA disaster relief, a police report), and "Union Parishad" style local
// bodies became "a city or county government".

import type { LossClass } from './categories'

export type UsCategoryGroup =
  | 'service' | 'power' | 'funds' | 'recruitment'
  | 'election' | 'financial' | 'environment' | 'information'

export const US_GROUPS: readonly { id: UsCategoryGroup; en: string; es: string }[] = [
  { id: 'service',     en: 'Service & bribery',            es: 'Servicio y soborno' },
  { id: 'power',       en: 'Abuse of power',                es: 'Abuso de poder' },
  { id: 'funds',       en: 'Public funds & projects',       es: 'Fondos públicos y proyectos' },
  { id: 'recruitment', en: 'Hiring & exams',                es: 'Contratación y exámenes' },
  { id: 'election',    en: 'Election integrity',            es: 'Integridad electoral' },
  { id: 'financial',   en: 'Financial & markets',            es: 'Finanzas y mercados' },
  { id: 'environment', en: 'Environment & commons',          es: 'Medio ambiente y bienes comunes' },
  { id: 'information', en: 'Information & transparency',     es: 'Información y transparencia' },
] as const

export type UsCategory = {
  id: string
  en: string
  es: string
  group: UsCategoryGroup
  hint: { en: string; es: string }
  losses: LossClass[]
  gravity: 1 | 2 | 3
}

export const US_CATEGORIES: readonly UsCategory[] = [
  // --- Service & bribery ---
  { id: 'bribe', en: 'Bribery', es: 'Soborno', group: 'service', gravity: 2,
    hint: { en: 'Money demanded in exchange for a service', es: 'Dinero exigido a cambio de un servicio' }, losses: ['citizen_money', 'citizen_time'] },
  { id: 'overcharge', en: 'Overcharging', es: 'Cobro excesivo', group: 'service', gravity: 1,
    hint: { en: 'More collected than the official fee', es: 'Se cobró más que la tarifa oficial' }, losses: ['citizen_money'] },
  { id: 'no_receipt', en: 'Money taken without a receipt', es: 'Dinero cobrado sin recibo', group: 'service', gravity: 1,
    hint: { en: 'Money was taken, no receipt was given', es: 'Se cobró dinero y no se dio recibo' }, losses: ['citizen_money'] },
  { id: 'refusal', en: 'Service refused', es: 'Servicio negado', group: 'service', gravity: 2,
    hint: { en: 'Service withheld although the paperwork was in order', es: 'Se negó el servicio aunque los documentos estaban en orden' }, losses: ['citizen_time'] },
  { id: 'delay', en: 'Deliberate delay', es: 'Demora deliberada', group: 'service', gravity: 1,
    hint: { en: 'Held up well beyond the time allowed', es: 'Retrasado mucho más allá del plazo permitido' }, losses: ['citizen_time'] },
  { id: 'absent', en: 'Absent from duty', es: 'Ausente en su puesto', group: 'service', gravity: 1,
    hint: { en: 'The responsible official was not there during working hours', es: 'El funcionario responsable no estaba durante el horario laboral' }, losses: ['citizen_time'] },
  { id: 'favour', en: 'Favouritism', es: 'Favoritismo', group: 'service', gravity: 1,
    hint: { en: 'Someone known to the staff served ahead of the line', es: 'Alguien conocido del personal fue atendido antes que los demás' }, losses: ['citizen_time'] },
  { id: 'harassment', en: 'Harassment', es: 'Acoso', group: 'service', gravity: 2,
    hint: { en: 'Repeated trips, insults, or being made to feel afraid', es: 'Viajes repetidos, insultos, o hacer sentir miedo a alguien' }, losses: ['citizen_time'] },
  { id: 'turned_away', en: 'Turned away during working hours', es: 'Rechazado durante el horario laboral', group: 'service', gravity: 2,
    hint: { en: 'Sent away for the day although the office was open', es: 'Enviado de vuelta por el día aunque la oficina estaba abierta' }, losses: ['citizen_time'] },
  { id: 'misinformation', en: 'Wrong or outdated information', es: 'Información incorrecta o desactualizada', group: 'service', gravity: 1,
    hint: { en: 'A wrong document list, an out-of-date fee, one answer at one counter and another at the next', es: 'Una lista de documentos incorrecta, una tarifa desactualizada, una respuesta distinta en cada ventanilla' }, losses: ['citizen_time'] },

  // --- Abuse of power ---
  { id: 'extortion', en: 'Extortion', es: 'Extorsión', group: 'power', gravity: 3,
    hint: { en: 'Regular payments taken by trading on a post or a badge', es: 'Pagos regulares exigidos usando un cargo o una placa' }, losses: ['citizen_money', 'people'] },
  { id: 'intimidation', en: 'Threats and intimidation', es: 'Amenazas e intimidación', group: 'power', gravity: 3,
    hint: { en: 'Threatened with consequences for complaining', es: 'Amenazado con consecuencias por presentar una queja' }, losses: ['people', 'citizen_time'] },
  { id: 'false_case', en: 'False charges', es: 'Cargos falsos', group: 'power', gravity: 3,
    hint: { en: 'A charge or a police report built to harass', es: 'Un cargo o un reporte policial fabricado para acosar' }, losses: ['citizen_money', 'citizen_time'] },
  { id: 'custody_abuse', en: 'Custodial abuse', es: 'Abuso bajo custodia', group: 'power', gravity: 3,
    hint: { en: 'Physical or mental abuse while in custody', es: 'Abuso físico o mental mientras está bajo custodia' }, losses: ['people'] },
  { id: 'land_grab', en: 'Land or property seizure', es: 'Apropiación de tierra o propiedad', group: 'power', gravity: 3,
    hint: { en: 'Land or property taken by use of position', es: 'Tierra o propiedad tomada mediante el uso de un cargo' }, losses: ['citizen_money', 'people'] },
  { id: 'eviction', en: 'Unlawful eviction', es: 'Desalojo ilegal', group: 'power', gravity: 3,
    hint: { en: 'Evicted with no notice and no relocation assistance', es: 'Desalojado sin aviso y sin ayuda de reubicación' }, losses: ['people', 'citizen_money'] },

  // --- Public funds & projects ---
  { id: 'bid_rigging', en: 'Bid rigging', es: 'Manipulación de licitaciones', group: 'funds', gravity: 3,
    hint: { en: 'A syndicate, a carve-up, or a contractor chosen in advance', es: 'Un sindicato, un reparto, o un contratista elegido de antemano' }, losses: ['public_money'] },
  { id: 'substandard_work', en: 'Substandard work', es: 'Trabajo deficiente', group: 'funds', gravity: 3,
    hint: { en: 'A road, bridge or building that fails within a short time', es: 'Una carretera, puente o edificio que falla en poco tiempo' }, losses: ['public_money', 'people'] },
  { id: 'ghost_project', en: 'Ghost project', es: 'Proyecto fantasma', group: 'funds', gravity: 3,
    hint: { en: 'Complete on paper, never built', es: 'Completo en papel, nunca construido' }, losses: ['public_money', 'people'] },
  { id: 'fund_embezzle', en: 'Embezzlement of funds', es: 'Malversación de fondos', group: 'funds', gravity: 3,
    hint: { en: 'An allocation diverted or held back', es: 'Fondos asignados desviados o retenidos' }, losses: ['public_money'] },
  { id: 'relief_theft', en: 'Benefit and relief theft', es: 'Robo de beneficios y ayuda', group: 'funds', gravity: 3,
    hint: { en: 'SNAP, TANF, unemployment, disaster relief', es: 'SNAP, TANF, desempleo, ayuda por desastre' }, losses: ['public_money', 'people'] },
  { id: 'overpricing', en: 'Procurement overpricing', es: 'Sobreprecio en compras públicas', group: 'funds', gravity: 2,
    hint: { en: 'Public purchases at many times the market rate', es: 'Compras públicas a varias veces el precio de mercado' }, losses: ['public_money'] },
  { id: 'ghost_worker', en: 'Ghost employees', es: 'Empleados fantasma', group: 'funds', gravity: 2,
    hint: { en: 'Staff who exist on paper only, drawing pay', es: 'Personal que existe solo en papel y cobra sueldo' }, losses: ['public_money'] },

  // --- Hiring & exams ---
  { id: 'job_sale', en: 'Selling government jobs', es: 'Venta de empleos públicos', group: 'recruitment', gravity: 3,
    hint: { en: 'Money in exchange for a government post', es: 'Dinero a cambio de un puesto en el gobierno' }, losses: ['citizen_money', 'people'] },
  { id: 'question_leak', en: 'Exam questions leaked', es: 'Filtración de preguntas de examen', group: 'recruitment', gravity: 3,
    hint: { en: 'Exam questions leaked or sold beforehand', es: 'Preguntas de examen filtradas o vendidas de antemano' }, losses: ['people'] },
  { id: 'exam_fraud', en: 'Exam fraud', es: 'Fraude en exámenes', group: 'recruitment', gravity: 2,
    hint: { en: 'Results altered, a proxy test-taker, scores tampered with', es: 'Resultados alterados, un examen suplantado, puntajes manipulados' }, losses: ['people'] },

  // --- Election integrity ---
  { id: 'vote_rig', en: 'Vote tampering', es: 'Manipulación de votos', group: 'election', gravity: 3,
    hint: { en: 'Fake votes, altered results, ballot tampering', es: 'Votos falsos, resultados alterados, manipulación de boletas' }, losses: ['people'] },
  { id: 'booth_capture', en: 'Polling place interference', es: 'Interferencia en el centro de votación', group: 'election', gravity: 3,
    hint: { en: 'A polling place taken over or votes forced', es: 'Un centro de votación tomado por la fuerza o votos forzados' }, losses: ['people'] },
  { id: 'voter_block', en: 'Voter suppression', es: 'Supresión de votantes', group: 'election', gravity: 3,
    hint: { en: 'Eligible voters or observers stopped from reaching the polls', es: 'Votantes elegibles u observadores impedidos de llegar a votar' }, losses: ['people'] },
  { id: 'candidate_block', en: 'Ballot access blocked', es: 'Acceso a la boleta bloqueado', group: 'election', gravity: 2,
    hint: { en: 'Blocked from filing to run or from campaigning', es: 'Impedido de presentar candidatura o de hacer campaña' }, losses: ['people'] },
  { id: 'ec_inaction', en: 'Election board inaction', es: 'Inacción de la junta electoral', group: 'election', gravity: 3,
    hint: { en: 'An election board took no action despite a complaint', es: 'Una junta electoral no actuó a pesar de una queja' }, losses: ['people'] },

  // --- Financial & markets ---
  { id: 'market_manipulation', en: 'Stock market manipulation', es: 'Manipulación del mercado de valores', group: 'financial', gravity: 3,
    hint: { en: 'Price manipulation, insider trading, wash trading', es: 'Manipulación de precios, uso de información privilegiada, operaciones ficticias' }, losses: ['public_money', 'people'] },
  { id: 'loan_default', en: 'Wilful loan default', es: 'Impago intencional de préstamo', group: 'financial', gravity: 3,
    hint: { en: 'Loans taken in collusion and never repaid', es: 'Préstamos tomados en colusión y nunca pagados' }, losses: ['public_money'] },
  { id: 'company_fraud', en: 'Corporate fraud', es: 'Fraude corporativo', group: 'financial', gravity: 3,
    hint: { en: 'False accounts, shell companies, investors defrauded', es: 'Cuentas falsas, empresas fantasma, inversionistas defraudados' }, losses: ['public_money', 'people'] },
  { id: 'laundering', en: 'Money laundering', es: 'Lavado de dinero', group: 'financial', gravity: 3,
    hint: { en: 'Over-invoicing, shell transfers, assets moved abroad', es: 'Facturación inflada, transferencias ficticias, activos movidos al extranjero' }, losses: ['public_money'] },
  { id: 'revenue_loss', en: 'Tax evasion and revenue loss', es: 'Evasión fiscal y pérdida de ingresos', group: 'financial', gravity: 2,
    hint: { en: 'Duty, sales tax, or income tax evaded in collusion', es: 'Aranceles, impuesto sobre ventas, o impuesto sobre la renta evadidos en colusión' }, losses: ['public_money'] },
  { id: 'regulator_inaction', en: 'Regulator inaction', es: 'Inacción del regulador', group: 'financial', gravity: 3,
    hint: { en: 'A regulator took no action despite the evidence', es: 'Un regulador no actuó a pesar de la evidencia' }, losses: ['public_money', 'people'] },

  // --- Environment & commons ---
  { id: 'river_grab', en: 'Waterway or wetland seizure', es: 'Apropiación de vías fluviales o humedales', group: 'environment', gravity: 3,
    hint: { en: 'A public waterway filled in or occupied', es: 'Una vía fluvial pública rellenada u ocupada' }, losses: ['public_money', 'people'] },
  { id: 'illegal_sand', en: 'Illegal mining or extraction', es: 'Minería o extracción ilegal', group: 'environment', gravity: 2,
    hint: { en: 'Extraction outside the permit or in a protected area', es: 'Extracción fuera del permiso o en un área protegida' }, losses: ['public_money', 'people'] },
  { id: 'forest_loss', en: 'Forest or habitat destruction', es: 'Destrucción de bosques o hábitats', group: 'environment', gravity: 3,
    hint: { en: 'Protected land cleared or a habitat destroyed', es: 'Tierra protegida despejada o un hábitat destruido' }, losses: ['public_money', 'people'] },
  { id: 'pollution', en: 'Pollution and permitting', es: 'Contaminación y permisos', group: 'environment', gravity: 2,
    hint: { en: 'Polluting with no permit, or a permit sold', es: 'Contaminar sin permiso, o un permiso vendido' }, losses: ['people'] },

  // --- Information & transparency ---
  { id: 'rti_denial', en: 'Public records request denied', es: 'Solicitud de registros públicos negada', group: 'information', gravity: 2,
    hint: { en: 'No answer to a FOIA or public records request', es: 'Sin respuesta a una solicitud FOIA o de registros públicos' }, losses: ['citizen_time'] },
  { id: 'no_disclosure', en: 'Mandatory disclosure withheld', es: 'Divulgación obligatoria retenida', group: 'information', gravity: 2,
    hint: { en: 'A fee schedule, meeting minutes or contract award not published', es: 'Un listado de tarifas, actas de reunión o un contrato adjudicado sin publicar' }, losses: ['citizen_time'] },
] as const

const BY_ID: Map<string, UsCategory> = new Map(US_CATEGORIES.map(c => [c.id, c]))
export const usCategoryById = (id: string): UsCategory | undefined => BY_ID.get(id)
export const US_CATEGORY_IDS = US_CATEGORIES.map(c => c.id) as [string, ...string[]]
export const usCategoriesIn = (g: UsCategoryGroup): UsCategory[] => US_CATEGORIES.filter(c => c.group === g)

/** The union of loss classes across the selected categories, drives the form. */
export function usLossesFor(ids: readonly string[]): Set<LossClass> {
  const out = new Set<LossClass>()
  for (const id of ids) for (const l of BY_ID.get(id)?.losses ?? []) out.add(l)
  return out
}

/** Highest baseline gravity among the selected categories. */
export function usGravityOf(ids: readonly string[]): number {
  return Math.max(1, ...ids.map(id => BY_ID.get(id)?.gravity ?? 1))
}
