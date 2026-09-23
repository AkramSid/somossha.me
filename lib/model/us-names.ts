/**
 * Does this English/Spanish text look like it names a person?
 *
 * Sibling of `lib/model/names.ts`, not a port of it. The BD heuristic's
 * strongest signal, `lexicon-pair` (two common Bangladeshi given/surnames
 * adjacent), depends on an exhaustive-enough list of common names to be worth
 * building — defensible for Bangladesh's comparatively small, well-documented
 * naming pool, indefensible for the United States, where "common surnames"
 * spans every origin on earth and any list short enough to hand-maintain
 * would be wrong in a way that quietly protects some names and not others.
 * That rule is dropped here rather than built badly.
 *
 * What carries over, because it does not depend on a name lexicon at all:
 *
 *  - HONORIFIC: a title immediately before a token ("Mr. Alvarez", "Officer
 *    Chen", "Sr. García") is a person regardless of what the name is, because
 *    the title is doing the identifying, not the name.
 *  - HONORIFIC_SUFFIX: a title after ("Alvarez, Jr.").
 *  - DECLARES_NAME: "his name is X" / "named X" / "called X" / "se llama X" —
 *    syntactic, not lexical.
 *
 * Same design rule as the BD file: every hit still needs two pieces of
 * evidence (a title plus an adjacent token, never a title alone), tuned for
 * precision over recall. A false positive holds one honest report for a human
 * to look at; a false negative publishes a name. `nameSuspects` below is the
 * FIRST line only — the `names_person` flag circuit breaker is still the
 * second, same as BD.
 */

const TOKEN = /[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N}'-]*/gu

type Tok = { raw: string; norm: string }

function toks(s: string): Tok[] {
  const out: Tok[] = []
  for (const m of s.normalize('NFC').matchAll(TOKEN)) {
    out.push({ raw: m[0], norm: m[0].toLowerCase() })
  }
  return out
}

/** Titles that precede a name. Periods are stripped by the tokeniser, so
 *  "Mr." and "Sr." arrive as "mr"/"sr". */
const HONORIFIC = new Set([
  'mr', 'mrs', 'ms', 'miss', 'mx', 'dr', 'prof', 'professor',
  'officer', 'deputy', 'detective', 'sergeant', 'sgt', 'lieutenant', 'lt',
  'captain', 'capt', 'chief', 'agent', 'judge', 'senator', 'sen',
  'representative', 'rep', 'mayor', 'governor', 'gov', 'commissioner',
  'reverend', 'rev', 'esquire', 'esq',
  'sr', 'sra', 'srta', 'don', 'doña', 'dona', 'licenciado', 'lic',
  'ingeniero', 'ing', 'doctor', 'doctora', 'oficial', 'agente', 'juez',
  'alcalde', 'alcaldesa', 'gobernador', 'gobernadora',
])

/** Titles that follow a name: "Alvarez Jr.", "Chen Esq." */
const HONORIFIC_SUFFIX = new Set(['jr', 'sr', 'ii', 'iii', 'iv', 'esq'])

/**
 * Words that mean the neighbouring token is a ROLE or a PLACE, not a person.
 * Consulted before every rule fires, same load-bearing job as BD's ROLE list:
 * this is what keeps "the Officer said" and "Dr. said" from tripping on a
 * title with no name attached, and what the site is supposed to publish
 * (an office, a rank, a department) stays publishable.
 */
const ROLE = new Set([
  'said', 'told', 'stated', 'wrote', 'signed', 'the', 'a', 'an', 'department',
  'office', 'bureau', 'agency', 'division', 'unit', 'desk', 'counter',
  'station', 'precinct', 'court', 'clerk', 'hospital', 'school', 'district',
  'county', 'city', 'state', 'federal', 'municipal', 'building', 'window',
  'line', 'branch', 'service', 'services',
  'departamento', 'oficina', 'agencia', 'división', 'mostrador', 'ventanilla',
  'estación', 'corte', 'tribunal', 'hospital', 'escuela', 'condado', 'ciudad',
  'estado', 'municipal', 'edificio', 'línea', 'sucursal', 'servicio',
])

/** Triggers for "his name is X" / "named X" / "se llama X". */
const DECLARES_NAME = new Set(['name', 'named', 'called', 'llama', 'llamaba', 'nombre'])

/** Linking words between the trigger and the name: "name IS Rubel", "se llama X" */
const LINK = new Set(['is', 'was', 'es', 'era', 'fue'])

export type NameRule = 'honorific' | 'honorific-suffix' | 'declared'

export type NameHit = { field: string; rule: NameRule; text: string }

/** Two adjacent tokens where the second is not itself a role/stopword, i.e.
 *  a plausible name token following the trigger. */
function looksLikeName(t: Tok | undefined): boolean {
  if (!t) return false
  const lower = t.norm
  if (ROLE.has(lower) || DECLARES_NAME.has(lower) || LINK.has(lower)) return false
  // A capitalised raw form is the strongest available signal in Latin script
  // (Bangla has no case to lean on, English and Spanish do): "office" never
  // capitalises mid-sentence, a name usually does.
  return /^[A-ZÀ-ÖØ-Þ]/.test(t.raw)
}

function scanField(field: string, text: string | undefined): NameHit[] {
  if (!text) return []
  const t = toks(text)
  const hits: NameHit[] = []

  for (let i = 0; i < t.length; i++) {
    const cur = t[i]
    if (HONORIFIC.has(cur.norm) && looksLikeName(t[i + 1])) {
      hits.push({ field, rule: 'honorific', text: `${cur.raw} ${t[i + 1].raw}` })
      continue
    }
    if (HONORIFIC_SUFFIX.has(cur.norm) && looksLikeName(t[i - 1])) {
      hits.push({ field, rule: 'honorific-suffix', text: `${t[i - 1].raw} ${cur.raw}` })
      continue
    }
    if (DECLARES_NAME.has(cur.norm)) {
      // "name is X" / "named X" / "se llama X": skip an optional link word,
      // then require a name-shaped token.
      const next = LINK.has(t[i + 1]?.norm ?? '') ? t[i + 2] : t[i + 1]
      if (looksLikeName(next)) {
        hits.push({ field, rule: 'declared', text: `${cur.raw} ${next!.raw}` })
      }
    }
  }
  return hits
}

/** Same shape and call contract as BD's `nameSuspects`: any non-empty result
 *  holds the report for a human, same threshold (one hit is enough). */
export function usNameSuspects(fields: {
  narrative: string
  subject?: string
  officeDetail?: string
  role?: string
}): NameHit[] {
  return [
    ...scanField('narrative', fields.narrative),
    ...scanField('subject', fields.subject),
    ...scanField('officeDetail', fields.officeDetail),
    ...scanField('role', fields.role),
  ]
}
