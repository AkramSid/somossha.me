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
| 1 | 12/23 19:29 | 15.1 h | 9.2 h | 866 | 16 | +486 / -182 | +683 | 26,521 |
| 2 | 12/27 17:31 | 1.9 h | 1.9 h | 201 | 4 | +0 / -0 | +334 | 26,521 |

## Totals

| | |
|---|---|
| Sessions | 2 |
| **Active, overlaps counted once** | **11.0 h** |
| Sum of per-session active | 11.0 h |
| Turns | 1,067 |
| Commits | 20 of 308 in the repository |
| Outside a tracked session | 288 commit(s) |
| Lines of code | 26,521 |
| Lines of comment | 10,026 (27%) |
| Of that code, registry data | 1,459 |
| Blank | 3,614 |
| Source files | 257 |
| Documentation | 8,166 lines |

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
