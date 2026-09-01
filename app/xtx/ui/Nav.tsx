'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

/**
 * The dashboard's own nav. One list, the same discipline as lib/nav.ts on the
 * public site: the sidebar and the mobile row read this array, so a section
 * cannot exist in one and be missing from the other.
 */
export const SECTIONS = [
  { href: '/', label: 'Overview', hint: 'traffic, reports and outreach at a glance' },
  { href: '/reports', label: 'Reports', hint: 'every filed report, and anything pulled' },
  { href: '/outreach', label: 'Outreach', hint: '509 offices, who was reached' },
  { href: '/mail', label: 'Mail', hint: 'every message this project has sent' },
  { href: '/replies', label: 'Replies', hint: 'what offices and agencies wrote back' },
  { href: '/data', label: 'Exports', hint: 'every dataset as CSV' },
] as const

export function Nav() {
  const path = usePathname()
  return (
    <nav className="xtx-nav">
      {SECTIONS.map(s => {
        const active = s.href === '/' ? path === '/' : path.startsWith(s.href)
        return (
          <Link key={s.href} href={s.href} className={active ? 'xtx-nav-item is-active' : 'xtx-nav-item'}>
            {s.label}
          </Link>
        )
      })}
    </nav>
  )
}
