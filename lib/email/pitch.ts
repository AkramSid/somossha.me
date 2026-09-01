import { BRAND, SITE } from './shell'

/**
 * The outreach letter: press, institutions, civil society.
 *
 * A pitch is read by an editor or a programme officer who receives a great
 * many of these, decides in seconds, and is deciding about a project they have
 * never heard of. So the paper has to do what the words cannot: look like it
 * came from somewhere that exists.
 *
 * ---------------------------------------------------------------------------
 * WHAT THIS FIXES
 * ---------------------------------------------------------------------------
 * The previous pitches went out as plain text carrying the draft's own hard
 * line breaks, so a paragraph written at 72 columns arrived as a ragged column
 * with breaks in the middle of clauses. That is not a formatting nicety: a
 * letter that looks like a pasted terminal buffer reads as unserious, and the
 * one thing this project cannot afford to look is unserious.
 *
 * PARAGRAPHS ARE REFLOWED, not preserved. A blank line starts a paragraph; a
 * single newline inside one is just where the author's editor wrapped, and is
 * joined back into flowing text that the reader's own client wraps to their own
 * window.
 *
 * ---------------------------------------------------------------------------
 * THE VOICE IS THE PROJECT'S, NEVER A PERSON'S
 * ---------------------------------------------------------------------------
 * `we`, not `I`. No personal name, no family, no signature that identifies an
 * individual. This is a public accountability project writing to institutions
 * about government offices; the operator's identity is not part of the claim
 * and putting it in a letter to a ministry programme is a risk taken for
 * nothing. Every letter closes `Sincerely,` then `somossha.me Associates`,
 * and nothing after it.
 *
 * NO EM DASHES. House style, and it matters more here than usual: an em dash
 * invites the long qualifying aside, which is exactly the sentence an editor
 * stops reading. A comma or a full stop forces the shorter claim.
 *
 * THE NAME IS TWO-TONE. `somossha` in ink, `.me` in brand orange, the site's
 * own masthead convention carried into the mail, so a letter from an unknown
 * sender is recognisably from the same place as the page it points at.
 *
 * NO CONTACT FOOTER. The letter closes on the signature and stops. A reply-to
 * header already carries the address, the letterhead already carries the site,
 * and repeating both under every letter added two lines of furniture to the
 * end of the argument. The last thing a reader sees should be the sign-off.
 */

const SERIF = "Georgia,'Times New Roman',Times,serif"
const SERIF_BN = "'Noto Serif Bengali','Kohinoor Bangla','Bangla MN',Georgia,serif"
const SANS = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"

const esc = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** Bengali script anywhere in the block decides the face for that block. */
const hasBangla = (s: string): boolean => /[ঀ-৿]/.test(s)

const nameHtml = (upper = false): string =>
  `<span style="color:${BRAND.ink}">${upper ? 'SOMOSSHA' : 'somossha'}</span>` +
  `<span style="color:${BRAND.orange}">${upper ? '.ME' : '.me'}</span>`

const link = (href: string, inner: string): string =>
  `<a href="${href}" style="text-decoration:none">${inner}</a>`

const ink = (t: string): string => `<span style="color:${BRAND.ink}">${t}</span>`

/**
 * One pass, one regex. Chained replaces re-scan markup an earlier call emitted,
 * so the bare domain gets wrapped again inside the href it just produced.
 * A full URL must win before the bare domain can claim its tail.
 */
const TOKEN = /(https?:\/\/[^\s<]+)|([a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,})|(?<![/@\w])(somossha\.me)\b/gi

function linkify(s: string): string {
  return s.replace(TOKEN, (_m, url: string, mail: string) => {
    if (url) {
      const trimmed = url.replace(/[.,;:)]+$/, '')
      const tail = url.slice(trimmed.length)
      const label = /^https?:\/\/somossha\.me\/?$/i.test(trimmed) ? nameHtml() : ink(trimmed)
      return link(trimmed, label) + tail
    }
    if (mail) return link(`mailto:${mail}`, ink(mail))
    return link(SITE, nameHtml())
  })
}

/** `**bold**` for the one or two claims a skimming reader must not miss. */
const emphasise = (s: string): string =>
  s.replace(/\*\*([^*]+)\*\*/g, `<strong style="color:${BRAND.ink}">$1</strong>`)

export type Pitch = {
  to: string
  cc: string | null
  subject: string
  text: string
  html: string
}

/**
 * Draft format, and it is deliberately the plainest thing that works:
 *
 *   TO: someone@example.com  (any note in brackets is ignored)
 *   CC: optional@example.com
 *   SUBJECT: the subject line
 *
 *   Dear Editor,
 *
 *   A paragraph, however the author's editor happened to wrap it.
 *
 *   Sincerely,
 *   somossha.me Associates
 *
 * The draft owns the words. This owns the paper.
 */
export function parsePitch(raw: string): { to: string | null; cc: string | null; subject: string; blocks: string[] } {
  const lines = raw.split('\n')
  const to = lines[0]?.match(/^TO:\s*([^\s(]+)/)?.[1] ?? null
  const cc = lines[1]?.match(/^CC:\s*([^\s(]+)/)?.[1] ?? null
  const headerCount = cc ? 3 : 2
  const subject = (lines[headerCount - 1] ?? '').replace(/^SUBJECT:\s*/, '').trim()
  const body = lines.slice(headerCount).join('\n').trim()
  const blocks = body.split(/\n\s*\n/).map(b => b.trim()).filter(Boolean)
  return { to, cc, subject, blocks }
}

/**
 * A block whose every line is short is a signature or an address, and its line
 * breaks are the author's intent. A block with any long line is a paragraph
 * that was wrapped, and its breaks are an accident of the editor window.
 */
const isStack = (lines: string[]): boolean =>
  lines.length > 1 && lines.every(l => l.length < 46)

export function renderPitch(raw: string): Pitch {
  const { to, cc, subject, blocks } = parsePitch(raw)

  const htmlBlocks = blocks.map(block => {
    const lines = block.split('\n').map(l => l.trim())
    const face = hasBangla(block) ? SERIF_BN : SERIF

    if (isStack(lines)) {
      // Signature and address blocks keep their own line breaks, and sit
      // slightly muted so the argument above them stays the loudest thing.
      return `<p style="margin:0 0 4px;font:15px/1.65 ${face};color:${BRAND.soft}">` +
        lines.map(l => linkify(emphasise(esc(l)))).join('<br>') + '</p>'
    }
    const flowed = lines.join(' ')
    return `<p style="margin:0 0 18px;font:16px/1.7 ${face};color:${BRAND.ink}">` +
      linkify(emphasise(esc(flowed))) + '</p>'
  }).join('\n      ')

  // Plain text keeps the paragraphs and drops the author's hard wraps, so the
  // recipient's client wraps to their window rather than to a 72-column ghost.
  const text = blocks.map(b => {
    const lines = b.split('\n').map(l => l.trim())
    return isStack(lines) ? lines.join('\n') : lines.join(' ')
  }).join('\n\n').replace(/\*\*/g, '')

  const html = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;background:#f6f6f4">
  <tr><td align="center" style="padding:40px 16px 56px">
    <table role="presentation" width="620" cellpadding="0" cellspacing="0" style="border-collapse:collapse;width:620px;max-width:100%;background:${BRAND.paper};border:1px solid ${BRAND.line}">

      <tr><td style="padding:38px 52px 0" align="center">
        <div style="font:400 30px/1.15 ${SERIF_BN};color:${BRAND.orange};letter-spacing:.02em">সমস্যা</div>
        <div style="margin-top:7px;font:11px/1.4 ${SANS};letter-spacing:.2em">${link(SITE, nameHtml(true))}</div>
      </td></tr>

      <tr><td style="padding:24px 52px 0">
        <div style="border-top:1px solid ${BRAND.line};font-size:0;line-height:0">&nbsp;</div>
      </td></tr>

      <tr><td style="padding:26px 52px 40px">
      ${htmlBlocks}
      </td></tr>

    </table>
  </td></tr>
</table>`

  return { to: to ?? '', cc, subject, text, html }
}
