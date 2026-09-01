# Autopilot: what runs itself, and the two switches only you can throw

Everything in this file is built, deployed and tested. Two connections cannot be
made from a terminal because they live in consoles the send-only credentials
here have no access to. Until they are made, the endpoints behind them are live
and simply never called.

---

## Built and running

| | |
|---|---|
| `/api/inbound` | stores replies. Authenticated, tested against production |
| `/api/mail-events` | stores delivery events from both providers |
| `/api/heartbeat` | daily check, mails ops@ only when something needs a person |
| `/xtx/replies` | the reply queue, unanswered first |
| Resend webhook | **connected**, signature verified live |
| GitHub Actions `Heartbeat` | **running**, 06:17 UTC daily, green |

Migration `0023` adds `mail_events` and `mail_inbound`. Both have RLS on with no
policy, which is deny-everything for anon, plus explicit revokes. Verified: anon
reads and writes both get `42501`.

---

## Switch 1: point ops@ at the worker (Cloudflare)

Until this is done the Replies page stays empty, and it says so rather than
implying nobody wrote back. Mail keeps reaching the Gmail inbox either way.

1. **Workers & Pages → Create → Worker.** Paste `workers/inbound-email.js`,
   deploy it. Any name; `somossha-inbound` is the obvious one.
2. **That worker → Settings → Variables.** Add one **secret** and two plain
   variables:

   | name | kind | value |
   |---|---|---|
   | `INBOUND_KEY` | secret | the contents of `~/.somossha/webhook_key` |
   | `FORWARD_TO` | variable | the Gmail address ops@ already forwards to |
   | `ENDPOINT` | variable | `https://somossha.me/api/inbound` |

3. **Email → Email Routing → Routes.** Edit the `ops@somossha.me` rule, change
   its action from *Send to an address* to *Send to a Worker*, pick the worker.

The worker forwards to the mailbox **first and unconditionally**, then posts to
the site. That order is deliberate: delivery must never depend on somossha.me
being up or on that file being correct.

To check it: send a mail to ops@ from anywhere, confirm it still arrives in
Gmail, then look at `https://xtx.somossha.me/replies`.

---

## Switch 2: turn on the ZeptoMail webhook

This is the one that closes the real blind spot. **2,616 of 3,197 campaign
letters went via ZeptoMail**, whose ids are opaque and whose token is send-only,
so nothing can be asked about them. It can only be told, and this is the telling.

1. **ZeptoMail console → your Mail Agent → Webhooks → Add.**
2. **URL**, with the key on the end exactly as written:

   ```
   https://somossha.me/api/mail-events?k=PASTE_FROM_~/.somossha/webhook_key
   ```

3. **Events:** hard bounce, soft bounce, and delivered if the plan offers it.
   Opens and clicks are deliberately left off, see below.
4. Set the **webhook authentication key** if the console asks for one, and tell
   me the value. See the note under *signature* below.

### Why the key is in the URL

Resend signs with Svix, which is documented, and `lib/webhook-auth.ts`
implements it fully, including the replay window. ZeptoMail sends a
`producer-signature` header whose exact encoding is not documented well enough
to implement without guessing, and a MAC check that passes whatever it happens
to compute is worse than no check at all.

So that path authenticates with a 32-byte random secret in the URL over TLS,
which is a legitimate webhook auth and is the only option several providers
offer. The route stores **every header it receives**, so the first real
ZeptoMail callback shows the true shape of `producer-signature` and the
signature check can then be written against reality rather than a guess.

### Neither webhook is retroactive

They fire when an event happens. The 2,616 letters went out on 1 September and
their bounces landed within minutes, before anything was listening. Those are
not recoverable through this path; `scripts/delivery-sweep.mjs` is the tool for
the past, and ZeptoMail's own bounce report is the only source for its share.

---

## Open tracking is off, and that is a decision

`open_tracking` is `false` on somossha.me, verified live. The dashes in the
OPENED column mean **not measured**, never "nobody opened", and the code refuses
to render that column as a zero.

If it is ever turned on: it cannot be applied backwards, it would cover only the
Resend fifth unless ZeptoMail's is enabled too, and against an audience that is
2,174 Gmail addresses the number would mix Google's image proxy with real reads
and could not be separated afterwards. Arrivals on the site are the better
signal, and the letter currently carries `https://somossha.me` with no campaign
marker, so that is where to start instead.

---

## What autopilot still does not mean

The site serves, accepts reports and hides flagged ones by itself. With the two
switches above it also hears back, records what happened to its mail, and says
when something needs a person.

It still does not **answer**. Nothing here replies to an office or an agency,
dismisses a flag, or re-sends to a bounced address, and none of it should: each
is a judgement about correspondence with a government body. The heartbeat's job
is to make sure those decisions are never invisible, not to make them.

Still waiting on a person, unchanged by any of this:

- **The Resend AUP question** for any future campaign. This one finished
  entirely on ZeptoMail and never touched Resend, so nothing was decided by
  default, but Resend still carries production sign-in mail.
- **The four near-duplicate files** in `~/second-brain/raw/Somossha Outreach/out/`.
