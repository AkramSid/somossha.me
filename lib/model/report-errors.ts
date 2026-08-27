import type { $ZodIssue } from 'zod/v4/core'
import { strings, type Lang } from '../i18n'

/**
 * Zod issues turned into sentences a reporter can act on.
 *
 * Zod's own text ("Too small: expected array to have >=1 items") is developer
 * output: it is English on a Bangla page, it names the schema rather than the
 * question, and it was reaching the form unedited. Everything the reporter can
 * actually trip is mapped here by field, because "choose at least one kind of
 * evidence" is only sayable when you know which field failed.
 */

type Err = ReturnType<typeof strings>['err']

/** By field first: the field knows what the question was, the code does not. */
const BY_FIELD: Record<string, (e: Err, i: $ZodIssue) => string | undefined> = {
  categories:     (e, i) => (i.code === 'too_big' ? e.tooManyKinds : e.pickKind),
  evidenceKinds:  e => e.pickEvidence,
  subject:        (e, i) => (i.code === 'too_big' ? e.tooLong : e.subjectShort),
  narrative:      (e, i) => (i.code === 'too_big' ? e.tooLong : e.narrativeShort),
  occurredOn:     e => e.needDate,
  contactEmail:   e => e.badEmail,
  division:       e => e.pickOne,
  district:       e => e.pickOne,
  officeId:       e => e.pickOne,
  outcome:        e => e.pickOne,
  serviceResult:  e => e.needResult,
  serviceCost:    e => e.needCost,
  publicBasis:    e => e.needBasis,
}

/** Fallbacks for the numeric and free-text fields, which have no bespoke line. */
function byCode(e: Err, issue: $ZodIssue): string {
  switch (issue.code) {
    case 'too_big':       return e.tooLong
    case 'invalid_type':  return e.badNumber
    case 'invalid_value':
    case 'invalid_format': return e.generic
    default:              return e.generic
  }
}

/**
 * `{ field: [message] }`, ready for the form. A refine carries its own i18n key
 * as its message, so a cross-field rule keeps the sentence it was written with.
 */
export function fieldErrors(issues: readonly $ZodIssue[], lang: Lang): Record<string, string[]> {
  const e = strings(lang).err
  const out: Record<string, string[]> = {}
  for (const issue of issues) {
    const field = String(issue.path[0] ?? 'narrative')
    const key = issue.message as keyof Err
    const msg =
      // A refine sets its message to a key; a built-in constraint does not.
      (issue.code === 'custom' && e[key]) ||
      BY_FIELD[field]?.(e, issue) ||
      byCode(e, issue)
    ;(out[field] ??= []).push(msg)
  }
  return out
}
