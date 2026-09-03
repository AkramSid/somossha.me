# Sessions

**Generated. Do not edit by hand:** `npm run stats -- --write`.

A session is a conversation, which is the unit the work happens in and the
only one with an honest start time: the transcript records a timestamp per
message, so the clock starts before any code exists to commit. Commits are
attributed to whichever session was open when they landed, so no tagging
discipline is needed for the table to be right.

Only timestamps and counts are read out of a transcript, never message
content.

## Per session

| # | Started | Span | Active | Turns | Commits | Source +/- | Docs + | Code at end |
|---:|---|---:|---:|---:|---:|---:|---:|---:|
| 1 | 08/25 23:12 | 21.2 h | 7.9 h | 520 | 6 | +854 / -154 | +386 | 7,218 |
| 2 | 08/26 08:40 | 11.7 h | 5.1 h | 373 | 10 | +9,564 / -548 | +950 | 7,218 |
| 3 | 08/26 23:35 | 1.7 h | 1.7 h | 259 | 9 | +957 / -124 | +492 | 7,988 |
| 4 | 08/27 07:46 | 7.4 h | 7.4 h | 545 | 27 | +5,558 / -942 | +1,077 | 11,164 |
| 5 | 08/27 15:36 | 0.9 h | 0.9 h | 169 | 6 | +1,255 / -84 | +335 | 11,942 |
| 6 | 08/27 19:00 | 5.2 h | 5.2 h | 210 | 4 | +1,601 / -86 | +522 | 13,096 |
| 7 | 08/28 08:37 | 0.6 h | 0.6 h | 134 | 4 | +339 / -320 | +464 | 13,099 |
| 8 | 08/28 10:22 | 3.3 h | 3.3 h | 193 | 11 | +1,025 / -340 | +437 | 13,586 |
| 9 | 08/28 13:42 | 19.1 h | 3.4 h | 560 | 20 | +3,505 / -846 | +622 | 15,214 |
| 10 | 08/29 09:05 | 2.1 h | 2.1 h | 154 | 6 | +666 / -172 | +392 | 15,472 |
| 11 | 08/29 12:02 | 11.5 h | 7.5 h | 1006 | 27 | +4,922 / -750 | +1,488 | 17,922 |
| 12 | 08/30 00:16 | 16.4 h | 14.8 h | 998 | 21 | +2,775 / -287 | +522 | 19,521 |
| 13 | 08/31 15:03 | 4.3 h | 4.3 h | 302 | 8 | +2,512 / -696 | +96 | 20,827 |
| 14 | 08/31 19:26 | 3.1 h | 3.1 h | 342 | 12 | +2,357 / -378 | +721 | 22,272 |
| 15 | 09/01 11:32 | 6.7 h | 6.7 h | 598 | 30 | +2,233 / -134 | +1,561 | 23,302 |
| 16 | 09/01 21:22 | 3.2 h | 3.2 h | 324 | 10 | +388 / -33 | +646 | 23,442 |
| 17 | 09/02 22:31 | 1.7 h | 1.7 h | 138 | 3 | +38 / -9 | +141 | 23,448 |
| 18 | 09/03 08:33 | 2.2 h | 2.2 h | 207 | 3 | +774 / -39 | +486 | 23,835 |

## Totals

| | |
|---|---|
| Sessions | 18 |
| **Active, overlaps counted once** | **76.0 h** |
| Sum of per-session active | 81.0 h |
| Turns | 7,032 |
| Commits | 217 of 231 in the repository |
| Outside a tracked session | 14 commit(s) |
| Lines of code | 23,835 |
| Lines of comment | 9,003 (27%) |
| Of that code, registry data | 1,214 |
| Blank | 3,296 |
| Source files | 227 |
| Documentation | 5,915 lines |

## What the two time figures mean

**Span** is the first message to the last, including lunch, sleep and a
laptop left open overnight. An upper bound, and mostly useless alone.

**Active** removes every gap longer than 90 minutes. This is the figure to
quote. It still runs slightly high, because a 40-minute pause inside the
threshold counts in full, and slightly low at the end of a session, where
the last message is not the last thought.

Two sessions can be open at once, so the total unions the intervals rather
than summing them, and each commit is attributed to the innermost window.
Without that the table claimed more commits than the repository holds.

Both are better than anything derivable from git alone. This project commits
in batches at the end of a sitting, so commit-interval arithmetic put several
real sessions at 0.0 hours.

## Keeping it current

At the end of a session:

```bash
git tag session-N              # the last commit of the session
npm run stats -- --write       # regenerate this file
git add SESSIONS.md && git commit && git push origin main --tags
```

The tag is belt and braces. The table does not need it, but transcripts live
in `~/.claude/` outside the repository and can be pruned, and once this file
is committed the numbers survive that.
