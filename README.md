# সমস্যা — somossha.me

A public, anonymous, evidence-backed ledger of how Bangladeshi public offices and
elected representatives treat citizens and spend public money.

**Tagline:** সমস্যাই সব সমস্যার সমাধান।

Bengali at **https://somossha.me**, English at **https://somossha.me/en**.
Pre-launch: counters read zero because no report has been reviewed yet, and the
site says so on its own front page.

---

## Scope

Deliberately much broader than bribery. **41 categories** across 8 groups:

| Group | Examples |
|---|---|
| সেবা ও ঘুষ | ঘুষ, অতিরিক্ত ফি, রসিদ ছাড়া টাকা, সেবা প্রত্যাখ্যান |
| ক্ষমতার অপব্যবহার | চাঁদাবাজি, মিথ্যা মামলা, হেফাজতে নির্যাতন, জমি দখল |
| সরকারি অর্থ ও প্রকল্প | টেন্ডার কারচুপি, নিম্নমানের কাজ, ভুতুড়ে প্রকল্প, ত্রাণ আত্মসাৎ |
| নিয়োগ ও পরীক্ষা | চাকরি বিক্রি, প্রশ্নফাঁস |
| নির্বাচন | ভোট কারচুপি, কেন্দ্র দখল, কমিশনের নিষ্ক্রিয়তা |
| আর্থিক ও বাজার | শেয়ার কারসাজি, ঋণখেলাপি, অর্থ পাচার, নিয়ন্ত্রকের নিষ্ক্রিয়তা |
| পরিবেশ ও জনসম্পদ | নদী দখল, অবৈধ বালু উত্তোলন, বন ধ্বংস |
| তথ্য ও স্বচ্ছতা | তথ্য অধিকারে অস্বীকৃতি, বাধ্যতামূলক তথ্য গোপন |

Filed against any of **190 offices** in 8 branches: 39 ministries with their
divisions and agencies, PM / Cabinet / MP / Mayor / UP chairman and member, the
Supreme Court and lower courts, ACC / EC / CAG / PSC, BSEC / DSE / NBR /
Bangladesh Bank, police and RAB, and the field counters citizens stand at.

## The one design idea

Every report carries at least one countable unit, and the units live in **three
ledgers that are never added together**:

- **নাগরিকের ক্ষতি** — টাকা and দিন out of one citizen's pocket and life. A receipt.
- **জনগণের অর্থ** — the project or tender figure. An *estimate*, always labelled one.
- **ক্ষতিগ্রস্ত মানুষ** — for harm with no price: votes, safety, environment.

Summing them lets a single ৳12 crore estimate outweigh forty thousand
receipt-backed reports, and turns an accounting into a guess. See `ARCHITECTURE.md`.

টাকা counts only the **overcharge above the printed fee**: ৳৮০০ against a ৳৫০৬ fee
contributes ৳২৯৪. Enforced twice, in Zod and as generated columns in PostgreSQL.

## Current state

| | |
|---|---|
| Bilingual | Bengali at `/`, English at `/en`, both prerendered |
| Homepage | victim count, three live ledgers, live viewer count |
| `/report` | two-step category picker, 190 offices, 64 districts, evidence upload |
| `/explore` | log-log scatter, donut, division bars, statistical patterns |
| `/offices` | office tree by branch plus transparency index |
| `/petition` | escalation ladder, signatures, inherited support, filed PDF |
| `/r/[id]` | public report, evidence gallery, corroboration, ranking breakdown |
| Print/PDF | submittable আবেদনপত্র with scannable QR |
| `/track` | status by short id, ownership claim by email |
| `/suggest` | corrections with attachments and source links |
| Evidence | private bucket, signed URLs, EXIF stripped, watermarked |
| Security | RLS plus column grants, rate limiting, full header set |
| Mail | branded bilingual email from two identities, delivery verified |

**Not built yet**

| | |
|---|---|
| **Review queue** | **the launch blocker. Nothing can reach the public counters without it.** |
| Face detection | the content rule is enforced by human review only |
| PDF metadata scrub | sharp cannot rewrite PDFs; review is the control |
| AI trend notes | key configured, no surface (needs data before it can explain anything) |

## Run it

```bash
npm install
cp .env.local.example .env.local
npm run keys          # generates the two contact secrets, paste into .env.local
npm run dev           # http://localhost:3000
```

Node 20+.

| Script | Does |
|---|---|
| `npm run build` | production build |
| `npm run verify` | i18n check plus QR round-trip against an independent decoder |
| `npm run i18n` | fails if any English string contains Bengali characters |
| `npm run keys` | generate `SOMOSSHA_CONTACT_KEY` and `SOMOSSHA_CONTACT_PEPPER` |
| `node scripts/en-scan.mjs` | fetch the live English pages, flag rendered Bangla |

## Database

Migrations in `supabase/migrations/`, applied in order.

- `0001` original table, `0002` grant hardening
- `0003` broadened schema: registries, three ledgers, contact columns, aggregate
  views, **column-level** grants
- `0004` suggestions, `0005` rate limits, `0006` evidence and corroboration
- `0007` petitions and the victim count, `0008` suggestion attachments
- `0009` petitions inherit support from their source report

## Deploy

```bash
npx vercel --prod --scope somossha
```

There is **no git remote**, see `SESSION_CONTEXT.md`. Deploys are CLI-driven.

## Content rules, not style preferences

These follow from Cyber Security Ordinance 2025 exposure, which sits on the
**operator**, not the poster. Anonymising the submitter does not protect the
person running the site.

- **No personal names** in any public post. Role plus office only.
- **No faces** in uploaded photos. Evidence artifacts only.
- **Pre-publish review** before anything is indexed or counted.
- **Right of reply belongs to the office**, never the individual.

## Docs

- `ARCHITECTURE.md` — registries, ledgers, ranking, search, QR, i18n, security
- `SECURITY.md` — threat model, audit findings, what is still open
- `SESSION_CONTEXT.md` — handoff: state, decisions, next steps
- `~/Projects/obsidian-vault/Somossha/` — strategy, competitive read, DNS records
