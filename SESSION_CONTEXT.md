# Session handoff: 2026-12-30 (session 40)

**The goal is real people in Bangladesh using the site. We are not there.** The
daily check counted 12 visits from Bangladesh in 7 days, and the site still has
one report, from 27 August. YouTube had 7 subscribers on 30 December.

**This repository is public.** Commenters' names and anything about the operator
stay out of this file. That detail is in `~/second-brain/somossha/Outreach.md`.
The previous handoff is `docs/handoffs/SESSION_CONTEXT_39.md`.

## 1. First thing to do

1. `npm run check`.
2. Re-read the child marriage law quotes once bdlaws.minlaw.gov.bd answers:
   `cd tools && python3 rights.py check child-marriage` in
   `~/second-brain/raw/Somossha Outreach/video/`. The video was scheduled for
   30 December 22:00 New York time **without** this check. If a quote is gone,
   set `nOJ6SWRAt-A` to Private and tell the operator.

## 2. What got done on 30 December

The work was split between an OpenCode run (the check) and Claude Code (the
uploads and the reply).

- **Uploaded, do not upload again:** khatian cartoon `IcWtH81YAe4` (public, the
  1440p copy), `licence-card` `oB1lWtPnOAA` (public), `child-marriage`
  `nOJ6SWRAt-A` (scheduled, added to `scheduled` in
  `~/.somossha/daily/config.json`). YouTube's checks found no issues on any.
- **Answered** the one comment that was waiting, about a late express passport.
  It showed in the signed-out read. The draft left by the OpenCode run was wrong
  (it quoted 15 working days for an express application) and was not posted.
- **Commit `8038a02`** (OpenCode run): trade licence renewal is 2 working days,
  not 3. `watch-sources.mjs` now reads the JavaScript pages. `daily-check.py`
  reads comment threads in full.
- Read the Dhaka North holding tax page, flagged as changed, against our entry:
  12%, 23%, 90 days, 7 days' notice, updated 29 April 2025. All match. Closed.
- `ARCHITECTURE.md`: the fee watcher section was out of date.

## 3. Current state

| | |
|---|---|
| Site | Live. The daily check opened 12 pages and every fee matched `charter.ts`. |
| YouTube | 21 public, 1 scheduled, 1 private (the old 1,500 police video). Most viewed: wages deadline 1,060, back pay 1,043, maternity 977. |
| TikTok | 4 views in total. Cause unknown. Paused. |
| Comments | Nobody waiting on our own videos. One person on another channel's video cannot be answered: two replies did not stay up. |
| Daily check | 3 items on 30 December: a "test" email from 11 September, the comment above, and the khatian amounts below. |

**The khatian flag is a false alarm.** The check says the video has "40, 2000
taka", which are not on our fee page. 2,000 is what the broker asks in the
story. 40 is the postal charge on
`https://land.gov.bd/vumisheba-fee?lang=bn`, read 30 December.

## 4. Waiting on the operator

- **Fix the khatian false alarm?** It will show every day until `daily-check.py`
  learns to accept those two amounts for that video.
- **Mark the 11 September "test" email handled?**
- **One account question** about TikTok, written up in the wiki.
- **Is police clearance 1,500 or 1,725 taka?** Still open. The OpenCode run
  closed the watcher's item for the police portal, but nothing in its output
  shows the portal stating 1,725, and `https://pcc.police.gov.bd/` returns an
  empty shell to a script. Our page and videos say 1,725, as Prothom Alo
  reported on 20 December. Helpdesk: 01320001824, Sunday to Thursday, 09:00 to
  17:00 Dhaka.
- **TikTok Account status.** In the app: Settings and privacy, Account, Account
  status, then a screenshot.
- **Two Reddit comments still show the old 2,542 taka licence fee.** The correct
  text is in `~/second-brain/raw/Somossha Outreach/SPREAD-KIT-2026-12-23.txt`.
- **Which Google account set up Search Console?**
- **Facebook groups, yes or no?** No page (decided). A group post shows a real
  person's name, so it is the operator's call.
- **The copyright line in `LICENSE`**: keep it, or change it to `somossha.me`?

## 5. Decisions, so they are not reopened

- **The repository stays public** (operator, 23 December).
- **No Facebook page.** Every video has soft sound and is 4K (operator). The
  khatian cartoon is up at 1440p because the upload tool stops at 10 MB. Its 4K
  master stays off the channel: a second copy would be a duplicate.
- **No bulk comments.** Declined, because YouTube had already removed both of
  our link comments. A few a day, each written for that person, always saying
  the site is ours.
- **No bought subscribers.**
- **TikTok is paused**, because more videos do not fix 0 views.
- **Videos go out spaced apart.** A guess about views, not proof. On 30 December
  two went public minutes apart, because both slots had been missed.
- **The rent advance video gives both rules**: one month in the 1991 law, one to
  three in Dhaka North's January 2026 guideline, cited to a news report.
- **The daily check never replies to anyone.**
- **No duplicate videos: one video per topic** (operator, 27 December).
- **Cartoon Shorts are the style from here** (operator, 27 December).
- **No paid image or video tool.** The cartoons are drawn in code.

**Never post:** `story/ep1-namjari-1170-v2.mp4` (land mutation is already live),
`batch-2026-12-23/khatian-map.mp4` (the cartoon replaces it),
`newborn-papers.mp4`, `police-papers.mp4`, or anything in `superseded/`.
**Hold** `police-papers-full.mp4` until the police fee is settled.

## 6. Next steps, in order

1. Section 1.
2. Answer anyone waiting. Read the whole thread first, and look at each reply
   signed out.
3. From 2 January, compare the cartoon's "swiped away" figure in Studio with the
   73.7% of the text slides. If clearly lower, make the next ones as cartoons.
4. The other waiting fee videos, listed in
   `~/second-brain/raw/Somossha Outreach/YOUTUBE-LEFT-2026-12-24.txt`. Lost
   driving licence (992) and a name correction on a birth certificate (50) are
   good stories. `driving-professional` shares the 2,487 renewal fee with a live
   video, so change it first.
5. TikTok, once the Account status is known.
6. Longer videos with a clickable link, once YouTube allows links.

`TODO.md` has the rest. The form that nobody finishes is still the biggest
product problem.

## 7. Gotchas

**Studio uploads from Claude in Chrome**

- `https://studio.youtube.com/channel/<id>/videos/upload?d=ud` opens the upload
  box. Find the hidden file input afresh for every video.
- **Files must be under 10 MB in all.** The cartoon master is 308 MB, so use the
  `-upload.mp4` copy.
- On the last step **Public is already selected**. To schedule, open the
  Schedule section before pressing anything. "Local Time" is New York.
- After typing, read the title and description back from the page.

**Comments**

- A reply can show under our account and be missing for everyone else. Do not
  retry the person still waiting on another channel.
- YouTube removes comments that carry our web address. Point to the channel
  page. Links in Shorts are not clickable.
- Add every video of someone else's where we comment to `replied_on` in
  `~/.somossha/daily/config.json`.

**Sources**

- **bdlaws.minlaw.gov.bd reset every connection on 30 December**, from this Mac
  and from outside. It also mixes two encodings of য় and ড় and two full stops,
  so normalise to NFC before comparing.
- **bsp.brta.gov.bd is closed 22:00 to 08:00 Dhaka** (11:00 to 21:00 New York),
  and `rights.py check` reports `licence-card` missing then.
- The passport hotline 16445 is listed on `https://dip.gov.bd`.
- The fee watcher can report a change where the figures are the same. Read the
  page, then `npm run check -- --done <id>`.
- Reddit is blocked to the browser tool and to scripts. Do not work around it.

**This Mac and this repository**

- `rm` is denied to the assistant, so move files instead.
- `git push` prints "This repository moved". It still goes through.
- Pushing deploys the site, not the Cloudflare worker
  (`node scripts/deploy-worker.mjs`).
- Credentials are in `~/.somossha/`, mode 600. The shell's own `vercel` and
  `supabase` logins belong to another project.
- Homebrew `ffmpeg` is broken (missing `libx265`). There is no `timeout`.
- Video tools: `~/second-brain/raw/Somossha Outreach/video/work/`. To remake:
  `rights.py draw 0` to `3`, then `rights.py encode <name>`. Encode skips a file
  that exists, so move the old one to `superseded/` first.
- Reading many YouTube pages at once times out. A timeout is not zero comments.

**Closing a session:** commit the handoff, tag it `session-N`, run
`npm run stats -- --write`, commit `SESSIONS.md`, push `main` and the tag. The
ledger only counts Claude Code conversations that worked in this repository.

## Pickup command

```bash
cd ~/Projects/somossha-web && git pull && npm run check && claude "Read SESSION_CONTEXT.md and carry on from section 1"
```
