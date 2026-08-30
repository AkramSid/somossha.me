/**
 * The one address this site publishes.
 *
 * It is deliberately not labelled "contact" or "email" anywhere it appears. A
 * contact link is furniture and gets scrolled past; a question gets answered.
 * So the label is always a question and this is the answer to it.
 *
 * The same address is the `public` mail identity in lib/mail.ts, which is what
 * every notification the site sends already comes from. A reply to any of them
 * lands in the same place as a reply to this, which is the point: one mailbox,
 * so nothing addressed to Somossha can arrive somewhere nobody reads.
 */
export const ASK = 'somossha@somossha.me'
export const ASK_HREF = `mailto:${ASK}`
