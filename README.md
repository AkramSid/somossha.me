# সমস্যা: somossha.me

A public, anonymous, evidence-backed ledger of how Bangladeshi public offices and
elected representatives treat citizens and spend public money.

**Tagline:** সমস্যাই সব সমস্যার সমাধান।

Bengali at **https://somossha.me**, English at **https://somossha.me/en**.
**Indexable since session 18.** One complaint is published and one petition
stands against it, so the counters are no longer zero but they are still a
rounding error, and the front page says so in its own words rather than dressing
the number up. `noindex` is now per route rather than site-wide: the reply links,
the keyed data routes, `/track` and the print duplicates stay out.

---

## License

MIT — see [`LICENSE`](./LICENSE).

## Scope

Deliberately much broader than bribery. **43 categories** across 8 groups:

| Group | Examples |
|---|---|
| সেবা ও ঘুষ | ঘুষ, অতিরিক্ত ফি, রসিদ ছাড়া টাকা, সেবা প্রত্যাখ্যান, কর্মঘণ্টাতেই ফিরিয়ে দেওয়া, ভুল বা পুরনো তথ্য |
| ক্ষমতার অপব্যবহার | চাঁদাবাজি, মিথ্যা মামলা, হেফাজতে নির্যাতন, জমি দখল |
| সরকারি অর্থ ও প্রকল্প | টেন্ডার কারচুপি, নিম্নমানের কাজ, ভুতুড়ে প্রকল্প, ত্রাণ আত্মসাৎ |
| নিয়োগ ও পরীক্ষা | চাকরি বিক্রি, প্রশ্নফাঁস |
| নির্বাচন | ভোট কারচুপি, কেন্দ্র দখল, কমিশনের নিষ্ক্রিয়তা |
| আর্থিক ও বাজার | শেয়ার কারসাজি, ঋণখেলাপি, অর্থ পাচার, নিয়ন্ত্রকের নিষ্ক্রিয়তা |
| পরিবেশ ও জনসম্পদ | নদী দখল, অবৈধ বালু উত্তোলন, বন ধ্বংস |
| তথ্য ও স্বচ্ছতা | তথ্য অধিকারে অস্বীকৃতি, বাধ্যতামূলক তথ্য গোপন |

Filed against any of **196 offices** in 8 branches: 39 ministries with their
divisions and agencies, PM / Cabinet / MP / Mayor / UP chairman and member, the
Supreme Court and lower courts, ACC / EC / CAG / PSC, BSEC / DSE / NBR /
Bangladesh Bank, police and RAB, and the field counters citizens stand at.

## The one design idea

Every report carries at least one countable unit, and the units live in **three
ledgers that are never added together**:

- **নাগরিকের ক্ষতি**: টাকা out of one citizen's pocket, and the hours out of their
  life. A receipt, or their own visit.
- **জনগণের অর্থ**: the project or tender figure. An *estimate*, always labelled one.
- **ক্ষতিগ্রস্ত মানুষ**: for harm with no price: votes, safety, environment.

Summing them lets a single ৳12 crore estimate outweigh forty thousand
receipt-backed reports, and turns an accounting into a guess. See `ARCHITECTURE.md`.

টাকা counts only the **overcharge above the printed fee**: ৳৮০০ against a ৳৫০৬ fee
contributes ৳২৯৪. Enforced twice, in Zod and as generated columns in PostgreSQL.

## Current state

| | |
|---|---|
| Bilingual | Bengali at `/`, English at `/en`, both prerendered |
| Scope | Bangladesh only. One country, one set of offices, one set of ledgers — see "Scope" above |
| Homepage | victim count, three live ledgers, live viewer count, live report feed |
| `/report` | one page, eleven questions in labelled sections. 64 districts, upazila and thana as separate questions, evidence upload, one `FormData` through the same server action. **In the 30 days to 2026-12-24: 933 landings, 41 opened the form, 1 opened the short one, nobody filed.** Most of that traffic is bots (0 recorded visits from Bangladesh in the last 7 days), so read the country split before the funnel. Nobody filing is the project's binding constraint; see `TODO.md` and `/report/quick` below |
| `/report/quick` | the two-minute record: office, district, and one figure — the amount for an overcharge, the days for a refusal or a wait. The subject and account are written for the reporter, and the page submits through **the same action and schema as `/report`**, so it feeds the same ledgers. Reads the query string so outreach links can hand over a half-finished record: `?office=…&scenario=paid` or `refused` or `waiting` `&amount=…&district=…` |
| `/fee/[service]` | what one public service officially costs, cited to the printed government schedule with its retrieval date. Seven services: passport, birth and death registration, land mutation, driving licence, holding tax, trade licence, police clearance — each page from the registry, sitting on the search engine where the fee queries land, with FAQ rich results. `npm run watch:sources` re-fetches every cited page and flags when an authority updates it, so the retrieval dates stay true by re-checking rather than by assuming |
| `/explore` | log-log scatter, donut, division bars, statistical patterns |
| `/offices` | office tree by branch plus transparency index |
| `/petition` | escalation ladder, signatures, inherited support, filed PDF |
| `/r/[id]` | public report, evidence gallery, corroboration, ranking breakdown |
| `/c/[id]` | one kind of wrongdoing: what falls under it, its three ledger totals, every published complaint filed under it, and the sibling kinds in its branch. All 43 prerendered in both languages |
| Print/PDF | submittable আবেদনপত্র with scannable QR |
| `/track` | status by short id, ownership claim by email |
| `/suggest` | corrections with attachments and source links |
| Evidence | private bucket, signed URLs, EXIF stripped, watermarked |
| Moderation | publish-then-verify: flags, thresholds, automatic takedown, public `/flagged` |
| Corroboration | one form, not two: confirm or dispute, write what happened, and attach the receipt, in a single submission. The vote and the attachment succeed or fail independently, so a reader who already voted can still add proof |
| Security | RLS plus column grants, rate limiting, full header set. Identity columns (`flagger_hash`, `voter_hash`, `signer_hash`) are **not** anon-writable: migration 0022 moved those three inserts to the service role, because a client that can choose its own `flagger_hash` can trip the takedown threshold twice and delete any report. A before-insert trigger caps `reports` at 20/minute and 300/hour, since the application limiter is not on the path a direct PostgREST call takes |
| Mail out | two identities, two providers. Open letters (`lib/email/awareness.ts`) and outreach pitches (`lib/email/pitch.ts`) are set as letters rather than newsletters: letterhead, two-tone wordmark, flowing serif paragraphs. **Campaign mail cannot reach Resend at all** (`SendOpts.kind`), because Resend's AUP prohibits cold outreach and Resend carries the sign-in mail; transactional still falls back normally. ZeptoMail's trial ceiling has been lifted and it is now the primary sender |
| Mail in | replies to `ops@` and `somossha@` route through a Cloudflare Email Worker that forwards to the mailbox **and** posts to `/api/inbound`. Machine mail (DMARC, TLS reports, bounces, out-of-office) is recorded and deliberately not forwarded. Every stored reply carries whether its own forward succeeded, so a broken forward is visible rather than silent |
| Delivery events | `/api/mail-events` takes pushed events from both providers into one table. Resend verified with a full Svix implementation including the replay window; ZeptoMail authenticates with a header secret because its signature encoding is not documented well enough to implement without guessing |
| Unattended | `/api/heartbeat` runs daily from GitHub Actions and mails ops@ **only** when a count crosses zero. Each read is tried three times. It reports unanswered replies, reports pulled by the flag threshold, and bounces. It never acts |
| Backups | nightly at 03:10 under launchd, AES-256, passphrase in the login Keychain. Supabase reports `"backups": []` with PITR disabled on this plan, so this is the only restore point the database has |
| Analytics | page counts only, `@vercel/analytics`, served first-party from `/_vercel/insights` so the CSP needs no extra host. Disclosed on `/privacy` in both languages, in the same commit that added it |
| Admin dashboard | `xtx.somossha.me`. No password: two magic links, one to each of two inboxes, both required within 30 minutes. White, and interactive: a range picker, four headline metrics that select the chart, and nine cross-filtering breakdown panels, all computed in the browser over rows one request already sent, so a filter never round-trips. Reports, Outreach and Mail share one sortable, searchable, expandable table. The only write it can do is restoring a pulled report, and that needs a stated reason |
| Office search | type to match Bangla, English or acronym; দুদক and ACC both reach the ACC. Since 2026-09-11 it also answers to the words citizens actually use — জন্ম নিবন্ধন, ট্রেড লাইসেন্স, হোল্ডিং ট্যাক্স, ড্রাইভিং লাইসেন্স, NID — none of which matched anything before |
| Which offices come first | `COMMON_OFFICES` is shown before anyone types and `rank()` promotes its members a whole tier, so it decides what is found as well as what is browsed. It led with the two land offices and had no NID counter on it at all. Reordered 2026-09-11 to passport, NID, union parishad, BRTA and city corporation, against TIB's June 2026 survey, the 435K-member passport group, and zero Reddit hits for নামজারি in any Bangladeshi room. The office field no longer pre-selects anything: a default on a required field files a report against an office the reporter never named |
| Outreach | **3,694 letters sent** across six rounds: 2,711 BAIRA member agencies, 486 upazila offices (**367 confirmed delivered**, see below), 330 MPs (2026-09-10), 64 deputy commissioners (2026-09-11), 17 district judge courts (2026-09-17), 86 pourashava mayors/administrators (2026-09-20). 787 of those reached government offices. Nine press and institutional pitches sent 2026-09-01 after preview and approval. `outreach/targets.json` records who has been told and what happened. **Zero human replies on any path**, measured from `mail_inbound` rather than the tracker |
| The ledger itself | **one published report, one open petition — and the one report was filed by a script.** No member of the public has ever completed the form. Everything above is machinery for a ledger that is still empty, and that is the honest state of the project |
| Live feed | newest reports on the front page, polled, opened in a glass overlay in place |
| Share cards | per-language 1200x630 Open Graph images, brand favicon at six sizes |
| Mobile | responsive overflow, dropdown menu carrying the whole nav, wrapped category chips |
| Service outcomes | did the citizen get served, and what did it cost: a 4x5 grid, published rates, and the denominator printed beside every one |
| `/served` | the positive path, a short form for a visit that carried no accusation. This is the denominator |
| Charter gap | what the সিটিজেন চার্টার promises against what happened, per office and per report |
| `/privacy` | what is stored and what has no column at all, written as a description of the build |
| Feed views | the front-page feed as cards or as a table, remembered per browser |
| Wording | the Bangla site says **অভিযোগ**, never রিপোর্ট; the English site says **complaint**, never report |
| Time accounting | hours, split into travelling / waiting / other, plus whole days and **days of leave surrendered**. Parts can never exceed the whole |
| Evidence viewer | photographs open in a lightbox over the page, never as a link to the storage URL |
| Header | locked to the top on every page, with a real backdrop-blur glass bar |
| Complaint number | labelled, and copyable on hover; petitions are searchable by it |
| Filed PDF | branded margin that repeats on every sheet, corner tag, and the house QR to the complaint. The sheet carries **its own 14mm inset** rather than trusting `@page`, because Chrome's print dialog overrides an author margin whenever the reader picks one and "Margins: None" printed the document to the edge of the paper |
| Upazila registry | 494 upazilas and Dhaka's 15 thana offices, both scripts, chosen from a list rather than typed. Stored as ids, so one place is one row in every aggregate |
| Feed cards | subject, office, chips and figures only. No photograph and no coloured spine: a hairline on four sides, and as many columns as the screen has room for. Hovering one signs its evidence before the click |
| Watermark | a font ships with the code, so the burned-in mark is legible on the runtime that serves it |
| Dropdowns | every list opens **under** its field. A native `<select>` is drawn by the OS over the control, covering the question while it is being answered. No `<select>` is left in the app |
| Upazila / thana | two fields, not one list. They are peers, not a hierarchy; the thana field appears only where thanas exist (Dhaka today) |
| Office search | a 51-query benchmark, `npm run eval:search`, is the number any change to search has to move. Baseline 86.3% |
| Share bar | one denominator split into named parts, on `/explore` and the সেবা পেয়েছি panel. Muted palette, denominator printed beside the headline, and no percentage at all below 20 observations |
| Surfaces | square. Every card, panel, chip, badge, button, input and tile has a hard corner. Only true circles are round: the radio controls, the live ping, the outcome dot |
| Peek evidence | photographs **and documents**. A PDF gets a row that opens in its own tab, a photograph with no generated thumbnail falls back to its full copy, and the whole set is signed in one batched call primed from the feed card |
| Kind directory | the whole taxonomy in the **footer of every page**, so all 43 kinds are one click from any complaint, form or data page. Text rows in packed columns, not chips: forty-three bordered boxes read as a control panel rather than an index |
| `/report` shape | one page of sections, not six screens. Every section stays mounted so the whole form still submits as one `FormData`; validation is run by hand on submit because `categories` and `officeId` leave in hidden inputs, which browsers exempt from native constraint validation; the same action dispatched from `onSubmit` keeps every field on a rejected submission |
| Step rail | fits any width: labels from `md` up, and below that the dots shrink and the step is named in a line of text underneath |
| Complaint number | brand-coloured and copyable on the confirmation screen, on `/track`, on `/r/[id]` and in the peek. The confirmation screen gets an explicit button, since that is the one time the number is shown and hover-to-reveal is invisible to a first-time reader |
| Contact address | copyable on `/privacy`. It is written out rather than mailto-linked, so there is nothing to click and nothing but a copy control to prevent a mistyped address |
| Home page | bordered panels below the ledgers rather than headings separated by whitespace alone, and side-by-side panels stretch to a shared height |
| Dropdown list | flush against its field with the shared edge unbordered, the chosen row a solid brand fill and the keyboard cursor a tint, so an open list says which value is set |
| Where row | divides evenly at three fields or four; the thana field no longer drops onto a second row alone, and বিভাগ and জেলা carry their own accessible labels instead of both announcing "কোথায়?" |
| Chart palette | one ramp for every chart, brand first: `#ff3d00` through `#ffdccd`. Segments and slices run largest first, so the largest share now takes the strongest tone instead of the faintest. Label ink is `#2b0d04`, which clears 4.5:1 on the brand fill where white did not |
| Citation | every chart carries a source line: the wordmark, the retrieval date, and small icon controls. One copies the citation sentence and reveals it at the same time, so a reader whose browser blocks the clipboard has something to select; on the two SVG charts, one copies the image and one downloads it |
| Exported chart | the PNG is a figure, not a screenshot: the chart, its **colour key** read off the page, the legend centred under it, a hairline, then a colophon foot with the retrieval date at the left margin and the wordmark at the right. 3x. The width is **measured**, because `fillText`'s `maxWidth` condenses rather than wraps and a caption longer than the chart came out horizontally squashed |
| Cited view | the citation names how the reader narrowed the chart and its URL reproduces that narrowing. `/transparency` keeps its filters in the query string, parsed on the server, so a link in a citation reopens the table the sentence describes |
| Data export | `/data/{districts,categories,offices,transparency,petitions}.csv`, **keyed, not published**: 404 without `SOMOSSHA_EXPORT_KEY`. Read live on every request with no caching. UTF-8 BOM so Excel does not render Bangla as mojibake, CRLF per RFC 4180, and three comment lines naming the source, the page and the retrieval date |
| Operator export | `npm run export` writes every table to `exports/` from your own machine. No reporter identity unless `--contacts` is passed, which is the one bulk decrypt in the codebase and is off by default |
| Right of reply | the office named in a published complaint can answer it, and the answer publishes verbatim on the complaint's own page, directly under the account it answers. `npm run notice` mails a one-time link; no account, no login, no password for an officer to forget. The reply rate an office is scored on now counts notices actually sent, and an office nobody wrote to is unmeasured rather than failing |
| Flag review | `npm run flags` lists what is waiting, with each reason's count against its own threshold. Upholding or dismissing writes `upheld`, and `apply_flags` recomputes from scratch on the same statement, so dismissing the flag that pulled a report puts it back with no second step |
| Petition threshold | the six presets stay as the fast answer, plus any number from 5 to 10,000 typed in either script. The database has accepted that range since migration `0007`; only the form was narrower |
| Petition invitations | share to WhatsApp, Facebook, SMS, the native sheet or the clipboard. The link is `?invite=1#sign`, which lands the reader on the signing form with no JavaScript and names what they are being asked to vouch for. No per-sender tracking token |
| Live petition counts | signature totals poll every 20 seconds, one poll shared by every meter on the page, so a fifty-row list costs the same request as a one-row list |
| Theme | light, dark, or the device's own setting, chosen at the foot of every page. It is the fourteen colour tokens and nothing else: no `dark:` variant anywhere in the tree. System is the **absence** of an attribute, so `prefers-color-scheme` decides and the theme still works with JavaScript off. Paper is always light: the print block resets every token |
| `/team` | who runs this. Nobody is at risk, anonymous and still controlled, supported by citizens for citizens. Three jobs described, no names, no faces. Its mark is three nodes and the threads between them, one CSS keyframe and about a kilobyte |
| Asking | not a contact link. The label is a question, `somossha@somossha.me` is the answer, and it is both a mailto and a copy: tapping a mailto is right on a phone with mail set up and wrong on a shared desktop |
| House QR | rounded modules that fuse into strokes, sculpted finder rings in brand, **pure black cores**. The deepest contrast sits at the three points a scanner fixes on first, and the ring can carry the brand because the 1:1:3:1:1 run only needs both to binarise dark. Every module centre is proven identical to the plain code's |
| Pulled archive | `npm run flags -- --pulled` groups every hidden report by kind, which is what cross-matching reads along. Nothing is ever deleted: no migration contains a delete against `reports` |
| Office outreach | `scripts/send-batch.mjs` writes one invitation per upazila office, one recipient per message, never a bcc list. Idempotent against `outreach/tracker.json`, so re-running skips anyone already written to, re-sending an unsolicited letter to a government office is the worst failure this script can have. An address whose local part does not fuzzy-match its upazila is refused rather than guessed. **486 of 488 offices contacted**. 14 hard-bounced, so confirmed reach is 367 with 105 more sent through ZeptoMail whose delivery cannot be observed at all. The two never contacted publish addresses that are broken on the government's own portal and are refused rather than guessed at; the 14 bounced are invisible to every future run, because idempotency keys on the slug being present, so requeueing them means editing the tracker AND finding new addresses first |
| Agency outreach | `scripts/baira-send.mjs` sends the awareness letter to BAIRA's member agencies, one recipient per message, keyed on the ADDRESS rather than the agency because 259 rows carry more than one and 16 addresses appear against more than one agency. **280 of 2,711 sent**, the rest waiting on provider quota. The list and its tracker live in `~/second-brain/raw/Somossha Outreach/` and are deliberately not in this repository: they are 2,711 personal addresses scraped from a public directory, which is not the same kind of data as a published government office address. **Resend's acceptable-use policy prohibits this send**, see the handoff |

**Not built yet**

| | |
|---|---|
| Face detection | the content rule leans on the `shows_face` flag (trips at 2) |
| Metro thanas outside Dhaka | Chattogram, Khulna and the rest have only their rural upazilas; the EC's own list is unusable as a source, see lib/registry/upazilas.ts |
| PDF metadata scrub | sharp cannot rewrite PDFs; the `names_person` flag is the backstop |
| AI trend notes | key configured, no surface (needs data before it can explain anything) |
| Runtime AI over citizen text | needs a self-hosted model (Gemma 4 has open weights). The free tier trains on its input, so it can never be this path |
| Document extraction, proven | `npm run extract` works end to end on a fixture; it has not yet been run against a real government PDF |
| Silence map | under-reporting against TIB's per-sector rates; needs the benchmark entered |
| Charter registry | promised days are reporter-stated; there is no machine-readable charter to join against |

## Citing this data

Every published figure can leave the site with its source attached, because a
chart that travels without attribution stops being evidence and becomes a claim
somebody made on the internet.

Under every chart: a small control that copies the citation sentence and reveals
it at the same time, and, where the chart is an SVG, one that copies the image
and one that downloads it. The sentence names how the reader had narrowed the
chart and the URL in it carries the same narrowing, so a figure quoted from the
districts of one division cites that table rather than the national default.

The exported PNG signs itself in the corner: retrieval date at the left margin,
`somossha.me` at the right, under a hairline. The wordmark used to be drawn
inside the SVG and revealed on the way out, so that it survived a crop; it moved
to the foot in session 19 and that trade is named rather than buried, because
cropping the image down to the ring alone now yields an unattributed figure.

**The CSV routes are no longer published.** They answer 404 without
`SOMOSSHA_EXPORT_KEY`, passed as `?key=` or an `x-export-key` header, and 404
again if the variable is unset. What a whole-table download mostly enables is a
mirror: somebody else's copy of a ledger about live government misconduct, no
longer changing and no longer correctable. The charts, the citation and the
image are the published surface.

| Route | Columns |
|---|---|
| `/data/districts.csv` | district, division, reports, citizen taka, public taka, hours, people affected |
| `/data/categories.csv` | category id, category, reports, citizen taka, public taka |
| `/data/offices.csv` | office id, office, branch, reports, and its ledger totals |
| `/data/transparency.csv` | place, level, reports, scored, total score, band, and one column per index row. Takes `?level=district\|upazila` |
| `/data/petitions.csv` | petition, office, addressed to, place, signatures, threshold, state |

Add `?lang=en` for English column labels and English place names. Each file
opens with three comment lines naming the title, the citation sentence and the
retrieval date, then RFC 4180 rows with CRLF and a UTF-8 BOM. The BOM is not
decoration: without it Excel reads the file as Windows-1252 and every Bangla
name becomes mojibake.

For the whole database rather than the five published cuts, `npm run export`
runs on the operator's own machine and writes every table into `exports/`, which
is gitignored. It carries no reporter identity unless `--contacts` is passed,
which decrypts the sealed addresses and is the one bulk decrypt this codebase
has; read the head of `scripts/export.mjs` before using it.

Attribution is applied wherever the file can carry it. A spreadsheet carries the
comment lines. An exported PNG carries the date and the wordmark rasterised into
the image. A screenshot of the page carries neither, which is the cost of moving
the mark off the figure and onto the document.

The figures are read live on every request, `cache-control: no-store`, so a
retrieval date on a citation means what it says. A reader who never exports pays
nothing for any of this: the CSV link is a plain anchor to a server route and
works with JavaScript off.

## Being found

Indexable, with a 126-URL sitemap, `hreflang` pairing the two languages, and
per-page Open Graph cards. Three things had to be fixed before any of that could
work, and they are worth knowing because they all failed silently.

**Every complaint shared one title.** 110 distinct pages presented the site's own
identity to a crawler, so no report could rank for the thing it is about, and the
one reader worth the most, somebody searching for their own union parishad, could
never arrive. Titles are now the subject trimmed on a word boundary plus the
office and district; descriptions are the narrative in the reporter's own words,
since Google discards descriptions it judges boilerplate. Nothing new is exposed:
every one of those fields already renders in full on the page.

**Nothing was cached.** `cache: 'no-store'` on every read opted every route out
of ISR, so the front page made seven Supabase round trips per visitor and a
sequential test measured a 7.6-second outlier. Fixed by letting the aggregates
cache for 60 seconds, which is what those pages already claimed. `/explore`,
`/offices`, `/flagged` and `/privacy` went from dynamic to prerendered, and
`x-vercel-cache` now reads HIT with a TTFB around 0.11s. Speed is a ranking
input, but the real point is surviving whatever marketing brings.

**No structured data.** A crawler reading prose cannot tell that this is one
organisation publishing a dataset about a named country's public administration.
`Organization`, `WebSite` with a real `SearchAction` pointing at `/track`, and
the ledger as a `Dataset`, in about 900 bytes once in the layout. Each complaint
carries a schema.org `Report` whose `author` is the ORGANISATION and never the
reporter, because structured data is published content and nothing published here
names a person. No address, founder or employee on the `Organization`: every
optional field there would link an anonymously operated ledger to a person, and
none is needed to be understood.

The `Dataset` carries a `license` of CC BY 4.0, which Search Console flags as
missing without it. The licence is scoped in a comment to **this compilation**,
the ledger as an assembled set of dated rows, and not to copyright in any
individual submission, which no citizen was ever asked to reassign. Attribution
is load-bearing rather than decorative here: a figure lifted with no link back
becomes an unsourced claim about a named public office.

### Metadata streams, which looks exactly like a bug

Next 16 appends metadata to `<body>` for clients that run JavaScript and only
blocks in `<head>` for HTML-limited bots. So `curl … | grep '<title>'` returns
the LAYOUT's title and looks precisely like `generateMetadata` being ignored.
Verify with `-A facebookexternalhit`.

### Two steps that need a person

| | |
|---|---|
| **Google Search Console** | Google is not an IndexNow participant and retired its sitemap ping in 2023, so this is the only route. Verify the domain with a DNS TXT record, submit `https://somossha.me/sitemap.xml`, and request indexing on the home page. Nothing in the repository can do this |
| **Bing Webmaster Tools** | optional, since `npm run submit` already reaches Bing. Worth it only for the query reports |

`npm run submit` covers everything that can be automated, and should be run after
a batch of complaints publishes. `-- --url /r/<id>` submits one page, which is
what to use when an office answers and a page's content changes.

## AI, and the line it does not cross

The free tier of every Gemini model states, on Google's own pricing page,
**"Content used to improve our products: Yes"**. So the boundary is not which model,
it is which data.

| | Public documents | Anything a citizen submitted |
|---|---|---|
| What | ministry PDFs, EC lists, citizen charters, the office registry's own names | complaint narratives, evidence photographs, contact details |
| Where | Gemini 3.7 Flash, free tier, from `scripts/` | a model we host ourselves, or nowhere |
| Key | `GEMINI_KEY_PUBLIC_DOCS_ONLY` | never this one |

A ministry's own PDF is already public and training on it costs nobody anything. One line
a reporter wrote about an official who took money from them is the thing `/privacy` makes
a promise about, and sending it to a tier that trains on it would make that page false.

That rule is enforced, not remembered: `scripts/key-guard.mjs` fails the build if the
free-tier key or `scripts/ai.mjs` appears anywhere under `app/`, `lib/` or `components/`,
and it runs inside `npm run verify`. Same instinct as checking i18n for Bangla leaking into
English, and as the overcharge rule living in both Zod and Postgres: the rule that must not
break gets a second enforcement that does not depend on care.

Documents are converted by [anydoc](https://github.com/firecrawl/anydoc) before the model
sees them. Pure Rust, local, no network, no OCR. Text and tables cost a fraction of what the
same page costs as an image, and a rerun feeds the model identical input. A scanned PDF fails
with `NeedsOcr` and `npm run extract` stops rather than reaching for hosted OCR, which would
send the file to a third party.

Model ids are pinned, never `gemini-flash-latest`. Google repoints aliases without notice,
which would change extraction behaviour with no deploy and no commit. Registry ids are pinned
here for the same reason.

Nothing extracted reaches `lib/registry/` automatically. Every run writes JSON to `out/ai/`
for a human to check against the source document first.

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
| `npm run lint` | eslint over the whole tree |
| `npm run verify` | i18n check, AI key guard, **route guard**, plus QR round-trip against an independent decoder |
| `npm run routes` | fails if a route-bearing directory under `app/` is missing from `LANGUAGELESS` in `proxy.ts`. Next 16 renamed `middleware.ts` to `proxy.ts`, and that file rewrites any extensionless path to `/bn<path>`, so a new top-level route answers 404 while being perfectly healthy. That happened four times before this guard existed |
| `npm run funnel` | the campaign funnel and the in-form step counters, read out of `campaign_daily`. Independent counters, not a tracked path |
| `npm run stats [-- --write] [-- --this]` | per-session hours and lines. A session is a conversation, so the clock starts before any code exists to commit; `--write` regenerates `SESSIONS.md`. Reads only timestamps and counts out of a transcript, never message content |
| `npm run submit [-- --url /r/x] [-- --dry]` | ask the search engines to crawl. Posts the sitemap's URLs to IndexNow, which reaches Bing, Yandex, Seznam and Naver with no account. Verifies the key file resolves first, because IndexNow answers 200 and silently discards a submission whose key does not |
| `npm run i18n` | fails if any English string contains Bengali characters |
| `npm run keys` | generate `SOMOSSHA_CONTACT_KEY` and `SOMOSSHA_CONTACT_PEPPER` |
| `npm run guard` | fails if the free-tier AI key or its client reaches `app/`, `lib/` or `components/` |
| `npm run extract -- <file> --profile charter\|upazila\|tender` | a public government document into registry JSON: anydoc converts it locally, then Gemini 3.7 Flash extracts against a fixed schema. `--dry` converts only |
| `npm run audit:offices` | reads the 196-office registry and reports transliteration, bn/en mismatch and missing-acronym problems. Reports only, never edits |
| `npm run eval:search` | the office-search benchmark: 51 queries a citizen would really type, and the office each means. No model, no network. The number every AI change is judged against |
| `npm run fix:aliases` | proposes aliases for failing queries, then keeps only the ones that fix the query and break none of the other 50. `--dry` self-tests the verifier with no API call |
| `npm run held` | reports the names gate has held back from publication, waiting on a human read |
| `npm run eval:names` | the names-gate benchmark. The gate is deliberately tuned to under-catch, so this is the number that says by how much |
| `npm run backfill:severity` | recompute severity across existing rows. Written when every report had ranked zero since the first one was filed |
| `npm run export [-- --contacts] [-- --table <name>]` | every table into `exports/` as CSV, for the operator. No reporter identity unless `--contacts` is given, which decrypts the sealed addresses and writes a file worth deleting afterwards |
| `npm run notice -- --report <id> --to <email> [--days 21] [--dry]` | send one office its right of reply. Mints a single-use token, mails the link, and only then marks the report as notified: that column is the denominator of a public score, so it must never say a letter went out that did not. `--dry` prints the link and writes nothing |
| `npm run notice -- --report <id> --withdraw` | retract a notice. Revokes any outstanding link and clears `reply_requested_at`, so the complaint stops saying a reply was requested and the office goes back to unmeasured instead of scored zero. Refuses once an answer exists: deleting a reply an office actually sent is suppression, not a retraction |
| `npm run flags [-- --all] [-- --report <id>] [-- --uphold <flagId>] [-- --dismiss <flagId>]` | the flag review console. Reads the queue, prints each report's counts against the asymmetric thresholds, and records a decision. A dismissal that takes a reason back under its threshold un-hides the report immediately |
| `npm run flags -- --pulled [-- --kind <categoryId>]` | the archive: every report currently hidden, grouped by kind. Per report it prints which reason tripped it and when, what is still held with it, and the exact `--dismiss` commands that bring it back. Grouped by kind because five reports about one office all pulled on `false_claim` inside a week is the signature of an office organising its own takedowns, and it is invisible unless they can be read side by side |
| `node --env-file=.env.local --experimental-strip-types --import ./scripts/ts-resolve.mjs scripts/send-batch.mjs [--dry] [--limit N]` | the office invitation campaign. One recipient per message, never a bcc list, and idempotent against `outreach/tracker.json`. A message id is the proof of sending: the SDK resolves rather than throws on a rejected send, so a run without this check once recorded 105 offices as contacted after the quota was exhausted. Stops cleanly on a provider 429 without writing a tracker entry, so the office is retried next run |
| `node … scripts/invite.mjs --to <email> --slug <slug>` | the same letter to one office, for a hand-corrected address |
| `node … scripts/press-send.mjs [file…]` | **previews** every unsent pitch to ops@somossha.me. `--send` to actually send, `--list` for what has gone. Preview is the default because the command that shows you a pitch used to be the command that mailed a national newspaper. Idempotent against `press-tracker.json`, so a re-run cannot pitch the same editor twice |
| `node … scripts/targets.mjs [--ready] [--needs] [--channel press]` | who to tell about the site and what has happened to each. Reports only, never sends. Reach is a state per target, not a list of addresses |
| `npm run mp [-- --send] [-- --limit N]` | the parliamentary round, 330 members. The ask is **not** a written question: it is that the member tell their own constituents the platform exists, which is the first ask in this project's history the recipient can grant without holding any authority. Role mailboxes (`speaker@`, `secretary@`, `committee.N@`) are refused, because a letter to a shared secretariat is not a letter to a constituency |
| `npm run dc [-- --send] [-- --limit N]` | the district round, 64 deputy commissioners. Every address came off that district's own `/pages/officers` page rather than a pattern — four legacy spellings (`dcchittagong`, `dccomilla`, `dcjessore`, `dckhagrachari`) survive in the list and are the proof. **NO ADDRESS IS EVER GUESSED** |
| `npm run dj [-- --send] [-- --limit N]` | the district-judge round, the 17 district and sessions judge courts that publish an email on their own `<district>.judiciary.gov.bd` portal. `scripts/dj-scan.mjs` decodes the portals' Cloudflare-obfuscated addresses and scores each candidate for being the court's own address; `scripts/dj-reconcile.mjs` then verifies each pick on the portal and records the page that carries it in `dj-send-list.csv`. The 47 districts that publish no court-level email (Dhaka's portal only lists the generic `support@judiciary.gov.bd`) are excluded, never guessed. Sent 2026-09-17 |
| `npm run ps [-- --send] [-- --list] [-- --limit N] [-- --delay 8]` | the pourashava round, 86 mayors/administrators of 130 portals in the national directory. `scripts/ps-catalog.mjs` builds the 130-entry universe; `scripts/ps-scan.mjs` reads each portal's `/pages/officers` (and the যোগাযোগ contact page) for the প্রশাসক/মেয়র, decoding Cloudflare cfemail and stripping `<wbr>`-split addresses. Qualification is scored: admin 5, executive office 4, general contact 3, junior officer 0 — a deputy or assistant never qualifies. **NO ADDRESS IS EVER GUESSED.** One scanned row was rejected on the send-side address allowlist (`gmail.com | yahoo.com | mopa.gov.bd | lgd.gov.bd`) for sitting on a typosquat domain (`kmfhaque69@gtmail.com`), hence 86 of 87. Preview defaults to ops@; send requires `--send`. The letter merges `{{pourashava_bn}}` and `{{district_bn}}` and aborts before the first send if either is missing |
| `npm run ps:sweep [-- --write]` | **reports ZeptoMail delivery state for the pourashava round**, which the provider's send-only token otherwise hides. Matches VERP bounce notifications (`ops+<uuid>_vt1@bounce-zem.somossha.me`) to tracker messageIds (the same uuid is embedded at `.m1.<uuid>.`), and sender addresses to replies. Read-only by default; `--write` stamps `bouncedAt`/`repliedAt`. Previews/probes never match a tracker row and are ignored |
| `npm run ps:backfill [-- --write]` | re-probe the pourashava round's excluded portals: fetches every `/pages/officers/<slug>` officer page the excluded list links, re-applies qualification. Re-ran 2026-09-20: **0 of 43 qualify** — the links are 404s or the officer card's ইমেইল field is blank. The exclusion list is final until the portals change |
| `npm run check [-- --done <id>] [-- --selftest]` | the daily look at everything: videos and comments, visits by country, reports, mail, live fee pages against `charter.ts`, government fee pages, backups, the GitHub health check. No AI, and it only reads. Answers OK, NEEDS YOU or COULD NOT CHECK. Runs by itself at 08:30 (launchd `me.somossha.dailycheck`). Needs Python 3 with Playwright. The report quotes commenters, so it is written to `~/.somossha/daily/` and never here |
| `npm run seo` | asks every URL in the sitemap whether it names itself as canonical |
| `npm run watch:sources` | fingerprint every fee source in `lib/registry/charter.ts` — each page's taka amounts, percentage rates, PDF/notice links, date strings and rich-text body hash (decoding `<rt-renderer encoded-content>` blocks, and reading passport fees from the portal's JSON API behind its SPA shell), diffed against `outreach/source-watch.json`. A difference means the authority updated its own page, which is exactly when the fee figures need re-checking (the sources are official, and we re-fetch them rather than assume). `--only-changed` prints just the deviations. A page that answers with neither an amount, a rate, body text nor a notice of its own (such as a bare script redirect) is reported as unreadable, never as unchanged |
| `node scripts/deploy-worker.mjs [--dry]` | upload the Cloudflare inbound-email worker. **`git push` does not do this**: Vercel and Cloudflare are separate deploys and drifted apart within a day once |
| `bash scripts/backup.sh [--list] [--verify]` | encrypted nightly backup of the database and the three directories that exist in only one place. Runs at 03:10 under launchd. `--verify` proves the newest archive decrypts and unpacks, because a backup nobody can restore is not a backup |
| `bash scripts/rotate.sh` | rotate the app secrets. It exists because these rotate, which is the reason the deploy does not keep a Vercel token in GitHub |
| `node scripts/en-scan.mjs` | fetch the live English pages, flag rendered Bangla |
| `node --import scripts/ts-resolve.mjs --experimental-strip-types scripts/evidence-check.mjs [id]` | prove the watermark on the LIVE runtime: downloads the newest stored evidence image and compares its mark against a local Noto Sans reference (see `ARCHITECTURE.md`) |

## Database

Migrations in `supabase/migrations/`, applied in order.

- `0001` original table, `0002` grant hardening
- `0003` broadened schema: registries, three ledgers, contact columns, aggregate
  views, **column-level** grants
- `0004` suggestions, `0005` rate limits, `0006` evidence and corroboration
- `0007` petitions and the victim count, `0008` suggestion attachments
- `0009` petitions inherit support from their source report
- `0010`–`0011` publish-then-verify: flags, thresholds, the circuit-breaker
  trigger, and every policy/view retargeted from `state <> 'unverified'` to an
  explicit list of counting states
- `0012`–`0013` the public flag inventory (owner-run views, content columns omitted)
- `0014` **the service grid**: `service_result` and `service_cost` split apart from
  the old conflated `outcome`, `charter_days`, the `service_logs` denominator
  table, and the `service_ledger` union with its aggregate views
- `0015` service outcome carried through `ranked_reports` so the feed can show it
- `0016` `service_grid`, the occupied cells of the 4x5 matrix
- `0017` **hours become the unit of time** (eight to a working day, `days_counted`
  left untouched beside it so nothing published moves), and `abuse` as its own
  column rather than a category
- `0018` **where the hours went**: `travel_hours` and `wait_hours` as PARTS of
  `hours_lost` with a CHECK refusing parts that exceed the whole, plus
  `leave_days` counted deliberately outside the hours total. `district_totals`
  gains hours so `/explore` stops printing days it does not have
- `0019` **the right of reply**: `reply_requested_at`, `reply_deadline`,
  `replied_at`, `reply_body` and `reply_designation` on `reports`, granted to
  anon because all five are public facts; `reply_tokens` for the bearer token,
  with no grant and no policy so PostgREST cannot see it at all. Also fixes the
  flag circuit breaker, which restored a hidden report to `documented`
  unconditionally and so erased `replied`, and rebuilds `office_totals` around
  `notices_sent` rather than report count
- `0020` **traffic**: `visits`, a daily-bucketed unique-visitor count keyed by
  an HMAC of the address under a pepper that rotates at midnight, no IP stored
- `0021` **the admin portal**: `admin_challenges` and `admin_sessions` for the
  two-inbox sign-in (same no-grant, no-policy shape as `reply_tokens`), and
  `hourly_hits`, a bare per-hour counter with no hash and no visitor identity
  at all for the dashboard's last-24h traffic figure

- `0022` **an identity a client can choose is not an identity**: anon loses
  `insert` on `flags`, `corroborations` and `petition_signatures`, because the
  grant let a caller forge the very hash the takedown counts. The three server
  actions now insert under the service role, and the conditions those dropped
  policies were also asserting are carried into the actions verbatim. Plus a
  before-insert throttle on `reports`, since RLS constrains the shape of a row
  and never how many arrive
- `0023` **the site can hear back**: `mail_events` for delivery events pushed by
  both providers, `mail_inbound` for replies. Both RLS-on with no policy, which
  is deny-everything for anon, plus explicit revokes against a future blanket
  grant
- `0024` the retry-dedupe index gains the recipient, since ZeptoMail reports one
  entry per affected address and two bounces on one message shared a key
- `0025` `forwarded` and `forward_error` on `mail_inbound`: whether the mailbox
  copy actually went. Three-valued, and null is not "no"
- `0026` `kind` on `mail_inbound`. Decides only whether the mailbox gets a copy;
  every kind is still recorded
- `0027` mail the site sends to itself, marked as such so the heartbeat does not
  read its own message as an unanswered reply
- `0028` **campaign attribution**: `campaign_daily`, a `(day, src, step)` counter
  reached from `?src=` held in sessionStorage. It carries **no visitor identity
  at all** — the steps are independent counters, never a per-person trail — so a
  funnel here is a ratio between totals and not a path anyone walked. Read with
  `npm run funnel`. It cannot be applied backwards, which is why the first 3,197
  letters are untraceable forever
- `0029` **per-step form counters**: the same table gains a step per panel of the
  report wizard, so "they left at the first question" and "the upload step loses
  everyone" stop being indistinguishable. `sendBeacon` to `/step`, once per tab
- `0030`–`0033` a **US surface** (second geography, own taxonomy, own report
  form). Built in session 34, **removed in session 35**, and — the part that
  matters operationally — **never applied to production at any point**. The live
  database never held a US view, column or grant. They stay in the ledger
  because a ledger records what happened; nothing reads them.
- `0034` **drops the US surface's database objects**: the seven `_us` views, the
  `county_id` column, its index, and the anon column grants `0033` added. Every
  statement is `if exists`, so it is a **no-op against production** (there is
  nothing there to drop) and a cleanup against a database rebuilt from the
  ledger — correct on both, and it needs no operator step. `reports.country` and
  the `where country = 'bd'` guard on the eight BD views both **stay**; the
  migration header says why
- `0035` teaches the campaign counter the step `quick`. Opens of the short form
  were dropped silently before it. Applied 2026-12-23
- `0036` closes `traffic_daily` to the public key. Only the dashboard and
  `scripts/traffic.mjs` read it, both with the service role. Applied 2026-12-23

Adding a view is not enough on its own: PostgREST caches the schema, and a fresh
view 404s with `PGRST205` until `notify pgrst, 'reload schema'` runs.

**Never run `supabase db push` against this project.** `supabase migration list`
reports `remote: ""` for every migration: the remote has no migration history,
because every migration to date was applied by hand. A push would replay all of
them against a database that already holds those objects. Apply one migration at
a time with `psql` against the pooler URL, and verify the result from the
catalog rather than assuming it:

```bash
PGPASSWORD="$(cat ~/.somossha/supabase_db_pass)" \
  psql "$(cat supabase/.temp/pooler-url)" -f supabase/migrations/00XX_name.sql
```

The pooler URL carries no password, which is why `PGPASSWORD` is separate.

## Deploy

**There are two deploy paths and only one of them is git.** A push to `main`
deploys the site to Vercel. It does **nothing** to Cloudflare, which runs its
own uploaded copy of the inbound email worker:

```bash
node scripts/deploy-worker.mjs --dry   # what would be sent
node scripts/deploy-worker.mjs         # upload
```

Those two drifted apart within a day once, and the gap was invisible. Do not
paste the worker into the Cloudflare dashboard editor; a select-all once swept
prose in with the code and the upload was rejected with a SyntaxError.

**A push to `main` is a deploy.** The Vercel project is connected to
the GitHub repository with `main` as its production branch, so every push
builds and releases on Vercel's own trigger. Nothing to remember, and no Vercel
token sitting in GitHub secrets going stale. This replaced the CLI-driven deploy
in `29e817e`; earlier docs saying *a push is not a deploy* are out of date.

`.github/workflows/checks.yml` runs the checks Vercel's build does not. Vercel
runs `next build` and nothing else, which catches a type error and is blind to
i18n key parity, the AI key guard and the QR round-trip. It **gates nothing on
purpose**: it runs in parallel with the release and puts a red check on the
commit rather than holding it. Making it a gate would mean routing the deploy
back through GitHub, which means a Vercel token in two places that both rotate,
and `scripts/rotate.sh` exists because these rotate.

Confirm a release rather than assuming it:

```bash
TOKEN=$(grep -E '^VERCEL_TOKEN=' ~/.somossha/credentials.env | cut -d= -f2-)
curl -s -H "Authorization: Bearer $TOKEN" \
  'https://api.vercel.com/v6/deployments?projectId=prj_lYoS8P02vBYWaeQAJMag53rPGHGt&teamId=team_QORllSTtzyLywAqMAsWVoZdX&limit=1&target=production'
```

The `state` should read `READY` and `meta.githubCommitSha` should be the commit
you pushed. Hard-refresh before judging anything by eye: the browser holds the
old HTML and chunks, and this has cost time before.

A manual release is also possible, and as of 2026-09-11 it is the shorter path.
**Check the account first**, because the ambient `vercel` CLI auth on this
machine belongs to another project and deploying Somossha under it would breach
the firewall:

```bash
vercel whoami --token="$(cat ~/.somossha/vercel_token)"   # must print somossha-me
vercel --prod --yes --token="$(cat ~/.somossha/vercel_token)"
```

That runs from the repository directory and succeeds. An older note here said it
returns `BLOCKED` on the Vercel git author and needed a `.git`-free copy; that
is no longer true, and the `rsync` dance below is kept only as the fallback if
the block ever returns:

```bash
S=/tmp/somossha-deploy && rm -rf "$S" && mkdir -p "$S" && \
rsync -a --exclude '.git' --exclude 'node_modules' --exclude '.next' \
      --exclude '.vercel' --exclude '.env*' ~/Projects/somossha-web/ "$S"/ && \
mkdir -p "$S/.vercel" && cp ~/Projects/somossha-web/.vercel/project.json "$S/.vercel/" && \
cd "$S" && npx vercel deploy --prod --yes \
  --token "$(grep -E '^VERCEL_TOKEN=' ~/.somossha/credentials.env | cut -d= -f2-)"
```

Success is a line reading `▲ Aliased https://somossha.me`. The CLI is not
logged in on this machine, so the token is what authorises the deploy; without it
the CLI reports `The specified scope does not exist`, which reads like a wrong
`--scope` and is not.

## Repository

`github.com/AkramSid/somossha.me`, **public**, MIT licensed. It was private until
December 2026. The operator decided on 2026-12-23 that it stays public. The
old address, `AkramSid/somossha-web`, still
redirects, and local clones may still use it.

Public means every commit is published the moment it is pushed. No credentials,
no commenter's words, no outreach lists, nothing about the operator.

## How moderation works

**Publish-then-verify.** A report goes live the moment it is filed. There is no
reviewer, and a queue nobody staffs does not protect anyone: it just guarantees
the counter reads zero forever.

The control is layered instead:

| Layer | What it does |
|---|---|
| Automated, pre-publication | magic-byte sniffing, forced re-encode, EXIF stripped, rate limits |
| Crowd | corroborate / dispute |
| Flags | one click plus evidence, public, reason on the record |
| Circuit breaker | a database trigger pulls the report when a reason crosses its threshold |
| `/flagged` | public list of what was pulled and why |

Thresholds are **asymmetric on purpose**: `names_person` and `shows_face` trip at
**2**, because those are the operator's legal exposure and a wrong takedown is
reversible. `false_claim` needs **5 plus a written explanation**, because a low bar
there hands anyone with two devices a delete button for reports about their own office.

## Content rules, not style preferences

These follow from Cyber Security Ordinance 2025 exposure, which sits on the
**operator**, not the poster. Anonymising the submitter does not protect the
person running the site.

- **No personal names** in any public post. Role plus office only.
- **No faces** in uploaded photos. Evidence artifacts only.
- **Right of reply belongs to the office**, never the individual.
- Enforcement is the flag circuit breaker, not a gatekeeper.

## Docs

- `CHANGELOG.md`, what each session changed and why it mattered, newest first
- `TODO.md`, what is not done, ordered by what it costs to leave undone
- `docs/AUTOPILOT.md`, the mail pipeline, backups, and what runs unattended

- `ARCHITECTURE.md`: registries, ledgers, ranking, search, QR, i18n, security
- `SESSION_CONTEXT.md`: the handoff. State, decisions, next steps, what is
  unproven, what is waiting on the operator, and the gotchas that cost time.
  Read it before changing anything
- `SESSIONS.md`: per-session hours, commits and lines. Generated by
  `npm run stats -- --write`, committed so the figures survive transcript pruning
- `SECURITY.md`: threat model, audit findings, what is still open
- `~/Projects/obsidian-vault/Somossha/`: strategy, competitive read, DNS records
