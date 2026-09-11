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
 *
 * A BLOCK OF PIPE ROWS IS A TABLE. Markdown syntax, because the drafts are
 * written as text and a letter that needs two columns should not need the
 * author to write HTML. It exists for one argument these letters keep having to
 * make in prose, which is who benefits and how: a citizen column beside an
 * office column reads in one glance, where the same content as paragraphs asks
 * the reader to hold both halves in their head. Tables are laid out with
 * `<table>` and inline widths, not CSS grid or flex, because a government
 * recipient is as likely to be on Outlook as anything else.
 *
 * A BLOCK THAT IS JUST `---` IS A DIVIDER. Bilingual letters run the Bangla
 * through to its signature and then repeat the whole thing in English, and
 * without a rule between them the second salutation reads as a continuation of
 * the first letter. A line of prose announcing the translation costs a sentence
 * and says nothing; a thin rule says the same thing silently.
 */

/**
 * ONE STACK FOR BOTH SCRIPTS, and the order does the work.
 *
 * Arial carries no Bengali glyphs, so font fallback resolves per character
 * without being told: Latin takes Arial, Bengali falls through to the Bangla
 * faces behind it. There is deliberately no separate Bangla stack to select
 * between. Choosing a face per block meant a single Bengali word inside an
 * English paragraph, `টাকা` in the translated letter, set that entire
 * paragraph in the Bangla face while the paragraphs either side of it stayed
 * Arial, which is exactly the mixed-typeface look this is supposed to prevent.
 */
const FACE = "Arial,Helvetica,'Noto Sans Bengali','Hind Siliguri','Kohinoor Bangla','Bangla MN',sans-serif"

/** One size for every line of the letter, signature included. */
const SIZE = 16

const esc = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/**
 * Which script a block is *written in*, which is not the same as which scripts
 * appear in it. This now decides leading only, never the typeface.
 *
 * A quarter, because both halves of a bilingual letter quote the other: the
 * English paragraph names টাকা, the Bangla paragraphs carry somossha.me and the
 * odd English term. Mere presence is worthless as a signal; proportion is not.
 */
const isBangla = (s: string): boolean => {
  const bn = (s.match(/[ঀ-৿]/g) ?? []).length
  const latin = (s.match(/[A-Za-z]/g) ?? []).length
  return bn > 0 && bn / (bn + latin) > 0.25
}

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
      // A campaign `?src=` still renders as the wordmark. Without this the
      // attributed URL prints raw in the letter, which is ugly enough that the
      // last round shipped unattributed and is now unmeasurable forever.
      const label = /^https?:\/\/somossha\.me\/?(\?[^\s]*)?$/i.test(trimmed) ? nameHtml() : ink(trimmed)
      return link(trimmed, label) + tail
    }
    if (mail) return link(`mailto:${mail}`, ink(mail))
    return link(SITE, nameHtml())
  })
}

/**
 * ONE KIND OF EMPHASIS: a highlight on a warm tint. Not bold, not underlined.
 *
 * `==text==` and `**text**` both produce it. Two syntaxes because the drafts
 * were written with `**`, one treatment because a letter that emphasises three
 * different ways has emphasised nothing. Bold in a letter to a government
 * office reads as shouting; an underline competes with the links.
 *
 * It marks whole sentences more often than single words. The reader to design
 * for is an aide skimming for what is being asked and what it will cost, so
 * the lines that must survive that skim are the ask, the disclaimer that no
 * money and no endorsement are wanted, and what the office gets back.
 */
const HILITE = '#ffe7dc'

const mark = `<span style="background:${HILITE};color:${BRAND.ink};padding:2px 4px">$1</span>`

const emphasise = (s: string): string =>
  s.replace(/==([^=]+)==/g, mark).replace(/\*\*([^*]+)\*\*/g, mark)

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

/**
 * A table is a block whose every line is a pipe row. Checked before isStack,
 * because a table of short cells satisfies both and the stack branch would
 * render the pipes literally.
 */
const isTable = (lines: string[]): boolean =>
  lines.length > 1 && lines.every(l => l.startsWith('|'))

const cellsOf = (line: string): string[] =>
  line.replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim())

/** `| --- | --- |` is markdown furniture, not a row of content. */
const rowsOf = (lines: string[]): string[][] =>
  lines.map(cellsOf).filter(r => !r.every(c => /^-{2,}$/.test(c)))

export function renderPitch(raw: string): Pitch {
  const { to, cc, subject, blocks } = parsePitch(raw)

  const htmlBlocks = blocks.map(block => {
    const lines = block.split('\n').map(l => l.trim())
    // Size is identical across the letter; a Bengali paragraph only gets more
    // leading, because the matra above and the conjuncts below collide at the
    // leading that suits Latin.
    const lead = isBangla(block) ? 1.95 : 1.75

    if (/^-{3,}$/.test(block)) {
      return `<div style="padding:18px 0 34px"><div style="border-top:1px solid ${BRAND.line};font-size:0;line-height:0">&nbsp;</div></div>`
    }

    if (isTable(lines)) {
      const [head, ...body] = rowsOf(lines)
      const width = Math.round(100 / head.length)
      // Header cells carry the same warm tint the highlight uses, so the table
      // reads as part of the letter rather than as pasted-in data. No zebra
      // striping and no heavier rule under the header: one border weight, and
      // the tint is the only thing distinguishing a header from a cell.
      const cell = (text: string, header: boolean): string =>
        `<td width="${width}%" style="padding:11px 14px;border:1px solid ${BRAND.line};vertical-align:top;` +
        `font:${SIZE}px/${lead} ${FACE};color:${BRAND.ink}${header ? `;background:${HILITE}` : ''}">` +
        linkify(emphasise(esc(text))) + '</td>'
      return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" ' +
        'style="border-collapse:collapse;width:100%;margin:4px 0 26px">' +
        `<tr>${head.map(c => cell(c, true)).join('')}</tr>` +
        body.map(r => `<tr>${head.map((_, i) => cell(r[i] ?? '', false)).join('')}</tr>`).join('') +
        '</table>'
    }

    if (isStack(lines)) {
      // Signature and address blocks keep their own line breaks, and sit
      // slightly muted so the argument above them stays the loudest thing.
      // Same size as the body: muting is the colour's job, not the size's.
      return `<p style="margin:0 0 6px;font:${SIZE}px/${lead} ${FACE};color:${BRAND.soft}">` +
        lines.map(l => linkify(emphasise(esc(l)))).join('<br>') + '</p>'
    }
    const flowed = lines.join(' ')
    return `<p style="margin:0 0 22px;font:${SIZE}px/${lead} ${FACE};color:${BRAND.ink}">` +
      linkify(emphasise(esc(flowed))) + '</p>'
  }).join('\n      ')

  // Plain text keeps the paragraphs and drops the author's hard wraps, so the
  // recipient's client wraps to their window rather than to a 72-column ghost.
  const text = blocks.map(b => {
    const lines = b.split('\n').map(l => l.trim())
    if (/^-{3,}$/.test(b)) return '·  ·  ·'
    // A table becomes one labelled list per column, not ASCII columns. Bengali
    // is proportional in every mail client that matters and its conjuncts do
    // not occupy one cell each, so padding to a column width aligns nothing and
    // arrives as ragged noise. Transposing keeps the pairing legible instead.
    if (isTable(lines)) {
      const [head, ...body] = rowsOf(lines)
      return head.map((h, i) => [h, ...body.map(r => `  - ${r[i] ?? ''}`)].join('\n')).join('\n\n')
    }
    return isStack(lines) ? lines.join('\n') : lines.join(' ')
  }).join('\n\n').replace(/\*\*|==/g, '')

  // The card fills the reading pane rather than sitting as a narrow column in
  // a field of grey. Capped at 1040 and carrying wide side padding, because a
  // letter set edge to edge across a maximised window is a 140-character line
  // and unreadable; the padding is what keeps the measure sane while the paper
  // still occupies the page.
  const html = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;background:#f6f6f4">
  <tr><td align="center" style="padding:24px 10px 40px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;width:100%;max-width:1040px;background:${BRAND.paper};border:1px solid ${BRAND.line}">

      <tr><td style="padding:48px 76px 0" align="center">
        <div style="font:400 32px/1.15 ${FACE};color:${BRAND.orange};letter-spacing:.02em">সমস্যা</div>
        <div style="margin-top:8px;font:11px/1.4 ${FACE};letter-spacing:.2em">${link(SITE, nameHtml(true))}</div>
      </td></tr>

      <tr><td style="padding:30px 76px 0">
        <div style="border-top:1px solid ${BRAND.line};font-size:0;line-height:0">&nbsp;</div>
      </td></tr>

      <tr><td style="padding:34px 76px 54px">
      ${htmlBlocks}
      </td></tr>

    </table>
  </td></tr>
</table>`

  return { to: to ?? '', cc, subject, text, html }
}
