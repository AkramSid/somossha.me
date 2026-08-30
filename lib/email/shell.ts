/**
 * HTML email shell.
 *
 * Constraints that shape every choice here, none of them negotiable:
 *  - Tables, not flexbox or grid. Outlook renders through Word's engine.
 *  - Inline styles only. Gmail strips <style> blocks in many contexts.
 *  - The logo is a hosted PNG, not inline SVG. Gmail strips SVG entirely, and
 *    data: URIs in <img> are blocked too, so a raster on our own domain is the
 *    only thing that reliably renders.
 *  - The design must still read with images switched off, which most clients do
 *    by default for an unknown sender. The orange bar is a <td> background
 *    colour and the brand name is live text, so a blocked image costs nothing.
 *  - Every message ships a plain-text alternative alongside the HTML.
 */

export const BRAND = {
  orange: '#ff3d00',
  deep:   '#eb4f27',
  ink:    '#111111',
  soft:   '#3d3d40',
  mute:   '#71717a',
  line:   '#e4e4e7',
  tint:   '#fff1ec',
  paper:  '#ffffff',
} as const

export const SITE = 'https://somossha.me'

const FONT = "'Noto Sans Bengali','Kohinoor Bangla','Bangla MN',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"

export type Lang = 'bn' | 'en'
export type Fact = { label: string; value: string; strong?: boolean }

export function factsTable(facts: Fact[]): string {
  if (!facts.length) return ''
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:0 0 24px">
    ${facts.map(f => `<tr>
      <td style="padding:11px 0;border-bottom:1px solid ${BRAND.line};font:14px ${FONT};color:${BRAND.mute};vertical-align:top">${f.label}</td>
      <td style="padding:11px 0;border-bottom:1px solid ${BRAND.line};font:${f.strong ? '700 ' : ''}15px ${FONT};color:${f.strong ? BRAND.orange : BRAND.ink};text-align:right;vertical-align:top">${f.value}</td>
    </tr>`).join('')}
  </table>`
}

/** The big monospaced report id. The one thing a reporter must not lose. */
export function idBlock(id: string, caption: string): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:0 0 24px">
    <tr><td style="background:${BRAND.tint};border:2px solid ${BRAND.orange};border-radius:10px;padding:20px 24px;text-align:center">
      <div style="font:12px ${FONT};color:${BRAND.soft};letter-spacing:.06em;text-transform:uppercase;margin-bottom:6px">${caption}</div>
      <div style="font:700 34px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:${BRAND.orange};letter-spacing:.22em">${id}</div>
    </td></tr></table>`
}

export function button(href: string, label: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:0 0 8px">
    <tr><td style="background:${BRAND.orange};border-radius:8px">
      <a href="${href}" style="display:inline-block;padding:13px 26px;font:600 15px ${FONT};color:#ffffff;text-decoration:none">${label}</a>
    </td></tr></table>`
}

export const heading = (t: string): string =>
  `<h1 style="margin:0 0 14px;font:800 22px/1.35 ${FONT};color:${BRAND.ink};letter-spacing:-.01em">${t}</h1>`

export const para = (t: string, muted = false): string =>
  `<p style="margin:0 0 14px;font:15px/1.65 ${FONT};color:${muted ? BRAND.mute : BRAND.soft}">${t}</p>`

export const callout = (t: string): string =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:0 0 20px">
    <tr><td style="background:${BRAND.tint};border-left:4px solid ${BRAND.orange};border-radius:0 8px 8px 0;padding:14px 18px;font:14px/1.65 ${FONT};color:${BRAND.soft}">${t}</td></tr></table>`

/** Small caps rule separating the Bengali and English halves. */
export const langRule = (label: string): string =>
  // THE LABEL SITS IN THE MIDDLE OF THE RULE, with an equal half on each side.
  // It used to be a single full-width rule cell with the label pushed against
  // the right margin, which reads as a line that ran out of room rather than as
  // a divider, and the rule floated above the label's baseline because a
  // zero-height cell has nothing to align to.
  //
  // Three cells: two 50% rules and the label between them. `vertical-align:
  // middle` on all three is what puts the rule through the label's centre in
  // Outlook's Word engine as well as everywhere else. The label is brand
  // orange, because this is the one structural mark inside the message body
  // and grey made it read as another caption.
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:32px 0 20px">
    <tr>
      <td width="50%" style="width:50%;border-top:1px solid ${BRAND.line};font-size:0;line-height:0;vertical-align:middle">&nbsp;</td>
      <td style="padding:0 14px;white-space:nowrap;font:600 11px ${FONT};color:${BRAND.orange};letter-spacing:.14em;text-transform:uppercase;vertical-align:middle">${label}</td>
      <td width="50%" style="width:50%;border-top:1px solid ${BRAND.line};font-size:0;line-height:0;vertical-align:middle">&nbsp;</td>
    </tr></table>`

/**
 * Wraps body HTML in the branded frame.
 * `preheader` is the grey line an inbox shows beside the subject. Left unset it
 * leaks the first words of the markup instead, which looks broken.
 */
export function shell(opts: {
  body: string
  preheader: string
  footer: string
  /** Published contact for THIS message. Citizen mail must show somossha@;
   *  ops@ is operations only and must never appear in public-facing mail. */
  contact: string
}): string {
  return `<!doctype html>
<html lang="bn"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light only">
<title>সমস্যা</title>
</head>
<body style="margin:0;padding:0;background:#f4f4f5">
<div style="display:none;font-size:1px;color:#f4f4f5;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden">${opts.preheader}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;background:#f4f4f5">
<tr><td align="center" style="padding:28px 12px">

  <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="border-collapse:collapse;width:600px;max-width:100%;background:${BRAND.paper};border-radius:14px;overflow:hidden">

    <tr><td bgcolor="${BRAND.orange}" style="background:${BRAND.orange};padding:22px 30px">
      <img src="${SITE}/email-header.png" width="200" height="77" alt="সমস্যা"
           style="display:block;border:0;outline:none;width:200px;height:auto;max-width:200px">
      <div style="padding-top:10px;font:14px ${FONT};color:#ffe4dc">সমস্যাই সব সমস্যার সমাধান। A citizen's ledger.</div>
    </td></tr>

    <tr><td style="padding:32px 30px 28px">${opts.body}</td></tr>

    <tr><td style="background:#fafafa;border-top:1px solid ${BRAND.line};padding:22px 30px">
      <p style="margin:0 0 10px;font:12px/1.7 ${FONT};color:${BRAND.mute}">${opts.footer}</p>
      <p style="margin:0;font:12px/1.7 ${FONT};color:${BRAND.mute}">
        <!-- The wordmark carries the brand SPLIT, not the brand colour: the
             name in ink and the TLD in orange, which is how it is set
             everywhere else. Flat orange made the domain read as one more
             link in a footer of links rather than as the signature. Two
             spans inside one anchor, because a client that strips the spans
             still has a working link. -->
        <a href="${SITE}" style="text-decoration:none"><span style="color:${BRAND.ink};font-weight:600">somossha</span><span style="color:${BRAND.orange};font-weight:600">.me</span></a>
        &nbsp;&middot;&nbsp;
        <a href="mailto:${opts.contact}" style="color:${BRAND.orange};text-decoration:none">${opts.contact}</a>
      </p>
    </td></tr>

  </table>

  <p style="margin:16px 0 0;font:11px/1.6 ${FONT};color:#9a9aa2;max-width:600px">
    সমস্যা একটি স্বাধীন নাগরিক হিসাব, কোনো সরকারি অভিযোগ কর্তৃপক্ষ নয়।<br>
    Somossha is an independent citizens' ledger, not a government complaints authority.
  </p>

</td></tr></table>
</body></html>`
}
