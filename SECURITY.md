# Security review, 2026-08-26 (updated: publish-then-verify)

Audit of the deployed platform, the fixes applied, and what is still open.
Findings are ordered by how much damage they could actually do to a reporter.

## Threat model

Not a generic web app. The people using this site are accusing government
officials in Bangladesh, under a Cyber Security Ordinance that puts liability on
the operator. Two harms dominate everything else:

1. **Deanonymising a reporter.** Worse than downtime, worse than defacement, and
   not recoverable once it happens.
2. **Discrediting the ledger.** A single fabricated figure that gets published
   ends the project's usefulness permanently.

Availability matters, but it is third.

## Findings and status

| # | Finding | Severity | Status |
|---|---|---|---|
| 1 | `/track` was an unlimited email-confirmation oracle | **High** | Fixed |
| 2 | No rate limiting on any server action | **High** | Fixed |
| 3 | No security headers at all (CSP, XFO, nosniff, referrer) | **High** | Fixed |
| 4 | Uploaded images would carry EXIF GPS | **High** | Fixed by design before launch |
| 5 | Corroboration counts never synced (statement-level trigger) | Medium | Fixed |
| 6 | `Referrer-Policy` absent, report URLs leaked on outbound clicks | Medium | Fixed |
| 7 | HSTS lacked `includeSubDomains` | Medium | Fixed |
| 8 | `x-powered-by` advertised the framework | Low | Fixed |
| 9 | PDF metadata cannot be stripped | Medium | Open, mitigated |
| 10 | CSP allows `'unsafe-inline'` for scripts | Low | Accepted, documented |
| 11 | No face detection on uploads | Medium | Open, mitigated |

### 1. The oracle (the one that mattered)

`/track` takes a report id and an email and says whether that email filed that
report. Unlimited, that is a machine for confirming who reported a given office:
feed it a leaked address list and it answers one at a time.

The cryptography was never the weakness. `contact_hash` is a peppered HMAC and
cannot be reversed; the flaw was that the *comparison* was free to run. Fixed
with a rate limit checked before any database access: 12 attempts per 10 minutes.

### 2, 3, 6, 7, 8. Perimeter

Rate limiting on every server action, keyed by an HMAC of the client address
under a **daily-rotating pepper**. The raw address never reaches the database and
yesterday's key cannot be recomputed. It fails **open**: a broken limiter must
not lock out real reporters.

Full header set now served: CSP, HSTS with subdomains and preload, `nosniff`,
`X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, Permissions-Policy
denying camera/mic/geolocation, COOP and CORP. `no-referrer` matters specifically
here: without it, clicking a government link from a report page hands that site
the report URL.

### 4. EXIF

Every uploaded image is decoded and re-encoded rather than stored as received.
That drops EXIF, ICC and XMP, and destroys any polyglot payload hidden in the
container. Verified against a test JPEG carrying GPS coordinates and a camera
model: both gone from the output. Re-encoding is the security control; the
compression is a side benefit.

### 5. The trigger

Corroboration counts were wired with `FOR EACH STATEMENT`, which has no `NEW` or
`OLD` record, so the report id resolved to NULL and counts silently stayed at
zero. Found by the end-to-end test, not by reading the code. Now `FOR EACH ROW`,
and it recomputes rather than increments so moderation deletions cannot drift it.

## Open, with mitigations

**PDF metadata.** `sharp` cannot rewrite a PDF, so a document's author field
survives upload. Mitigated by every piece of evidence landing in state `pending`:
nothing reaches a reader without human review, and the reviewer's job includes
this. Proper fix is a PDF sanitiser in the pipeline.

**Face detection.** The content rules forbid publishing faces. Enforcement is
currently the human review step. Automated rejection needs a model, and a
false negative here publishes someone's face.

**CSP `'unsafe-inline'` for scripts.** Next's App Router injects inline bootstrap
scripts. The strict alternative is a per-request nonce from middleware, which
forces every page dynamic and forfeits the ISR caching that keeps the site up
under load. Accepted because the pages are server-rendered text with no
user-supplied HTML, and React escapes output. Upgrade path is documented in
`next.config.ts`.

## Verified live

Against the deployed anonymous key:

| Attempt | Result |
|---|---|
| `select=*` on reports | 401 |
| read `contact_hash` / `contact_sealed` | 401 |
| read evidence `path` (a storage capability) | 401 |
| read `voter_hash` / `signer_hash` | 401 |
| insert report pre-reviewed / pre-ranked / pre-endorsed | 401 |
| create petition already `submitted` | 401 |
| unreviewed report or pending evidence | invisible |
| unsigned storage URL | 400 |
| signed storage URL | 200, expires |
| second vote from the same voter | 409 |
| legacy Supabase JWT (pre-rotation) | 401, disabled |

## On "prevent copying"

Not implemented, deliberately. Client-side copy blocking is defeated by View
Source, curl, or a phone camera, and it breaks screen readers. It also fights the
product: a public accountability ledger is *for* being quoted by journalists and
lawyers.

The defensible version of that goal is **provenance, not prevention**, and it is
built:

- every evidence image carries a burned-in `somossha.me / <report id>` watermark
- the SHA-256 of the served bytes is published beside each file, so an altered
  copy is provably not ours
- each report and petition carries a QR pointing at the live record
- the private bucket means there is no stable URL to scrape in the first place

Say the word if a deterrent layer is wanted anyway, and it can be added, but it
should be understood as friction rather than a control.


---

# Addendum: publish-then-verify, and the second audit

## The moderation model changed

Pre-publish review was removed. It assumed a reviewer, and there is none: a queue
nobody staffs does not protect anyone, it guarantees the counter reads zero
forever. But that step was also the **editorial diligence defence**, so the
control moved rather than disappearing.

| Layer | What it does |
|---|---|
| Automated gates, pre-publication | magic-byte sniffing, forced re-encode, EXIF stripped, rate limits |
| Crowd verification | corroborate / dispute, already built |
| One-click flags with evidence | public, reason on the record |
| **Circuit breaker** | a database trigger pulls a report the moment any reason crosses its threshold |
| Public inventory | `/flagged` lists what was pulled and why |

**Thresholds are deliberately asymmetric.** `names_person` and `shows_face` trip
at **2**, because those are the operator's legal exposure and being wrong costs a
reversible takedown. `false_claim` needs **5** and a written explanation, because
a low bar there hands anyone with two devices a delete button for reports about
their own office.

The trigger **recomputes** rather than increments, so a withdrawn flag cannot
leave a report hidden on a count that no longer exists. Verified: dropping below
threshold restores the report and it starts counting again.

## Two bugs found by testing, not by reading

**`flag_counts` returned 401 for everyone.** It aggregates `count(distinct
flagger_hash)`, and anon correctly has no column grant on `flagger_hash`. A
`security_invoker` view cannot read what its invoker cannot. Fixed by running it
as the owner, which is the right boundary rather than a workaround: the view
exists precisely to turn a column nobody may read into a number everybody may.

**`hidden_reports` returned an empty list forever.** Also `security_invoker`, so
it ran as anon, whose SELECT policy excludes hidden rows. The one view whose whole
job is to show hidden reports could not see them. Now runs as owner, and the view
itself is the access control: **subject and narrative are omitted**, because
republishing the text of a report pulled for naming a person would defeat the
takedown on the page explaining the takedown.

## Second audit: results

27 adversarial checks against the deployed anonymous key. All pass.

| Surface | Result |
|---|---|
| UPDATE / DELETE a report | denied |
| insert with `state='hidden'` (pre-empt the breaker) | denied |
| `select=*`, `contact_hash`, `contact_sealed` | denied |
| `flagger_hash`, `voter_hash`, `signer_hash` | denied |
| evidence `path` / `thumb_path` (storage capabilities) | denied |
| set `upheld` on a flag insert (self-clearing) | denied |
| UPDATE or DELETE a flag (un-hide itself) | denied |
| flag twice for the same reason | 409 |
| `false_claim` with no explanation | 400 |
| flag a report that does not exist | denied |
| `hidden_reports.subject` / `.narrative` | column absent |
| `rate_limits`, `suggestions` queue | denied |
| call `rl_hit` directly | denied |
| SQL injection payloads | 403 at the WAF; encoded variant returns `[]`; tables intact |
| dependency vulnerabilities | 0 |
| secrets in the client bundle | none (see note) |
| security headers | 8 present, `x-powered-by` absent |

**Note on the bundle scan.** `sb_secret_` matches in the JS, and it is *not* a
leak: it is supabase-js's own format check, `e.startsWith("sb_secret_")`. The live
service-role key appears zero times. Recording it because the next person to run
this scan will see the same hit and should not have to re-derive that.

## Copy protection: implemented, with its limits stated

Client-side copy discouragement is now active: selection suppressed, context menu
and copy/cut blocked, image drag blocked, Ctrl/Cmd+C/X/A/S intercepted.

**It is friction, not a control.** View Source, curl, reader mode, or a phone
camera defeat it in seconds, and anything the server sends can be read. It is
documented here so nobody later mistakes it for a security boundary.

Three exemptions, all load-bearing:

- **Form fields stay selectable.** Blocking copy in a textarea would stop a
  reporter drafting elsewhere and pasting in, or copying their own report id off
  the confirmation screen.
- **`/print` routes are exempt entirely**, and printing is never blocked anywhere.
  The evidence PDF is produced by the browser's print engine.
- Selection is suppressed by CSS rather than by cancelling `selectstart`, so
  screen readers are unaffected: they do not use the selection API.

The real protections remain provenance, not prevention: evidence watermarks, the
published SHA-256 of the served bytes, the QR verification trail, and a private
bucket with per-request signed URLs.

## Operational finding: the nameserver fingerprint

Not a code defect, and the most serious item in this document.

`somossha.me` and an unrelated project resolve to the **same Cloudflare nameserver pair**
(`alberto` / `michelle`). Cloudflare assigns those per ACCOUNT, not per zone, so
the pair is a public fingerprint linking every domain in the account.

WHOIS privacy is working correctly (Withheld for Privacy, Reykjavik proxy,
registrant redacted). It does not matter: anyone can read the nameservers from
WHOIS or `dig NS`, query a reverse-NS dataset for other domains using the same
pair, and arrive at the real-name entity.

The fix is a separate Cloudflare account for this zone, which yields a different
pair. Nothing in the codebase can compensate for it.
