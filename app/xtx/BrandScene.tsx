import { Mark } from '@/components/Logo'

/**
 * The constructed-line diagram for the sign-in flow, drawn once and shared by
 * login/waiting/invalid so the three states of one flow read as one thing.
 *
 * The shape is literal, not decorative-for-its-own-sake: two nodes (the two
 * inboxes) run dashed lines in from the frame edges, both terminate on the
 * mark at centre, and the outer frame's corner handles read as "this whole
 * thing is one sealed circuit" -- which is exactly what the two-inbox check
 * is. `lit` says which half, if any, has already been confirmed.
 *
 * Nodes are labelled A/B, not by address. This page is reachable by anyone,
 * signed in or not -- printing the real address here would hand an attacker
 * exactly what is worth phishing to reach this dashboard. Both links now go to
 * ops@, so the diagram's two nodes are two tokens rather than two inboxes.
 * Keeping them unlabelled is the last thing stopping the page from announcing
 * that a single mailbox is the whole gate.
 */
export function BrandDiagram({ lit, className }: { lit?: 'login' | 'factor' | 'both'; className?: string }) {
  const leftLit = lit === 'login' || lit === 'both'
  const rightLit = lit === 'factor' || lit === 'both'
  const on = 'var(--color-brand)'
  const off = 'var(--color-line)'

  return (
    /* The caller can cap the height against the viewport. preserveAspectRatio
       is the default, so a clamped height scales the drawing down and centres
       it rather than cropping anything off. */
    <svg viewBox="0 0 1000 360" width="100%" height="auto" className={className}
         role="presentation" aria-hidden="true">
      <rect x="24" y="24" width="952" height="312" fill="none" stroke={off} strokeWidth="1.5" />
      {[[24, 24], [976, 24], [24, 336], [976, 336]].map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x - 5} y={y - 5} width="10" height="10" fill="none" stroke={off} strokeWidth="1.5" />
      ))}

      {/* left node: the primary inbox, not named here */}
      <line x1="24" y1="180" x2="230" y2="180" stroke={off} strokeWidth="1.5" strokeDasharray="5 6" />
      <circle cx="230" cy="180" r="4" fill={leftLit ? on : 'var(--color-ink-mute)'} />
      <line x1="234" y1="178" x2="330" y2="130" stroke={leftLit ? on : off} strokeWidth="1.5" strokeDasharray={leftLit ? undefined : '5 6'} />
      <rect x="145" y="150" width="40" height="34" fill="none" stroke={off} strokeWidth="1.5" />
      <text x="165" y="171" textAnchor="middle" fontSize="14" fontFamily="ui-monospace, monospace" fill="var(--color-ink-soft)">
        A
      </text>

      {/* right node: the backup inbox, not named here */}
      <line x1="976" y1="180" x2="770" y2="180" stroke={off} strokeWidth="1.5" strokeDasharray="5 6" />
      <circle cx="770" cy="180" r="4" fill={rightLit ? on : 'var(--color-ink-mute)'} />
      <line x1="766" y1="178" x2="670" y2="230" stroke={rightLit ? on : off} strokeWidth="1.5" strokeDasharray={rightLit ? undefined : '5 6'} />
      <rect x="828" y="150" width="40" height="34" fill="none" stroke={off} strokeWidth="1.5" />
      <text x="848" y="171" textAnchor="middle" fontSize="14" fontFamily="ui-monospace, monospace" fill="var(--color-ink-soft)">
        B
      </text>

      {/* centre: both lines terminate on the mark */}
      <circle cx="500" cy="180" r="70" fill="none" stroke={leftLit && rightLit ? on : off} strokeWidth="1.5" strokeDasharray="3 5" />
      <Mark x="472" y="152" width="56" height="56" style={{ color: 'var(--color-brand)' }} faceFill="var(--color-paper)" />
    </svg>
  )
}

/** Big, quiet watermark in a corner. See Mark's own doc comment on where it's
 *  meant to sit: large and occluding, never competing with a wordmark. */
export function CornerMark() {
  return (
    <Mark
      className="pointer-events-none absolute -right-[6%] -bottom-[14%] h-auto w-[46%] text-brand opacity-[0.08]"
      faceFill="none"
    />
  )
}
