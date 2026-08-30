import { button, callout, factsTable, heading, para, shell, SITE } from './shell'

/**
 * The invitation an upazila administration receives. Sent from ops@.
 *
 * THE BODY IS THE LETTER, not a summary of it. An earlier version was a short
 * covering note with the formal letter attached, on the reasoning that a UNO
 * reads one screen and decides. That reasoning was wrong in one specific way:
 * an attachment from an unknown sender is the thing a cautious officer is least
 * likely to open, so the covering note moved the actual proposal behind the
 * highest barrier in the message. The letter is the argument. It goes in the
 * body, where it is read, and it is attached as well for the officer who needs
 * a document to file.
 *
 * ONE SOURCE OF TRUTH. The text arrives as `letterText`, already filled for
 * this upazila by the same generator that produces the PDF and the docx, so the
 * mail and the enclosure cannot drift into saying different things. Nothing in
 * this file rewrites the letter's words.
 *
 * The letterhead block is dropped because the shell already carries it, and
 * everything from বরাবর onward is rendered as-is.
 */

export type InviteArgs = {
  /** The filled letter, exactly as generated. Letterhead block included; it is
   *  stripped here rather than at the source so the .txt stays a whole letter. */
  letterText: string
  upazilaBn: string
  upazilaEn: string
  /** The upazila's own view on the ledger. */
  placeUrl: string
  /**
   * The specimen report, the same one for every upazila.
   *
   * It is introduced as an illustration of the format, never as an accusation
   * the recipient must answer. The office's own reply request is a separate
   * mail carrying a separate token, and that is the only mail on this site that
   * asks anyone to respond to anything.
   */
  sample?: {
    id: string
    subject: string
    officeBn: string
    officialFee: string
    amountPaid: string
    reportUrl: string
  }
  /** Printed verbatim below the letter when the sender has a personal or family
   *  connection to an office the specimen concerns. Costs a sentence; not
   *  saying it costs the ledger the only asset it has. */
  disclosure?: string
}

export type Built = { subject: string; html: string; text: string }

/**
 * The letter's own layout, carried into HTML and into the plain-text part.
 *
 * A block's line breaks are either meaningful or they are an artefact of
 * wrapping a text file at 78 columns, and the two have to be told apart or the
 * letter arrives wrong in one direction or the other. Three cases:
 *
 *  - The address block. Flush left, and every break is real: "বরাবর," and the
 *    designation and the upazila and the district are four lines of an address,
 *    not a sentence. Joining them produced the whole address on one running
 *    line, which no officer reads as a correctly addressed letter.
 *  - Indented blocks: the subject, the lettered sub-clauses, the signature, the
 *    enclosures. A break before a marker (ক, খ, ১, ২) starts a new item and is
 *    kept; a break inside one item is a wrap and is closed up, so a clause
 *    reflows to the reader's own column width instead of breaking where a
 *    monospace file happened to end.
 *  - Everything else is prose and is rejoined.
 */
const MARKER = /^([ক-হ]\)|[০-৯]+[।)])/

type Block = { indented: boolean; items: string[] }

function layout(text: string): Block[] {
  return splitBlocks(text).map(lines => {
    const trimmed = lines.map(l => l.trim())
    if (trimmed[0].startsWith('বরাবর')) return { indented: false, items: trimmed }
    if (!lines.some(l => l.length - l.trimStart().length >= 4)) {
      return { indented: false, items: [trimmed.join(' ')] }
    }
    const items: string[] = []
    for (const t of trimmed) {
      if (!items.length || MARKER.test(t)) items.push(t)
      else items[items.length - 1] += ' ' + t
    }
    return { indented: true, items }
  })
}

function letterHtml(text: string): string {
  return layout(text).map(({ indented, items }) => {
    const pad = indented ? 'padding-left:22px;' : ''
    return `<p style="margin:0 0 14px;${pad}font:15px/1.8 ${FONT};color:#3d3d40">`
         + items.map(esc).join('<br>') + '</p>'
  }).join('')
}

function letterPlain(text: string): string {
  return layout(text)
    .map(({ indented, items }) => items.map(i => (indented ? `    ${i}` : i)).join('\n'))
    .join('\n\n')
}

/** Blocks after the letterhead. The shell carries the masthead already. */
function splitBlocks(text: string): string[][] {
  const out: string[][] = []
  let cur: string[] = []
  for (const ln of text.split('\n')) {
    if (ln.trim()) cur.push(ln)
    else { if (cur.length) out.push(cur); cur = [] }
  }
  if (cur.length) out.push(cur)
  const start = out.findIndex(b => b[0].trim().startsWith('সূত্র'))
  return start > 0 ? out.slice(start) : out
}

const FONT = "'Noto Sans Bengali','Kohinoor Bangla',-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"

export function unoInvite(a: InviteArgs): Built {
  const bn = [
    letterHtml(a.letterText),
    ...(a.sample ? [
      heading('নমুনা প্রতিবেদন'),
      para('প্রতিবেদনের গঠনটি কেমন, তা দেখানোর জন্য একটি প্রকাশিত এন্ট্রি সংযুক্ত করা হলো। এটি আপনার উপজেলার বিষয়ে কোনো অনুরোধ নয়; সব উপজেলায় একই নমুনা পাঠানো হচ্ছে।'),
      factsTable([
        { label: 'প্রতিবেদন আইডি', value: esc(a.sample.id), strong: true },
        { label: 'বিষয়', value: esc(a.sample.subject) },
        { label: 'দপ্তর', value: esc(a.sample.officeBn) },
        { label: 'সরকারি নির্ধারিত ফি', value: esc(a.sample.officialFee) },
        { label: 'প্রদত্ত অর্থ', value: esc(a.sample.amountPaid), strong: true },
      ]),
      para('এটি একজন নাগরিকের নিজস্ব বিবরণ, কোনো তদন্তপ্রাপ্ত বা প্রমাণিত সিদ্ধান্ত নয়। আপত্তি জানানোর ব্যবস্থা রয়েছে এবং নির্দিষ্টসংখ্যক আপত্তিতে এন্ট্রিটি স্বয়ংক্রিয়ভাবে জনসমক্ষ থেকে সরে যায়।', true),
    ] : []),
    button(a.placeUrl, `${a.upazilaBn} উপজেলার তথ্য দেখুন`),
    ...(a.disclosure ? [callout(esc(a.disclosure))] : []),
  ].join('')

  return {
    subject: `${a.upazilaBn} উপজেলা · নাগরিক সেবা সংক্রান্ত তথ্য পর্যবেক্ষণে বিনামূল্যের প্ল্যাটফর্ম ব্যবহারের প্রস্তাব`,
    html: shell({
      contact: 'ops@somossha.me',
      preheader: `${a.upazilaEn}: a free citizens' service ledger, with a right of reply for your office.`,
      body: bn,
      footer: 'এটি একটি একবারের পরিচিতিমূলক বার্তা। উত্তরে জানালে আর কোনো বার্তা পাঠানো হবে না।<br>A one-off introduction from somossha.me. Reply and we will not write again. ops@somossha.me',
    }),
    text: [
      letterPlain(a.letterText),
      '',
      ...(a.sample ? [
        '── নমুনা প্রতিবেদন ──',
        'প্রতিবেদনের গঠন দেখানোর জন্য সংযুক্ত। এটি আপনার উপজেলার বিষয়ে কোনো অনুরোধ নয়।',
        '',
        `  প্রতিবেদন আইডি: ${a.sample.id}`,
        `  বিষয়: ${a.sample.subject}`,
        `  দপ্তর: ${a.sample.officeBn}`,
        `  সরকারি নির্ধারিত ফি: ${a.sample.officialFee} · প্রদত্ত অর্থ: ${a.sample.amountPaid}`,
        `  ${a.sample.reportUrl}`,
        '',
        'এটি নাগরিকের নিজস্ব বিবরণ, কোনো তদন্তপ্রাপ্ত সিদ্ধান্ত নয়।',
        '',
      ] : []),
      `${a.upazilaBn} উপজেলার তথ্য: ${a.placeUrl}`,
      ...(a.disclosure ? ['', a.disclosure] : []),
      '',
      `somossha.me | ops@somossha.me | ${SITE}`,
    ].join('\n'),
  }
}

/** The letter is ours, but the specimen's subject is a citizen's free text
 *  landing in HTML mail. Escape everything rather than reason about which. */
function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}
