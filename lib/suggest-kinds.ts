/**
 * Suggestion kinds and their labels.
 *
 * These live in a plain module, NOT in the server-action file, because a
 * 'use server' module may only export async functions. Exporting a constant
 * object from one does not fail at build time: it silently arrives empty on the
 * client, which is why the dropdown rendered with zero options.
 */
export const SUGGEST_KINDS = [
  'missing_office', 'wrong_data', 'new_category', 'wrong_escalation',
  'correction', 'translation', 'data_source', 'bug', 'other',
] as const

export type SuggestKind = (typeof SUGGEST_KINDS)[number]

export const KIND_LABELS: Record<SuggestKind, string> = {
  missing_office:   'একটি দপ্তর বা পদ বাদ পড়েছে',
  wrong_data:       'কোনো তথ্য ভুল আছে',
  new_category:     'নতুন ধরনের অভিযোগ যোগ করা দরকার',
  wrong_escalation: 'ঊর্ধ্বতন কর্তৃপক্ষের ধাপ ভুল দেখাচ্ছে',
  correction:       'কোনো রিপোর্টে সংশোধন দরকার',
  translation:      'বাংলা বা ইংরেজি লেখায় ভুল',
  data_source:      'একটি তথ্যসূত্র বা নথির খোঁজ দিতে চাই',
  bug:              'ওয়েবসাইটে কারিগরি সমস্যা',
  other:            'অন্য কিছু',
}

export const KIND_LABELS_EN: Record<SuggestKind, string> = {
  missing_office:   'An office or role is missing',
  wrong_data:       'Some information is wrong',
  new_category:     'A new category of wrongdoing is needed',
  wrong_escalation: 'The escalation ladder is wrong for an office',
  correction:       'A report needs correcting',
  translation:      'An error in the Bangla or English wording',
  data_source:      'I can point to a source or document',
  bug:              'A technical problem with the site',
  other:            'Something else',
}
