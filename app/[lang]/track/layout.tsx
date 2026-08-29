/**
 * Metadata only. `page.tsx` here is a client component and cannot export any,
 * and this route should not be indexed: it is a lookup form with nothing to
 * rank on, and it is the one endpoint on the site that can confirm a given
 * address filed a given complaint. robots.txt keeps crawlers off it; this keeps
 * it out of an index it was linked into from somewhere else.
 */
export const metadata = { robots: { index: false, follow: false } }

export default function TrackLayout({ children }: { children: React.ReactNode }) {
  return children
}
