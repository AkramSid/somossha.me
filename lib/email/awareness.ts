import { BRAND, SITE, type Lang } from './shell'

/**
 * An open letter, set as a letter rather than as a marketing email.
 *
 * THE REFERENCE IS A TYPED LETTER ON HEADED PAPER, not a newsletter: a
 * letterhead, a date, a salutation, close-set paragraphs, a signature block.
 * That shape is doing work here. This message goes to thousands of people who
 * did not ask for it, and the difference between a letter and a circular is the
 * first thing a reader decides, usually before reading a sentence. Wide leading
 * and generous paragraph gaps read as a campaign; tight leading and a dateline
 * read as correspondence.
 *
 * SERIF, AND THAT IS THE WHOLE REASON. Every transactional mail this project
 * sends is set in the sans stack from shell.ts, because those are receipts and
 * notices from a system. This one is a letter from people, so it is set in a
 * serif -- the one place in the codebase where that is true, which is why the
 * font is declared here and not added to shell.ts.
 *
 * PARAGRAPHS FLOW, THEY ARE NOT PRE-WRAPPED. The source drafts are hard-wrapped
 * at 72 columns, which is right for a text file and wrong for a screen: the
 * reader's client wraps a second time and every paragraph ends in ragged
 * half-lines. `reflow` joins each block back into one line and lets the client
 * break it. A block of short lines is left alone, because there the breaks are
 * the meaning -- a salutation, an address, a signature -- not an artefact of the
 * wrap.
 */

/**
 * The serif stack, and it is per-language for a reason that is invisible until
 * you look at a render: the Bangla faces carry Latin glyphs of their own. Put
 * them first in a shared stack and the English letter silently sets in
 * Kohinoor's sans Latin, never reaching Georgia at all -- which is exactly what
 * the first draft of this did.
 *
 * Georgia before Times because it was drawn for screens and Times was not.
 * The wordmark always takes the Bangla stack, whatever the letter's language.
 */
const SERIF_BN = "'Noto Serif Bengali','Kohinoor Bangla','Bangla MN',Georgia,serif"
const SERIF_EN = "Georgia,'Times New Roman',Times,serif"
const serifFor = (lang: Lang): string => (lang === 'bn' ? SERIF_BN : SERIF_EN)

const esc = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** A stack of short lines is deliberate typography, not a wrapped paragraph. */
const isStack = (lines: string[]): boolean =>
  lines.length > 1 && lines.every(l => l.length < 46)

/**
 * THE NAME IS TWO-TONE, EVERYWHERE IT APPEARS: `somossha` in ink, `.me` in
 * brand orange. It is the site's own masthead convention, and carrying it into
 * the mail is what makes a letter from an unknown sender recognisably from the
 * same place as the page it is asking you to visit.
 *
 * NO UNDERLINE. A letter is not a web page, and an underline under every
 * mention of the name turns six occurrences into six pieces of furniture. The
 * colour is the affordance; these are the only coloured words in the letter, so
 * nothing else competes to be read as a link.
 */
const nameHtml = (upper = false): string => {
  const stem = upper ? 'SOMOSSHA' : 'somossha'
  const tld = upper ? '.ME' : '.me'
  return `<span style="color:${BRAND.ink}">${stem}</span><span style="color:${BRAND.orange}">${tld}</span>`
}

const link = (href: string, inner: string): string =>
  `<a href="${href}" style="text-decoration:none">${inner}</a>`

/**
 * ONE PASS, ONE REGEX, and that is a correctness requirement rather than a
 * tidiness one. Chained `.replace` calls re-scan markup the earlier call just
 * emitted: replacing the bare domain first produces `href="https://somossha.me"`,
 * which the URL pattern then matches INSIDE the attribute and wraps again,
 * spilling raw HTML into the letter. A single alternation consumes each match
 * once and never looks at what the replacer returned.
 *
 * Order inside the alternation is load-bearing too: a full URL has to win
 * before the bare domain can claim its tail.
 */
const TOKEN = /(https?:\/\/[^\s<]+)|([a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,})|(?<![\/@\w])(somossha\.me)\b/gi

const inkSpan = (t: string): string => `<span style="color:${BRAND.ink}">${t}</span>`

function linkify(s: string): string {
  return s.replace(TOKEN, (_match, url: string, mail: string) => {
    if (url) {
      const trimmed = url.replace(/[.,;:)]+$/, '')
      const tail = url.slice(trimmed.length)
      const label = /^https?:\/\/somossha\.me\/?$/i.test(trimmed) ? nameHtml() : inkSpan(trimmed)
      return link(trimmed, label) + tail
    }
    if (mail) return link(`mailto:${mail}`, inkSpan(mail))
    return link(SITE, nameHtml())
  })
}

const BN_DIGITS = '০১২৩৪৫৬৭৮৯'
const BN_MONTHS = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন',
  'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর']
const EN_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December']

const bnNum = (n: number): string =>
  String(n).replace(/\d/g, d => BN_DIGITS[Number(d)])

/**
 * The dateline, in Dhaka's day rather than the server's.
 *
 * A letter dated yesterday because a machine in another timezone sent it is a
 * small thing that a reader in Dhaka notices and a sender never does.
 */
export function dateline(lang: Lang, at: Date = new Date()): string {
  const dhaka = new Date(at.getTime() + 6 * 3600_000) // UTC+6, no DST
  const d = dhaka.getUTCDate()
  const m = dhaka.getUTCMonth()
  const y = dhaka.getUTCFullYear()
  return lang === 'bn'
    ? `${bnNum(d)} ${BN_MONTHS[m]} ${bnNum(y)}`
    : `${d} ${EN_MONTHS[m]} ${y}`
}

/** One plain-text block into one flowing line, unless its breaks are meant. */
function reflow(block: string): { lines: string[]; stack: boolean } {
  const lines = block.split('\n').map(l => l.trim()).filter(Boolean)
  return { lines, stack: isStack(lines) }
}

export type Letter = { subject: string; text: string; html: string }

/**
 * Builds the letter from a draft file's contents.
 *
 * The draft owns the words. This owns the paper.
 */
export function awarenessLetter(raw: string, lang: Lang, at?: Date): Letter {
  const head = raw.match(/^SUBJECT:\s*(.+)\r?\n/)
  if (!head) throw new Error('draft has no SUBJECT: line')
  const subject = head[1].trim()
  const blocks = raw.slice(head[0].length).trim().split(/\n\s*\n/)
  const serif = serifFor(lang)

  const body = blocks.map(b => {
    const { lines, stack } = reflow(b)
    const inner = stack ? lines.map(esc).join('<br>') : esc(lines.join(' '))
    // 10px between paragraphs, not 18. A letter is set close.
    //
    // JUSTIFIED, so the right edge is a margin rather than a fray. A typed
    // letter squares off on both sides and that is most of why one reads as a
    // document; ragged-right is screen convention and reads as a web page. The
    // last line of a paragraph stays flush left on its own, which is what keeps
    // a two-word closing line from being stretched across the measure.
    //
    // NO HYPHENATION, deliberately. `hyphens:auto` needs a lang attribute and a
    // dictionary the client may not have, and there is no Bangla hyphenation to
    // speak of, so it would justify one language well and the other badly. At a
    // 600px measure with 16px type the word gaps stay tight enough without it.
    return `<p style="margin:0 0 10px;font:16px/1.5 ${serif};color:${BRAND.ink};text-align:justify;text-justify:inter-word">${linkify(inner)}</p>`
  }).join('\n')

  const text = blocks.map(b => {
    const { lines, stack } = reflow(b)
    return stack ? lines.join('\n') : lines.join(' ')
  }).join('\n\n')

  const date = dateline(lang, at)

  // Tables, not divs: Outlook renders through Word and centres nothing else.
  const html = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;background:${BRAND.paper}">
<tr><td align="center" style="padding:34px 18px 46px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="border-collapse:collapse;width:600px;max-width:100%">

  <tr><td align="center" style="padding:0 0 7px">
    <div style="font:400 27px/1.2 ${SERIF_BN};color:${BRAND.orange};letter-spacing:.02em">সমস্যা</div>
  </td></tr>
  <tr><td align="center" style="padding:0 0 18px">
    <div style="font:11px/1.4 ${SERIF_EN};letter-spacing:.18em">${link(SITE, nameHtml(true))}</div>
  </td></tr>
  <tr><td style="padding:0 0 24px">
    <div style="border-bottom:1px solid ${BRAND.line};font-size:0;line-height:0">&nbsp;</div>
  </td></tr>

  <tr><td style="padding:0 0 20px">
    <div style="font:14px/1.4 ${serif};color:${BRAND.mute}">${date}</div>
  </td></tr>

  <tr><td>${body}</td></tr>

</table>
</td></tr></table>`

  return { subject, text, html }
}
