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

## Two deploy paths

`git push` deploys the site to Vercel. It does **nothing** to Cloudflare, which
runs its own copy of `workers/inbound-email.js`:

```bash
node scripts/deploy-worker.mjs
```
