# Session handoff: 2026-12-27 (session 39)

**The goal is real people in Bangladesh using the site. We are not there.** The
site recorded 4 visits from Bangladesh in 7 days, one page each. YouTube has 5
subscribers and 1,775 views in all.

**This repository is public.** Commenters' names and anything about the operator
stay out of this file. That detail is in `~/second-brain/somossha/Outreach.md`.
The previous handoff is `docs/handoffs/SESSION_CONTEXT_38.md`.

## 1. First thing to do

**On 28 December after 21:00 New York time, upload three videos.** The operator has
said yes to all three. Nothing does this by itself: the timer was cancelled when
the session closed. The daily limit was hit at about 18:05 on 27 December.

Folder: `~/second-brain/raw/Somossha Outreach/video/`

1. Read the khatian fee again at `https://land.gov.bd/vumisheba-fee?lang=bn`. It must
   say 100 taka online, and 40 more by post. If not, stop.
2. Look at the channel's live and scheduled titles, so nothing goes up twice.
3. **`story/ep2-khatian-100-upload.mp4`**, public at once, not made for kids. Title and
   description are in `story/ep2-UPLOAD.txt`. This is a 9.0 MB, 1440x2560 copy,
   because the upload tool stops at 10 MB. If the operator would rather have the
   4K master up, they must drag `story/ep2-khatian-100.mp4` into Studio by hand.
   One or the other, never both.
4. `cd tools && python3 rights.py check`. It must end `missing: 0`. On 27 December 11
   of 12 passed; `licence-card` failed only because BRTA's portal was closed.
5. `rights-2026-12-24/licence-card.mp4` and `child-marriage.mp4`, scheduled for 30
   December 07:00 and 10:00 New York time. Texts in `DESCRIPTIONS.txt` there. Add
   both to `scheduled` in `~/.somossha/daily/config.json`.
6. Check all three signed out.

**Never post:** `story/ep1-namjari-1170-v2.mp4` (land mutation is already live),
`batch-2026-12-23/khatian-map.mp4` (the cartoon replaces it), `newborn-papers.mp4`,
`police-papers.mp4`, or anything in `superseded/`. **Hold** `police-papers-full.mp4`
until the police fee below is settled.

**Already uploaded and scheduled, do not upload again** (New York time): 27 Dec
22:00 `shop-overcharge`. 28 Dec 02:00 `wages-late`, 07:00 `overtime`, 10:00
`legal-aid`, 22:00 `short-weight`. 29 Dec 02:00 `job-ended`, 07:00 `rent-advance`,
10:00 `maternity`, 22:00 `paid-leave`. 30 Dec 02:00 `rent-receipt`.

## 2. What got done

- Checked YouTube, TikTok and the site. No new report: the only one is from 27
  August. No comments held for review.
- Answered the passport comment that was waiting. It was visible signed out. At
  18:13 New York time nobody had written back on any of our videos.
- Re-checked the sources of the 12 rights videos, then uploaded and scheduled ten.
- Made a cartoon Short: one recurring man, a broker who asks for too much, the real
  fee, and "will you give me a receipt?". The first draft was rejected for quality
  and redrawn. The land mutation version is finished but not used, because that
  topic is already live. The khatian version is finished and approved.
- Compared the 11 waiting fee videos with everything live and scheduled. None is an
  exact repeat. `driving-professional` shares the 2,487 renewal fee with the live
  renewal video, so change it before posting.
- No site code changed. The only commits are to documents.

## 3. Current state

| | |
|---|---|
| Site | Live. `/`, `/fee`, `/report`, `/report/quick` and `/fee/police-clearance` returned 200 on 27 December. |
| YouTube | 9 public videos, 10 scheduled. Land mutation 693 views, driving licence 478, passport 287, the rest 104 or fewer. 73.7% swiped away. |
| TikTok | 4 views over 20 videos. Cause unknown. Paused. |
| Comments | Nobody waiting on our own videos. One person on another channel's video cannot be answered: two replies did not stay up. |
| Cartoon | Builds from `story/README.md`. A new episode is new words and amounts, then about 5 minutes of drawing. |
| Daily check | Works, by itself at 08:30. The passport page and both Dhaka North pages still need a browser. Read by hand on 27 December: passport fees and time limits match ours; the Dhaka North pages carry the same update dates, their rates were not read again. |

**Not checked:** nobody has heard the cartoon's sound except the operator. Our
comments on three other channels' videos did not show signed out, but those pages
did not load every comment, so they may still be there.

## 4. Waiting on the operator

- **Is police clearance 1,500 or 1,725 taka?** The police portal took down its VAT
  notice and its page says only 1,500. Our page and videos say 1,725, which
  Prothom Alo reported from that notice on 20 December. No reversal was found.
  Call the helpdesk, 01320001824, Sunday to Thursday, 09:00 to 17:00 Dhaka.
- **Listen to the cartoon once** before it goes up.
- **TikTok Account status.** In the app: Settings and privacy, Account, Account
  status, then a screenshot.
- **Two Reddit comments still show the old 2,542 taka licence fee.** The correct
  text is in `~/second-brain/raw/Somossha Outreach/SPREAD-KIT-2026-12-23.txt`.
- **Which Google account set up Search Console?**
- **Facebook groups, yes or no?** No page (decided). A group post shows a real
  person's name, so it is the operator's call.
- **The copyright line in `LICENSE`**: keep it, or change it to `somossha.me`?
- Two items in the reply queue at `xtx.somossha.me/replies`, neither marked handled.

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
- **No duplicate videos: one video per topic** (operator, 27 December). Compare
  with what is live, scheduled and waiting before making or posting one.
- **Cartoon Shorts are the style from here** (operator, 27 December). 73.7% of
  Shorts viewers swiped past the text slides. The stories are invented and say so
  on screen, the fees are real, and the man asking for money is labelled as a
  broker so that nobody reads him as an officer of a real office.
- **No paid image or video tool.** The cartoons are drawn in code.

## 6. Next steps, in order

1. The three uploads in section 1.
2. `npm run check`, and answer anyone waiting. Look at each reply signed out.
3. After three days, compare the cartoon's "swiped away" figure in Studio with the
   73.7% of the slides. If it is clearly lower, make the next ones as cartoons.
4. The other waiting fee videos, listed in
   `~/second-brain/raw/Somossha Outreach/YOUTUBE-LEFT-2026-12-24.txt`. A cartoon on one
   of those topics replaces the slide video. Lost driving licence (992) and a name
   correction on a birth certificate (50) are good stories.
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
  the first upload. Repeat the same call. **Files must be under 10 MB in all**, or
  the upload tool refuses them. The cartoon master is 308 MB, so use the
  `-upload.mp4` copy.
- **On the upload page, find the file input afresh for every video.** Its
  reference changes on each load. If the Chrome window is resized, clicks by
  position miss, so click by element.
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
- **Homebrew `ffmpeg` is broken on this Mac** (missing `libx265`). The video tools
  use small Swift programs instead. There is no `timeout` command either.
- **Reading many YouTube pages at once times out.** Ten at 75 seconds each all
  failed; two or three at a time work. A timeout is not zero comments.
- **BRTA's service portal is closed 22:00 to 08:00 in Dhaka** (11:00 to 21:00 in
  New York). `rights.py check` reports `licence-card` missing then.

## Pickup command

```bash
cd ~/Projects/somossha-web && git pull && npm run check && claude "Read SESSION_CONTEXT.md and carry on from section 1"
```
