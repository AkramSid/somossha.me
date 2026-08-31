'use client'

import { useState, useSyncExternalStore } from 'react'
import { SITE } from '@/lib/cite'
import { path, strings, type Lang } from '@/lib/i18n'

/**
 * The invitation. This is the mechanism the whole petition depends on.
 *
 * A petition on this site cannot be advertised, has no mailing list and no
 * budget: the only way it reaches twenty-five people is that one person sends it
 * to their neighbours. So the share control is not a nicety on the page, it is
 * the distribution system, and it has to survive the way messages actually move
 * in Bangladesh: a WhatsApp forward, a Messenger thread, an SMS to an older
 * relative with a cheap phone.
 *
 * THE LINK LANDS ON THE SIGNING FORM, not on the top of the page. `#sign` is a
 * plain fragment, so the browser does the scrolling with no JavaScript at all,
 * and `?invite=1` puts a banner above it saying why they are here and what the
 * complaint behind it was. Somebody who opened a link from their cousin should
 * see the thing they were asked to do, not a wall of text they have to read
 * their way down.
 *
 * NATIVE SHARE WHEN THERE IS ONE. `navigator.share` opens the phone's own sheet,
 * which is where every messaging app the reader actually uses already is, and it
 * is the only route that reaches an app this list does not name. It is offered
 * only after mount: rendering it from the server would either guess wrong or
 * mismatch the markup on hydration, and a button that is there and then is not
 * is worse than one that appears a moment late.
 *
 * NO SHARE COUNTS AND NO TRACKING PARAMETERS. The link a reader copies is the
 * plain address of the petition. A per-sender token would tell us who recruited
 * whom, on a site whose users are complaining about the government, and that is
 * exactly the record this project exists not to keep.
 */
export default function SharePetition({
  id, title, lang,
}: { id: string; title: string; lang: Lang }) {
  const s = strings(lang).petition
  const [copied, setCopied] = useState(false)
  // Read through useSyncExternalStore rather than set in an effect: the server
  // snapshot is false and the client's is the real capability, so the markup
  // matches on hydration and React never has to cascade a render to find out.
  // The store never changes, so the subscription is a no-op.
  const canShare = useSyncExternalStore(NEVER, hasShare, () => false)

  const url = `${SITE}${path(lang, `/petition/${id}`)}?invite=1#sign`
  const text = s.shareMessage(title)

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`)
      setCopied(true)
      setTimeout(() => setCopied(false), 2200)
    } catch {
      // No clipboard permission, or an insecure origin. The address is printed
      // below and can be selected by hand.
    }
  }

  async function native() {
    try {
      await navigator.share({ title, text, url })
    } catch {
      // Cancelled, or refused. Nothing to recover from.
    }
  }

  const enc = encodeURIComponent
  const links = [
    { id: 'wa', label: s.shareWhatsapp, href: `https://wa.me/?text=${enc(`${text}\n${url}`)}` },
    { id: 'fb', label: s.shareFacebook, href: `https://www.facebook.com/sharer/sharer.php?u=${enc(url)}` },
    // `?body=` with the question mark is the form both iOS and Android accept;
    // the bare `sms:&body=` variant is silently dropped by Android.
    { id: 'sms', label: s.shareSms, href: `sms:?body=${enc(`${text} ${url}`)}` },
  ]

  return (
    <section className="rounded-surface border border-brand/30 bg-brand-tint p-5">
      <h2 className="text-lg">{s.shareTitle}</h2>
      <p className="mt-1 mb-4 text-sm text-ink-soft">{s.shareNote}</p>

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={copy}
                className="rounded-surface bg-brand px-4 py-2.5 text-sm font-medium text-white transition hover:bg-brand-deep">
          {copied ? s.shareCopied : s.shareCopy}
        </button>
        {canShare && (
          <button type="button" onClick={native}
                  className="rounded-surface border border-brand bg-paper px-4 py-2.5 text-sm font-medium text-brand transition hover:bg-brand hover:text-white">
            {s.shareMore}
          </button>
        )}
        {links.map(l => (
          <a key={l.id} href={l.href} target="_blank" rel="noreferrer"
             className="rounded-surface border border-line bg-paper px-4 py-2.5 text-sm text-ink-soft transition hover:border-brand hover:text-brand">
            {l.label}
          </a>
        ))}
      </div>

      {/* The address in full, selectable, for the reader whose clipboard button
          did nothing and for anyone reading this over a phone line. */}
      <p className="selectable mt-4 mb-0 text-xs break-all text-ink-mute select-all">{url}</p>
    </section>
  )
}

const NEVER = () => () => {}
const hasShare = () => typeof navigator !== 'undefined' && !!navigator.share
