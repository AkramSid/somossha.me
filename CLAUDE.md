@AGENTS.md

# somossha.me

## Memory

Persistent notes for this project live in **`~/second-brain/somossha/`**, not in
this repository. Read `~/second-brain/somossha/index.md` first.

It holds what the code cannot: facts about the hosting accounts, the outreach
campaigns, the decisions behind the awkward parts, and the traps that have cost
real hours. The repository documents itself; `docs/AUTOPILOT.md` covers the
running systems.

**This project is standalone.** `~/second-brain/wiki/` is a different project's
brain. No names, addresses, accounts or data cross between them in either
direction.

## Secrets

Every credential lives in `~/.somossha/`, mode 600. **Never** in this repository,
in the wiki, or in a commit message: a credential in git is a credential to
rotate, and this repo being private does not change that. `Credentials.md` in
the wiki lists them by path and never by value.

The operator's personal name and personal addresses do not appear in outreach,
in the product, or in anything this project publishes. `~/.somossha/forward_to`
holds the forwarding address; the code reads it.

The ambient `supabase` and `vercel` CLI auth in this shell belongs to another
project. Read from `~/.somossha/*` instead.

## Nothing custom goes out unreviewed

**Every custom email is previewed to `ops@somossha.me` first and sent only
after the operator confirms.** Not a convention to remember: the tooling
defaults to preview and requires an explicit `--send`, so the safe thing is
what happens when you run the command and the irreversible thing costs a flag.

```bash
npm run press                # preview every unsent pitch to ops@
npm run press -- --list      # what has gone, and when
npm run press -- --send      # only after the previews are read
```

Through npm, never `node scripts/press-send.mjs`. Anything reaching `lib/`
needs the ts-resolve loader the npm script carries, because the modules there
import each other without file extensions. Run bare it dies on module
resolution before it previews anything. Same for `send-batch.mjs`,
`baira-send.mjs`, `invite.mjs` and `evidence-check.mjs`.

A preview is the real message through the same code path, with only the
envelope changed and the true recipient printed at the top. Reviewing a
description of an email and then shipping a different one is worse than not
reviewing at all.

This applies to anything new that sends. Build it preview-first.

## Outreach house style

Every letter this project sends to press, ministries or civil society:

- **"we", never "I".** The letters represent somossha.me, not a person.
- **No personal name and no family.** Sign `Somossha.me Associates`.
- **No em dash.** It invites the long qualifying aside, which is the sentence
  an editor stops reading. A comma or a full stop forces the shorter claim.
- **Never plain hard-wrapped text.** Paragraphs reflow so the recipient's
  client wraps to their window, not to a 72-column ghost.
- **The name is two-tone**: `somossha` in ink, `.me` in brand orange.
- **Close with `Sincerely,` then `somossha.me Associates`, and nothing after
  it.** No contact footer. Bangla letters close `বিনীত,`.
- **No attachment.** An attachment from an unknown sender is the strongest
  spam signal a cold message can carry; the letter carries the argument.
- **"free of cost", never "a free".**
- No filler lines.

Drafts in `~/second-brain/raw/Somossha Outreach/` own the words.
`lib/email/pitch.ts` owns the paper.

## "Check everything"

When the operator says this, run `npm run check` and work from its report. It
takes about half a minute, uses no AI, and only reads: videos and comments,
visits by country, reports, email, live fee pages against `charter.ts`, the
government fee pages, TikTok, backups, and the GitHub health check. The same script
runs by itself every morning at 08:30 (`me.somossha.dailycheck`).

- Never report COULD NOT CHECK as fine or as zero.
- The script never replies to anyone. Each reply is written for that person,
  from a checked source, one per thread. YouTube removes comments that carry
  our web address, so point to the link on the channel page.
- A changed government page stays open until someone reads it against our fee
  and closes it with `npm run check -- --done <id>`.
- The report quotes commenters. It stays in `~/.somossha/daily/`, never here.

## Two deploy paths

`git push` deploys the site to Vercel. It does **nothing** to Cloudflare, which
runs its own copy of `workers/inbound-email.js`:

```bash
node scripts/deploy-worker.mjs
```
