import { Mark } from '@/components/Logo'

/**
 * The constructed-line diagram for the sign-in flow, drawn once and shared by
 * login/waiting/invalid so the three states of one flow read as one thing.
 *
 * The shape is literal, not decorative-for-its-own-sake: two labelled nodes
 * (the two inboxes) run dashed lines in from the frame edges, both terminate
 * on the mark at centre, and the outer frame's corner handles read as "this
 * whole thing is one sealed circuit" -- which is exactly what the two-inbox
 * check is. `lit` says which half, if any, has already been confirmed.
 */
export function BrandDiagram({ lit }: { lit?: 'login' | 'factor' | 'both' }) {
  const leftLit = lit === 'login' || lit === 'both'
  const rightLit = lit === 'factor' || lit === 'both'
  const on = 'var(--color-brand)'
  const off = 'var(--color-line)'

  return (
    <svg viewBox="0 0 1000 360" width="100%" height="auto" role="presentation" aria-hidden="true">
      <rect x="24" y="24" width="952" height="312" fill="none" stroke={off} strokeWidth="1.5" />
      {[[24, 24], [976, 24], [24, 336], [976, 336]].map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x - 5} y={y - 5} width="10" height="10" fill="none" stroke={off} strokeWidth="1.5" />
      ))}

      {/* left node: ops@somossha.me */}
      <line x1="24" y1="180" x2="230" y2="180" stroke={off} strokeWidth="1.5" strokeDasharray="5 6" />
      <circle cx="230" cy="180" r="4" fill={leftLit ? on : 'var(--color-ink-mute)'} />
      <line x1="234" y1="178" x2="330" y2="130" stroke={leftLit ? on : off} strokeWidth="1.5" strokeDasharray={leftLit ? undefined : '5 6'} />
      <rect x="90" y="150" width="150" height="34" fill="none" stroke={off} strokeWidth="1.5" />
      <text x="165" y="171" textAnchor="middle" fontSize="14" fontFamily="ui-monospace, monospace" fill="var(--color-ink-soft)">
        ops@somossha.me
      </text>

      {/* right node: developer@pliho.com */}
      <line x1="976" y1="180" x2="770" y2="180" stroke={off} strokeWidth="1.5" strokeDasharray="5 6" />
      <circle cx="770" cy="180" r="4" fill={rightLit ? on : 'var(--color-ink-mute)'} />
      <line x1="766" y1="178" x2="670" y2="230" stroke={rightLit ? on : off} strokeWidth="1.5" strokeDasharray={rightLit ? undefined : '5 6'} />
      <rect x="760" y="150" width="176" height="34" fill="none" stroke={off} strokeWidth="1.5" />
      <text x="848" y="171" textAnchor="middle" fontSize="14" fontFamily="ui-monospace, monospace" fill="var(--color-ink-soft)">
        developer@pliho.com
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
