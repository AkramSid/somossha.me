/**
 * Cloudflare Email Worker for ops@somossha.me.
 *
 * Mail to ops@ already routes through Cloudflare into a Gmail inbox. This sits
 * in that path and does two things in a fixed order.
 *
 * DELIVERY TO THE MAILBOX IS UNCONDITIONAL. It must not depend on somossha.me
 * being up, on a deploy being mid-flight, or on the rest of this file being
 * correct, so the forward sits in its own try/catch and runs whatever else has
 * happened. A bad deploy here must never quietly eat replies from government
 * offices, which is the exact failure this change exists to end.
 *
 * THE RAW MESSAGE IS READ BEFORE THE FORWARD, and that order is load-bearing
 * rather than stylistic. `message.raw` is a stream that can be consumed once,
 * and `forward()` consumes it -- so reading afterwards throws, the catch
 * swallows it, and the reply is forwarded to the mailbox while silently never
 * reaching the site. That is exactly what happened on the first deployment of
 * this worker: mail arrived in Gmail, /xtx/replies stayed empty, and nothing
 * anywhere reported an error. Reading first costs nothing, because a failed
 * read still falls through to the forward below.
 *
 * IT FORWARDS ONLY MAIL A PERSON HAS TO READ. DMARC and TLS reports, delivery
 * notifications and out-of-office replies are recorded and not forwarded. See
 * classify(), which errs toward forwarding on purpose.
 *
 * That is not the same question as whether anyone is waiting on an answer. Our
 * own outreach previews need reading and need no reply, so they are forwarded
 * and are not counted as waiting.
 *
 * THEN IT TELLS THE SITE. `/api/inbound` stores the reply so the admin
 * dashboard can show a queue instead of a person remembering to open Gmail.
 * That endpoint is authenticated with a shared secret, so the same value has to
 * be set here as a Worker secret and in Vercel as SOMOSSHA_WEBHOOK_KEY.
 *
 * ---------------------------------------------------------------------------
 * SETUP, once, in the Cloudflare dashboard
 * ---------------------------------------------------------------------------
 *   1. Workers & Pages -> Create -> Worker. Paste this file. Deploy.
 *   2. That worker -> Settings -> Variables -> add a SECRET:
 *          INBOUND_KEY   = the value in ~/.somossha/webhook_key
 *      and a plain variable:
 *          FORWARD_TO    = the Gmail address ops@ currently lands in
 *          ENDPOINT      = https://somossha.me/api/inbound
 *   3. Email -> Email Routing -> Routes -> the ops@somossha.me rule ->
 *      change its action from "Send to an address" to "Send to a Worker",
 *      and pick this worker.
 *   4. The forwarding address must already be verified in Email Routing, which
 *      it is, because that is what the rule was doing before.
 *   5. No other address needs a route. An `admin@somossha.me` second factor was
 *      briefly added on 2026-09-03 and removed the same day: it forwarded to the
 *      same mailbox as ops@, so it looked like a second factor without being
 *      one, and a hand-made route that nobody remembers is a way to lock the
 *      operator out of the dashboard entirely.
 *
 * Nothing here is secret in itself; INBOUND_KEY is, which is why it is a Worker
 * secret and not a variable, and why it is not in this file.
 */

/**
 * BEARER TOKENS MUST NOT REACH THE DATABASE, and two kinds of mail carry them
 * straight through here.
 *
 * The admin sign-in mails both of its links to ops@ (lib/admin-auth.ts), and
 * ops@ is this worker. An office answering a right-of-reply notice usually
 * quotes the original below its answer, and that original contains the reply
 * token. Both of those are bearer credentials whose stated rule is that only a
 * SHA-256 is ever stored and the raw value "exists in exactly one place, the
 * email it was sent in" -- see migration 0019 and lib/admin-auth.ts. Recording
 * the body verbatim silently made that false: mail_inbound.body_text held live
 * sign-in links and live reply tokens in the clear.
 *
 * So the value is stripped before anything is sent to the site. The mailbox
 * copy is untouched and remains the system of record, which is where a person
 * clicks the link anyway.
 *
 * MATCHED ON SHAPE, NOT ON A URL. Every token in this project is 32 random
 * bytes as base64url, which is exactly 43 characters from that alphabet, and
 * they all arrive as `?t=<token>`. Matching the query parameter rather than a
 * hostname means a link that moves domain, or a token quoted without its URL,
 * is still caught. Redaction is deliberately visible rather than silent: a
 * reader of /xtx/replies should be able to tell that something was removed.
 */
const TOKEN_IN_URL = /([?&]t=)[A-Za-z0-9_-]{43}/g
const redactTokens = text => String(text).replace(TOKEN_IN_URL, '$1[redacted]')

/** Enough of a reply to read and to act on. Anything longer is a thread or an
 *  attachment-heavy forward, and the full message is in the mailbox either way. */
const MAX_TEXT = 60_000
const MAX_READ = 512 * 1024

const worker = {
  async email(message, env) {
    // 1. READ THE MESSAGE. Must happen before the forward consumes the stream.
    //    A failure here is not allowed to stop delivery, so it only costs the
    //    body: the forward below still runs.
    let raw = null
    try {
      raw = await readRaw(message)
    } catch (err) {
      console.error('raw read failed:', err && err.message)
    }

    // 2. WHAT IS THIS. Decides only whether the mailbox gets a copy; every kind
    //    is recorded either way. See migration 0026.
    const kind = classify(message.headers, message.from)

    // 3. THE MAILBOX, for mail a person has to read. Machine reports are
    //    recorded and not forwarded: they arrive daily, nobody reads them, and
    //    they were spending a forward budget Gmail had already begun refusing
    //    with `421 4.7.28 unusual rate of unsolicited mail`. A real reply
    //    arriving in that window would have been the thing rate-limited.
    //
    // `self` IS FORWARDED, and collapsing that into one rule with `waiting`
    // broke the review path within the hour. Our own previews are `self`, and
    // the standing rule is that every custom letter is read at ops@ before it
    // ships. So a preview is the one piece of our own mail that MUST reach the
    // mailbox: not forwarding it means the operator cannot review, and the
    // reviewed-then-sent rule quietly becomes sent-unreviewed.
    //
    // Two separate questions, and `kind` answers both differently:
    //   does a person need to read this   -> reply, self
    //   is someone waiting on an answer   -> reply only
    // A preview needs reading and needs no reply. See migration 0027.
    //
    // Three states, and null is not "no": null means nothing tried to forward,
    // which is a different fact from a forward that failed. See migration 0025.
    let forwarded = null
    let forwardError = null
    try {
      if (env.FORWARD_TO && (kind === 'reply' || kind === 'self')) {
        await message.forward(env.FORWARD_TO)
        forwarded = true
      }
    } catch (err) {
      forwarded = false
      forwardError = (err && err.message) ? String(err.message).slice(0, 300) : 'forward threw'
      console.error('forward failed:', forwardError)
    }

    // 4. THE SITE, best effort. Never allowed to affect the forward above.
    try {
      if (!env.ENDPOINT || !env.INBOUND_KEY || raw === null) return

      const payload = {
        from: message.from,
        fromName: nameFrom(message.headers.get('from')),
        to: message.to,
        subject: message.headers.get('subject') || null,
        messageId: message.headers.get('message-id') || null,
        size: message.rawSize ?? null,
        text: redactTokens(plainTextOf(raw)).slice(0, MAX_TEXT),
        // REPORTED, because the forward is wrapped in its own try/catch so that
        // a failure cannot stop the rest of this worker -- which makes a broken
        // forward silent unless it is carried out deliberately, like this.
        forwarded,
        forwardError,
        kind,
      }

      const res = await fetch(env.ENDPOINT, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-inbound-key': env.INBOUND_KEY },
        body: JSON.stringify(payload),
      })
      if (!res.ok) console.error('inbound endpoint said', res.status, forwarded ? '(mail was forwarded)' : '(mail was NOT forwarded)')
    } catch (err) {
      console.error('inbound post failed:', err && err.message)
    }
  },
}

export default worker

async function readRaw(message) {
  const reader = message.raw.getReader()
  const chunks = []
  let total = 0
  while (total < MAX_READ) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    total += value.length
  }
  try { reader.releaseLock() } catch { /* stream already done */ }
  const joined = new Uint8Array(total)
  let at = 0
  for (const c of chunks) { joined.set(c.subarray(0, Math.min(c.length, total - at)), at); at += c.length }
  return new TextDecoder('utf-8', { fatal: false }).decode(joined)
}

/**
 * Machine mail or a person, decided from headers alone.
 *
 * DELIBERATELY TIMID, and the asymmetry is the whole design. A false positive
 * means a letter from a government office is recorded but never reaches the
 * person who has to answer it. A false negative means one DMARC report lands in
 * an inbox. Those costs are nowhere near equal, so anything not positively
 * identified as machine mail is treated as a human reply and forwarded.
 *
 * Every signal used here is one a machine sets about itself:
 *
 *   Auto-Submitted        RFC 3834. Anything but `no` means generated software
 *                         side. Out-of-office sets `auto-replied`.
 *   multipart/report      RFC 6522. DSNs, DMARC and feedback reports carry it,
 *                         with report-type saying which.
 *   Report Domain:        RFC 7489's mandated subject for DMARC aggregates.
 *                         Matched after RFC 2047 decoding, because a subject
 *                         test against an undecoded encoded word matches only
 *                         the senders that happened to use plain ASCII.
 *   application/tlsrpt    RFC 8460 SMTP TLS reports.
 *   MAILER-DAEMON         the conventional sender for a bounce.
 *   our own domain        a message from somossha.me to somossha.me is this
 *                         project talking to itself, never correspondence.
 *   a `noreply` local part the sender says outright that nobody is listening.
 *
 * `Precedence: bulk` is deliberately NOT used. Plenty of ordinary
 * organisational mail sets it, and a government office replying through a mail
 * system could too.
 */
function classify(headers, from) {
  const h = k => String(headers.get(k) || '').toLowerCase()
  const sender = String(from || '').toLowerCase()
  const contentType = h('content-type')
  // Decoded BEFORE lowercasing: base64 is case-sensitive and `h()` folds case.
  const subject = decode2047(String(headers.get('subject') || '')).toLowerCase().trim()

  // OUR OWN MAIL IS NOT CORRESPONDENCE, and it was the whole queue. Every
  // preview that press-send.mjs sends to ops@ for review comes back through
  // this worker as an ordinary message: it sets no machine-mail header, because
  // a preview IS a real letter, so every rule below called it a human reply. 27
  // of them were forwarded into a Gmail account already refusing mail with
  // `421 4.7.28`, and all 27 counted as `waiting` on a dashboard whose whole
  // job is to say when a person is needed.
  //
  // MATCHED ON THE SUBDOMAIN TOO, which is the part a bare-domain test gets
  // wrong: ZeptoMail returns these from `ops+<uuid>_vt1@bounce-zem.somossha.me`,
  // so `=== 'somossha.me'` matches none of them. The suffix rule is anchored on
  // a leading dot so `notsomossha.me` cannot pass.
  if (/(^|[@.])somossha\.me$/.test(sender.split('@').pop() || '')) return 'self'

  if (/^mailer-daemon@|^postmaster@/.test(sender)) return 'bounce'
  if (contentType.includes('report-type=delivery-status')) return 'bounce'

  if (contentType.includes('application/tlsrpt')) return 'report'

  // RFC 7489's mandated DMARC subject. Two things this has to tolerate that the
  // bare `^report domain:` test did not, both learned from real mail:
  // Microsoft prefixes `[Preview] `, and it sends the whole subject as an
  // RFC 2047 encoded word, so four of its reports were filed as human replies.
  // `submitter:` is required as well, so a person writing the words cannot trip
  // it.
  if (/^(\[[^\]]*\]\s*)?report domain:.*submitter:/.test(subject)) return 'report'
  if (contentType.includes('multipart/report')) return 'report'

  const auto = h('auto-submitted')
  if (auto && auto !== 'no') return 'auto'

  // A VERP return path. `bounces+<uuid>@` is a per-message address a bulk
  // mailer mints to catch its own failures, in the same class of self-declared
  // signal as MAILER-DAEMON above: nobody composes a letter from one. Zoho's
  // marketing arrives this way and was twice filed as a human reply.
  if (/^bounces?[+-]/.test(sender)) return 'auto'

  // LAST OF THE MACHINE RULES, and the position is the point. A sender that
  // calls itself noreply is telling us there is nobody at the other end, which
  // is true of third-party account and billing notifications: the mail
  // provider's own confirmation arrived this way and was filed as a human
  // reply.
  //
  // Google sends DMARC aggregates from `noreply-dmarc-support@`, so this rule
  // used to swallow them and file a report as `auto`. Harmless either way,
  // since neither kind forwards, but it also hid the fact that the subject
  // rule above was matching nothing at all. With that rule fixed the reports
  // land on `report` and only genuine noreply mail reaches here.
  if (/^(no-?reply|do-?not-?reply|donotreply)([+.-]|@|$)/.test(sender)) return 'auto'

  return 'reply'
}

/**
 * RFC 2047 encoded words -> text, enough for one subject line.
 *
 * A header carrying anything outside ASCII arrives as `=?utf-8?B?<base64>?=`
 * or `=?utf-8?Q?<quoted-printable>?=`, so any rule matching on subject text is
 * matching the envelope rather than the words unless it decodes first. An
 * undecodable word is returned untouched: a subject that cannot be read is not
 * a reason to drop the message.
 */
function decode2047(value) {
  return value.replace(/=\?([^?]+)\?([bqBQ])\?([^?]*)\?=/g, (whole, charset, enc, text) => {
    try {
      const latin1 = enc.toLowerCase() === 'b'
        ? atob(text)
        : text.replace(/_/g, ' ').replace(/=([0-9a-fA-F]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
      const bytes = Uint8Array.from(latin1, c => c.charCodeAt(0))
      return new TextDecoder(charset).decode(bytes)
    } catch {
      return whole
    }
  })
}

/** `"Md. Rahman" <a@b.com>` -> `Md. Rahman`. Null when the header is bare. */
function nameFrom(header) {
  if (!header) return null
  const m = header.match(/^\s*"?([^"<]*?)"?\s*</)
  const name = m && m[1] ? m[1].trim() : ''
  return name || null
}

/**
 * The readable half of a MIME message, without a parser dependency.
 *
 * Deliberately approximate. It finds the first text/plain part and undoes
 * quoted-printable, which covers the overwhelming majority of replies from a
 * mail client. When it cannot find one it returns the whole message rather than
 * nothing, because a stored reply that includes headers is still readable and
 * an empty one is not. The mailbox holds the exact original regardless, so
 * being approximate here costs nothing that matters.
 */
function plainTextOf(raw) {
  const lower = raw.toLowerCase()
  let at = lower.indexOf('content-type: text/plain')
  if (at === -1) {
    // Not multipart: headers, blank line, body.
    const split = raw.indexOf('\r\n\r\n')
    return split === -1 ? raw : raw.slice(split + 4)
  }

  const headerEnd = raw.indexOf('\r\n\r\n', at)
  if (headerEnd === -1) return raw
  const partHeaders = raw.slice(at, headerEnd).toLowerCase()
  let body = raw.slice(headerEnd + 4)

  // Stop at the next boundary, whatever it is called.
  const boundary = body.search(/\r\n--[^\r\n]+/)
  if (boundary !== -1) body = body.slice(0, boundary)

  if (partHeaders.includes('quoted-printable')) {
    body = body
      .replace(/=\r\n/g, '')
      .replace(/=([0-9A-Fa-f]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
  }
  return body.trim()
}
