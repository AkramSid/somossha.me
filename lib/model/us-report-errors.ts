import type { $ZodIssue } from 'zod/v4/core'
import { strings, type UsLang } from '../us-i18n'

/** Sibling of `lib/model/report-errors.ts`, reading `lib/us-i18n.ts`'s `err`
 *  catalog instead of BD's. Same field-then-code fallback structure. */

type Err = ReturnType<typeof strings>['err']

const BY_FIELD: Record<string, (e: Err, i: $ZodIssue) => string | undefined> = {
  categories:     (e, i) => (i.code === 'too_big' ? e.tooManyKinds : e.pickKind),
  evidenceKinds:  e => e.pickEvidence,
  subject:        (e, i) => (i.code === 'too_big' ? e.tooLong : e.subjectShort),
  narrative:      (e, i) => (i.code === 'too_big' ? e.tooLong : e.narrativeShort),
  occurredOn:     e => e.needDate,
  contactEmail:   e => e.badEmail,
  state:          e => e.pickOne,
  county:         e => e.pickOne,
  officeId:       e => e.pickOne,
  outcome:        e => e.pickOne,
  serviceResult:  e => e.needResult,
  serviceCost:    e => e.needCost,
  publicBasis:    e => e.needBasis,
}

function byCode(e: Err, issue: $ZodIssue): string {
  switch (issue.code) {
    case 'too_big':       return e.tooLong
    case 'invalid_type':  return e.badNumber
    case 'invalid_value':
    case 'invalid_format': return e.generic
    default:              return e.generic
  }
}

export function usFieldErrors(issues: readonly $ZodIssue[], lang: UsLang): Record<string, string[]> {
  const e = strings(lang).err
  const out: Record<string, string[]> = {}
  for (const issue of issues) {
    const field = String(issue.path[0] ?? 'narrative')
    const key = issue.message as keyof Err
    const msg =
      (issue.code === 'custom' && e[key]) ||
      BY_FIELD[field]?.(e, issue) ||
      byCode(e, issue)
    ;(out[field] ??= []).push(msg)
  }
  return out
}
