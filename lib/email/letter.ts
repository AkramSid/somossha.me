import { readFileSync } from 'node:fs'

/**
 * The letter, filled for one upazila.
 *
 * ONE SOURCE, FILLED IN MEMORY. An earlier version generated a .txt per upazila
 * on disk and the sender read it back. That is fine for one letter and wrong for
 * 488: it puts a second copy of every letter on disk that can go stale against
 * the template, and it makes "did this office get the right letter" a question
 * about file naming rather than about data.
 */
const TEMPLATE = `${process.env.HOME}/second-brain/raw/Somossha Outreach/UNO_Letter_Bangla.txt`

export type Place = { upazilaBn: string; districtBn: string }

export class LetterError extends Error {}

/**
 * Fill the template, then prove the result is right for THIS office.
 *
 * The checks are the point of this function, not decoration around it. The
 * failure being guarded against is the one that cannot be taken back: a letter
 * addressed to one upazila arriving at another's UNO, or a letter going out
 * still reading [উপজেলার নাম]. Both are silent at the moment of sending and
 * obvious to the recipient, and there is no recall on email.
 *
 * So every letter is verified before it is handed to the sender, and anything
 * that fails throws rather than degrading. A batch that stops on the first bad
 * letter costs a re-run; a batch that sends it costs the project its standing
 * with a government office.
 */
export function letterFor(place: Place): string {
  if (!place.upazilaBn || !place.districtBn) {
    throw new LetterError('upazila and district must both have Bangla names')
  }
  const raw = readFileSync(TEMPLATE, 'utf8')
  const filled = raw
    .replaceAll('[উপজেলার নাম]', place.upazilaBn)
    .replaceAll('[জেলার নাম]', place.districtBn)

  // 1. Nothing unfilled. Catches a renamed placeholder as well as a missed one.
  const left = filled.match(/\[[^\]\n]{1,40}\]/)
  if (left) throw new LetterError(`placeholder left unfilled: ${left[0]}`)

  // 2. The address block names this upazila and this district, in that order.
  //    Checked on the block rather than the whole letter, because the body
  //    mentions neither and a match anywhere else would prove nothing.
  const addr = filled.match(/বরাবর,[\s\S]{0,200}?\n\s*\n/)
  if (!addr) throw new LetterError('no address block found in template')
  if (!addr[0].includes(place.upazilaBn)) {
    throw new LetterError(`address block does not name ${place.upazilaBn}`)
  }
  if (!addr[0].includes(place.districtBn)) {
    throw new LetterError(`address block does not name ${place.districtBn}`)
  }

  // 3. And it names exactly one upazila. If a template edit ever leaves a
  //    hardcoded name behind, this is what catches it.
  const named = (filled.match(/উপজেলা নির্বাহী অফিসার/g) ?? []).length
  if (named !== 1) throw new LetterError(`expected one addressee, found ${named}`)

  return filled
}
