import { ASK } from '@/lib/contact'
import { strings, type Lang } from '@/lib/i18n'

/**
 * The invitation to write in, as a question rather than a contact link.
 *
 * WHY IT IS NOT CALLED CONTACT. "Contact" and "Email us" are furniture: a
 * reader's eye has learned to skip them the way it skips a cookie banner,
 * because on most sites they lead to a form that goes into a queue. The
 * intended reader here is someone who has just read a complaint about their own
 * union parishad and is not sure whether this site is real. What they have is a
 * question. So the label is the question, the address is the answer, and the
 * line under it says a human is on the other end, because that is the specific
 * doubt worth answering.
 *
 * The address is shown in full rather than hidden behind "write to us". Someone
 * who does not trust the site will not tap a mailto: from it, and they should
 * not have to. They can read the address, close the tab, and write from their
 * own mail app, which is the more likely and more sensible thing to do.
 */
export default function Ask({
  lang, href, className = '',
}: {
  lang: Lang
  href: string
  className?: string
}) {
  const s = strings(lang).footer
  return (
    <section className={className}>
      <p className="mb-1 text-lg font-semibold text-ink">{s.ask}</p>
      <p className="mb-2 text-sm text-ink-mute">{s.askNote}</p>
      <p className="mb-0">
        <a
          href={href}
          className="hand-off font-mono text-sm text-brand no-underline sm:text-base"
        >
          {ASK}
        </a>
      </p>
    </section>
  )
}
