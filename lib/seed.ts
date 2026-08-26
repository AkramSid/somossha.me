import type { StoredReport } from './counter'

// Placeholder rows so the counters render against real aggregation logic
// rather than hardcoded numbers. Replaced by the database in the next slice.
// Deliberately NOT Rakib's Sreerampur case — those tracking numbers are filed
// under a real name and would identify the operator through the content itself.
export const SEED: StoredReport[] = [
  {
    id: 'a3f91c', state: 'documented', division: 'রাজশাহী', district: 'সিরাজগঞ্জ',
    officeType: 'ইউনিয়ন পরিষদ', officeName: 'একটি ইউনিয়ন পরিষদ কার্যালয়', role: 'সচিব',
    service: 'ট্রেড লাইসেন্স নবায়ন', categories: ['overcharge', 'no_receipt'],
    officialFee: 506, amountAsked: 800, amountPaid: 800,
    trips: 6, daysLost: 6, outcome: 'paid',
    narrative: 'ছাপানো সরকারি ফি ৫০৬ টাকা হলেও নগদ ৮০০ টাকা নেওয়া হয়েছে। কোনো রসিদ দেওয়া হয়নি।',
    occurredOn: '2026-07-14',
  },
  {
    id: 'b71e40', state: 'corroborated', division: 'খুলনা', district: 'খুলনা',
    officeType: 'ভূমি অফিস', officeName: 'একটি সদর ভূমি অফিস',
    service: 'নামজারি', categories: ['ghush', 'delay'],
    amountAsked: 5000, amountPaid: 5000, trips: 11, daysLost: 14, outcome: 'paid',
    narrative: 'নামজারির আবেদন তিন মাস ঝুলিয়ে রাখা হয়। টাকা দেওয়ার পর এক সপ্তাহে কাজ হয়ে যায়।',
    occurredOn: '2026-06-02',
  },
  {
    id: 'c05aa9', state: 'documented', division: 'ঢাকা', district: 'গাজীপুর',
    officeType: 'পাসপোর্ট অফিস', officeName: 'একটি আঞ্চলিক পাসপোর্ট অফিস',
    service: 'ই-পাসপোর্ট সংশোধন', categories: ['horrani', 'refusal'],
    amountAsked: 3000, amountPaid: 0, trips: 9, daysLost: 9, outcome: 'refused',
    narrative: 'কাগজপত্র সম্পূর্ণ থাকা সত্ত্বেও নয় দিন ঘোরানো হয়। টাকা দিতে রাজি না হওয়ায় ফাইল আটকে রাখা হয়।',
    occurredOn: '2026-08-01',
  },
]
