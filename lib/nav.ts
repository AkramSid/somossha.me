import type { Strings } from '@/lib/i18n'

/**
 * The one nav list.
 *
 * The header, the footer and the mobile menu all read from here. They used to
 * keep their own copies, which is how the mobile menu came to be missing
 * দপ্তর while the header had it.
 *
 * `icon` is a key, not markup: this module is imported by a server component,
 * so it stays data only. `components/MobileReportMenu.tsx` maps the key to an
 * SVG.
 */

export type NavIcon = 'ledger' | 'data' | 'grid' | 'offices' | 'petitions' | 'track' | 'served' | 'fee'

export type NavItem = {
  href: string
  icon: NavIcon
  label: (s: Strings) => string
  desc: (s: Strings) => string
}

export const NAV: readonly NavItem[] = [
  { href: '/',         icon: 'ledger',    label: s => s.nav.ledger,    desc: s => s.nav.desc.ledger },
  { href: '/explore',  icon: 'data',      label: s => s.nav.data,      desc: s => s.nav.desc.data },
  // Second, and deliberately high. It is the only page on this site that is
  // useful to somebody who has never heard of the project and has nothing to
  // report, which makes it the entrance. See lib/registry/charter.ts.
  { href: '/fee',      icon: 'fee',       label: s => s.nav.fee,       desc: s => s.nav.desc.fee },
  // Between the charts and the office list, because it is the bridge: the same
  // index the office cards carry, laid out over places instead.
  { href: '/transparency', icon: 'grid', label: s => s.nav.grid, desc: s => s.nav.desc.grid },
  { href: '/offices',  icon: 'offices',   label: s => s.nav.offices,   desc: s => s.nav.desc.offices },
  { href: '/petition', icon: 'petitions', label: s => s.nav.petitions, desc: s => s.nav.desc.petitions },
  { href: '/track',    icon: 'track',     label: s => s.nav.track,     desc: s => s.nav.desc.track },
  // The positive path. In the nav rather than tucked into a footer because it
  // is the denominator for every rate on the site: if nobody finds it, every
  // percentage the front page prints is computed over complaints alone.
  { href: '/served',   icon: 'served',    label: s => s.nav.served,    desc: s => s.nav.desc.served },
]

/** Resolved for one language: `{ href, icon, label, desc }`. */
export const navLinks = (s: Strings) =>
  NAV.map(n => ({ href: n.href, icon: n.icon, label: n.label(s), desc: n.desc(s) }))
