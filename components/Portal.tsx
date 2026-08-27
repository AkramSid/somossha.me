'use client'

import { createPortal } from 'react-dom'

/**
 * Renders children into `document.body`.
 *
 * For anything that must be positioned against the VIEWPORT from inside an
 * element that has a transform, filter or backdrop-filter. Each of those makes
 * its element a containing block for fixed descendants, so a `fixed inset-0`
 * scrim written inside the glass header covers the header strip and nothing
 * else, which is not a scrim.
 *
 * The document check is a plain render-time guard rather than a mounted flag set
 * from an effect: the effect version costs a second render on every open and
 * trips the cascading-render rule.
 *
 * CALLERS MUST MOUNT THIS ONLY ON INTERACTION. It renders nothing on the server
 * and something on the client, so a Portal left permanently in the tree is a
 * hydration mismatch, whatever its children do. Render it behind the state that
 * opens it.
 */
export default function Portal({ children }: { children: React.ReactNode }) {
  if (typeof document === 'undefined') return null
  return createPortal(children, document.body)
}
