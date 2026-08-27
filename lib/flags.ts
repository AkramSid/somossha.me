/**
 * Flag reasons, their labels, and their thresholds.
 *
 * Thresholds are deliberately ASYMMETRIC. "Names a person" and "shows a face"
 * trip at 2 because those are the operator's legal exposure under the Cyber
 * Security Ordinance, and being wrong costs a takedown that can be reversed.
 * "This is false" needs 5, because a low bar there hands anyone with two devices
 * a delete button for reports about their own office.
 *
 * Mirrors public.flag_threshold() in migration 0010. The database is the
 * enforcer; this copy is for showing progress in the UI.
 */
export const FLAG_REASONS = [
  { id: 'names_person', threshold: 2, needsNote: false,
    bn: 'একজন ব্যক্তির নাম আছে', en: 'A person is named' },
  { id: 'shows_face',   threshold: 2, needsNote: false,
    bn: 'ছবিতে মানুষের মুখ আছে', en: 'A face is visible' },
  { id: 'abusive',      threshold: 3, needsNote: false,
    bn: 'আপত্তিকর বা হুমকিমূলক', en: 'Abusive or threatening' },
  { id: 'false_claim',  threshold: 5, needsNote: true,
    bn: 'তথ্যটি সত্য নয়', en: 'This is not true' },
  { id: 'duplicate',    threshold: 5, needsNote: false,
    bn: 'একই রিপোর্ট আগে আছে', en: 'Duplicate of another report' },
  { id: 'other',        threshold: 6, needsNote: true,
    bn: 'অন্য কারণ', en: 'Something else' },
] as const

export type FlagReason = (typeof FLAG_REASONS)[number]['id']
export const FLAG_IDS = FLAG_REASONS.map(r => r.id) as [string, ...string[]]
export const flagById = (id: string) => FLAG_REASONS.find(r => r.id === id)
