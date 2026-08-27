'use client'

import { useState } from 'react'
import EvidenceCard, { type Shot } from '@/components/EvidenceCard'
import Lightbox from '@/components/Lightbox'
import type { Lang } from '@/lib/i18n'

/**
 * The evidence on a complaint page.
 *
 * ---------------------------------------------------------------------------
 * WHY THIS EXISTS
 * ---------------------------------------------------------------------------
 * Each card used to be an `<a href={signedUrl} target="_blank">`. Clicking a
 * photograph therefore left the site and dropped the reader on the raw file in
 * Supabase storage, where the browser's own image view offers Save As, the URL
 * bar holds a link that works for anyone it is pasted to for the next half
 * hour, and the page they were reading is gone. The photograph is the evidence;
 * it belongs on the page it is evidence for.
 *
 * So the anchor is a button, and the photograph opens over the page instead.
 * That also means there is one place holding the whole set, which is what lets
 * the lightbox step between them; a card cannot do that on its own, which is
 * why this wrapper owns the state rather than the card.
 *
 * On what this does and does not prevent, see the note in EvidenceCard.
 */
export default function EvidenceGallery({ shots, lang }: { shots: Shot[]; lang: Lang }) {
  const [at, setAt] = useState<number | null>(null)

  // Only images go in the lightbox. A PDF has no rendering here, so its card
  // keeps its own link; the index below is over the images alone, or stepping
  // from photograph three would land on a blank frame.
  const images = shots.filter(s => s.kind === 'image' && s.url)

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        {shots.map(shot => {
          const i = images.findIndex(x => x.id === shot.id)
          return (
            <EvidenceCard
              key={shot.id}
              shot={shot}
              lang={lang}
              onOpen={i >= 0 ? () => setAt(i) : undefined}
            />
          )
        })}
      </div>

      {at !== null && images[at] && (
        <Lightbox
          shots={images.map(s => ({ id: s.id, url: s.url, thumb: s.thumb, caption: s.caption }))}
          index={at}
          onIndex={setAt}
          onClose={() => setAt(null)}
          lang={lang}
        />
      )}
    </>
  )
}
