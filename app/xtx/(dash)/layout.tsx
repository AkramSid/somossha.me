import { redirect } from 'next/navigation'
import { currentSession } from '@/lib/admin-auth'
import { Wordmark } from '@/components/Logo'
import { Nav } from '../ui/Nav'
import { AutoRefresh } from '../ui/AutoRefresh'

/**
 * The signed-in shell. A route group, so /login and /verify/* keep the bare
 * root layout: a sidebar full of section links on a page reachable without a
 * token would advertise the shape of this dashboard to anyone who finds the
 * host, and those pages are deliberately reachable by anyone.
 *
 * The session check lives HERE rather than in each page. A new section added
 * under this group is signed-in by default, which is the direction a mistake
 * should fall.
 */
export default async function DashLayout({ children }: { children: React.ReactNode }) {
  if (!(await currentSession())) redirect('/login')

  return (
    <div className="xtx-shell">
      <aside className="xtx-side">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '0 18px 16px' }} className="xtx-side-brand">
          <Wordmark className="h-5 w-auto" />
          <span className="xtx-label">admin</span>
        </div>
        <Nav />
      </aside>

      <div className="xtx-main">
        <header className="xtx-bar">
          <span className="xtx-label">somossha.me</span>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <AutoRefresh seconds={30} />
            <form action="/logout" method="post">
              <button type="submit" className="xtx-ghost">Sign out</button>
            </form>
          </div>
        </header>
        <main className="xtx-body">{children}</main>
      </div>
    </div>
  )
}
