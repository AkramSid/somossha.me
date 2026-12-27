# Session handoff: 2026-12-23 to 12-24 (sessions 37 and 38)

**The goal is real people in Bangladesh using the site. We are not there.** In 7
days the site recorded 0 visits from Bangladesh. YouTube has 6 subscribers and
two videos that did well. Ten new videos are scheduled, two are left to upload.

**This repository is public.** Commenters' names and anything about the operator
stay out of this file. That detail is in `~/second-brain/somossha/Outreach.md`.
The previous handoff is `docs/handoffs/SESSION_CONTEXT_36.md`.

## 1. First thing to do

**Update, 27 December. Ten of the 12 videos are on YouTube and scheduled. Do not
upload them again.** Two are left: `licence-card` and `child-marriage`. YouTube
stopped at "Daily upload limit reached" after ten, at about 18:05 EST.

Scheduled, New York time: 27 Dec 22:00 `shop-overcharge`. 28 Dec 02:00
`wages-late`, 07:00 `overtime`, 10:00 `legal-aid`, 22:00 `short-weight`. 29 Dec
02:00 `job-ended`, 07:00 `rent-advance`, 10:00 `maternity`, 22:00 `paid-leave`.
30 Dec 02:00 `rent-receipt`. All ten are in `scheduled` in the daily check config.

**After 21:00 EST on 28 December, upload the last two:**

1. `cd ~/second-brain/raw/"Somossha Outreach"/video/tools && python3 rights.py check`
   It must end `missing: 0`. On 27 December 11 of 12 passed. `licence-card`
   failed only because BRTA's service portal is closed from 22:00 to 08:00 in
   Dhaka (11:00 to 21:00 in New York), so run it outside those hours.
2. Upload both from `~/second-brain/raw/Somossha Outreach/video/rights-2026-12-24/`.
   Titles and descriptions are in `DESCRIPTIONS.txt` there. Not made for kids.
   **Never post anything from `superseded/`.** Open slots: 30 Dec 07:00 and 10:00.
3. Add both to `scheduled` in `~/.somossha/daily/config.json`.

**Police clearance fee is open.** The police portal took down the VAT notice and
its page says only 1,500. Our page and videos say 1,725, which Prothom Alo
reported from that notice on 20 December. No news of a reversal was found. Ask
the helpdesk, 01320001824, Sunday to Thursday, 09:00 to 17:00 Dhaka, before
changing anything. The item stays open in the daily check until then.

Then the 11 older fee videos in
`~/second-brain/raw/Somossha Outreach/YOUTUBE-LEFT-2026-12-24.txt`. Never post
`newborn-papers.mp4` or `police-papers.mp4`; the `-full` versions replace them.
Hold `police-papers-full.mp4` until the police fee is settled, it says 1,725.

**No duplicate videos.** The operator's rule, 27 December: one video per topic.
Check live, scheduled and waiting titles before making or uploading one.

**Cartoon Shorts.** The operator approved the inked cartoon style on 27 December,
for Shorts. Files and build steps: `~/second-brain/raw/Somossha Outreach/video/story/`
(`README.md`).
- **Upload first on 28 December after 21:00 EST:** `ep2-khatian-100.mp4` (khatian,
  100 taka online), text in `ep2-UPLOAD.txt`, public at once. The operator said yes.
  Then the last two videos above.
- It replaces `khatian-map.mp4`, number 1 of the 11 waiting. Never post that one.
- **Never post** `ep1-namjari-1170-v2.mp4`. Its topic is already a live video.
- The next cartoons take topics from the other waiting videos and replace them.

## 2. What got done

**Site and scripts (all pushed and live)**
- Next.js 16.5.3, `npm audit` clean. Migrations 0035 and 0036 applied.
- Fee pages name themselves as canonical (`lib/seo.ts`, `npm run seo`).
- Driving licence, passport and police clearance fees corrected from the offices'
  own pages. Police clearance is 1,725 taka with VAT since 21 December.
- The place field no longer opens on Dhaka.
- `npm run check`: a daily look at everything, no AI, by itself at 08:30.
- The fee watcher compares amounts and says when it could not read a page.
- The heartbeat tries each database read three times.
- 24 December: the daily check says COULD NOT CHECK when our own comment does not
  load on a listed video (`scripts/daily-check.py`).

**Outreach**
- YouTube: 9 public videos. TikTok: 20 public videos.
- 12 videos on everyday problems: overcharging, short weight, rent advance, rent
  receipt, late wages, overtime, maternity leave, paid leave, job ended, legal
  aid, child marriage, late licence card. 4K, sound, 17 to 21 seconds, a
  subscribe line at the end. Made with `rights.py`, outside this repository.
- Two replies on other channels' videos are public (overtime pay, an 18-month
  wait for a licence card).

## 3. Current state

| | |
|---|---|
| Site | Live. Last deploy checked was `1ad8b94`, READY. |
| Checks | `lint` 0 errors and 2 old warnings, `tsc` clean, `verify` passes. |
| Funnel, 30 days | 933 landings, 41 form opens, 1 short-form open, 0 filed. Mostly bots. |
| YouTube | Land mutation 657 views, driving licence 440, passport 204, the rest under 20. About 4 seconds watched per view. |
| TikTok | 4 views over 20 videos. Cause unknown. Paused. |
| Comments | One person is still waiting. Two replies to them did not stay up. |
| Daily check | Works. Says COULD NOT CHECK every day for the passport page and both Dhaka North pages, which need a browser. |

## 4. Waiting on the operator

- **TikTok Account status.** In the app: Settings and privacy, Account, Account
  status, then a screenshot. If it is clear: post one video, wait 3 days, look.
- **Two Reddit comments still show the old 2,542 taka licence fee.** The correct
  text is in `~/second-brain/raw/Somossha Outreach/SPREAD-KIT-2026-12-23.txt`.
  Only the operator can edit them.
- **Which Google account set up Search Console?** Needed to see search traffic.
- **Facebook groups, yes or no?** No page (decided). Posting in groups needs a
  real person's account and shows their name, so it is the operator's call.
- **The copyright line in `LICENSE`**: keep it as it is, or change it to
  `somossha.me`? See the naming rule in `CLAUDE.md`.
- Two items in the reply queue at `xtx.somossha.me/replies`: a sign-in notice
  from our own TikTok login, and an old message with the subject "test". Neither
  has been marked handled.

## 5. Decisions, so they are not reopened

- **The repository stays public** (operator, 23 December).
- **No Facebook page.** Every video has soft sound and is 4K (operator).
- **No bulk comments.** The operator asked for 1,000 with links. Declined:
  YouTube had already removed both of our link comments, and it risks the
  accounts and the domain. A few a day, each written for that person, always
  saying the site is ours.
- **No bought subscribers.**
- **TikTok is paused**, because more videos do not fix 0 views.
- **Videos go out spaced apart.** Views an hour fell after a batch went up. That
  is a guess at the cause, not proof.
- **The rent advance video gives both rules**: one month in the 1991 law, one to
  three in Dhaka North's January 2026 guideline. The guideline is cited to a news
  report, because the original document was not found.
- **The daily check never replies to anyone.**

## 6. Next steps, in order

1. Upload the last two videos (section 1).
2. Run `npm run check` and answer anyone waiting. Look at each reply signed out.
3. The 11 older fee videos, or cartoon versions in their place (section 1).
4. Three days after the first ones go out, compare views and watch time. Make
   land office and BRTA problems into series, since those two did best. First
   target is 100 subscribers. At the present rate (6 from about 1,400 views, a
   small sample) 1,000 would take roughly 230,000 views.
5. TikTok, once the Account status is known.
6. Read the three fee pages with Playwright so the check stops skipping them.
7. Longer videos with a clickable link, once YouTube allows links.

`TODO.md` has the rest. The form that nobody finishes is still the biggest
product problem, but there is no real traffic yet to test a fix on.

## 7. Gotchas

- **YouTube's Verify link leads nowhere yet.** It says "Build your channel
  history". Settings, Channel, Feature eligibility lists that as the only thing
  missing. Do not send the operator after it again.
- **A YouTube reply can vanish.** It shows under our account, then is gone after a
  reload. Check signed out. Do not retry the person still waiting.
- **YouTube removes comments that carry our web address.** Point to the link on
  the channel page. Links in Shorts are not clickable.
- **Add every video of someone else's where we comment** to `replied_on` in
  `~/.somossha/daily/config.json`.
- **The browser tool moves from youtube.com to studio.youtube.com** and may refuse
  the first upload. Repeat the same call. Files must be under 10 MB.
- **Reddit is blocked to the browser tool and to scripts.** Do not work around it.
- **bdlaws.minlaw.gov.bd** mixes two encodings of য় and ড় and two full stops.
  Normalise to NFC before comparing. It can be very slow.
- **The video tools were moved off a temporary folder** on 24 December. They work
  from `~/second-brain/raw/Somossha Outreach/video/work/`, which also holds the
  encoder (`enc4k`), `mux` and `chk`. To remake a video: `rights.py draw 0`, `1`,
  `2` and `3`, then `rights.py encode <name>`. Encode skips a file that already
  exists, so move the old one to `superseded/` first. `chk` saves its sample
  frames to a folder called `vid`, which must exist where you run it.
- `rm` is denied to the assistant, so move files instead. `git push` works.
- `git push` prints "This repository moved". It still goes through.
- Pushing does not deploy the Cloudflare worker. That is
  `node scripts/deploy-worker.mjs`.
- Credentials are in `~/.somossha/`, mode 600. The shell's own `vercel` and
  `supabase` logins belong to another project.

## Pickup command

```bash
cd ~/Projects/somossha-web && git pull && npm run check && claude "Read SESSION_CONTEXT.md and carry on from section 1"
```
