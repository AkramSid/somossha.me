import Link from 'next/link'
import { US_SERVICES } from '@/lib/registry/us-charter'

/**
 * The US edition landing: the whole US surface, one screen. The charters are
 * the useful part at zero reports (see the header of lib/registry/us-charter.ts
 * for why), so they lead; the office directory is the browse; the report
 * promise is last and small.
 */
export default function UsLanding() {
  return (
    <main className="us-shell">
      <h1>Somossha.me — US edition</h1>
      <p className="lead">
        The ledger for how much it really costs to deal with a federal or state
        office. The official numbers are published here, with their sources, and
        the real numbers are the missing half — that is what this site exists
        to collect.
      </p>

      <section>
        <h2>Official fees & timelines</h2>
        <ul className="fee-list">
          {US_SERVICES.map(svc => (
            <li key={svc.id}>
              <Link href={`/us/fee/${svc.id}`}>
                {svc.en}
                <small>{svc.leadEn}</small>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <div className="cards">
        <Link className="card" href="/us/offices">
          <strong>Offices</strong>
          <span>Federal, state and local agencies a report can name.</span>
        </Link>
        <Link className="card" href="/us/report">
          <strong>Report</strong>
          <span>A fee, a delay, or a refusal — the US form is the next milestone.</span>
        </Link>
      </div>

      <p className="note">
        US edition of somossha.me. The Bangladesh ledger keeps its own home at
        somossha.me. Region-routed by geo; this side serves US readers.
      </p>
    </main>
  )
}