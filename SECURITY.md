# Security review, 2026-08-26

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
