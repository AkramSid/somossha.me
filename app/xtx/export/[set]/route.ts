import { NextResponse } from 'next/server'
import { currentSession } from '@/lib/admin-auth'
import { loadReports } from '@/lib/model/admin-reports'
import { loadMail } from '@/lib/model/admin-mail'
import { loadAdminStats } from '@/lib/model/admin-stats'
import { toCsv, csvName, type Table } from '@/lib/cite'

/**
 * Every dataset behind this dashboard, as a CSV you can open in a spreadsheet.
 *
 *   /xtx/export/reports    every report, all columns, hidden ones included
 *   /xtx/export/flags      every flag, its reason, its note, and the decision
 *   /xtx/export/offices    all 509 upazilas: address, send, delivery state
 *   /xtx/export/mail       every message sent from somossha.me, with last_event
 *   /xtx/export/traffic    visitors and pageviews per day
 *
 * BEHIND THE SESSION, unlike /data/[set] which is deliberately public. These
 * carry hidden reports, flag notes and government email addresses, none of
 * which belong on an open route.
 *
 * THE CONTACT COLUMNS ARE NOT HERE AND MUST NOT BE ADDED. `contact_hash` and
 * `contact_sealed` are the sealed identity of someone who accused a named
 * public office. A CSV is the most forwardable object this project produces;
 * it goes into a spreadsheet, an email, a laptop that is not yours. The
 * loader never selects them, so there is nothing here to leak, and the right
 * place to keep it that way is REPORT_COLUMNS in lib/model/admin-reports.ts.
 */

export const dynamic = 'force-dynamic'

const SETS = ['reports', 'flags', 'offices', 'mail', 'traffic'] as const
type Set = (typeof SETS)[number]

const str = (v: unknown): string | number | null => {
  if (v === null || v === undefined) return null
  if (typeof v === 'number') return v
  if (Array.isArray(v)) return v.join(' | ')
  if (typeof v === 'boolean') return v ? 'yes' : 'no'
  return String(v)
}

async function build(set: Set): Promise<Table> {
  if (set === 'reports') {
    const { reports } = await loadReports()
    // Column order follows the first row rather than a hardcoded list, so a
    // column added by a future migration exports without touching this file.
    const skip = new Set(['flags', 'pressure', 'hiddenBy'])
    const keys = reports.length
      ? Object.keys(reports[0]).filter(k => !skip.has(k))
      : ['id', 'created_at', 'state']
    return {
      headers: [...keys, 'hidden_by', 'flags_counting'],
      rows: reports.map(r => [
        ...keys.map(k => str((r as Record<string, unknown>)[k])),
        r.hiddenBy.join(' | ') || null,
        r.pressure.map(p => `${p.reason} ${p.flaggers}/${p.threshold}`).join(' | ') || null,
      ]),
    }
  }

  if (set === 'flags') {
    const { reports } = await loadReports()
    return {
      headers: ['flag_id', 'report_id', 'report_state', 'reason', 'threshold', 'upheld', 'note', 'link', 'created_at', 'handled_at'],
      rows: reports.flatMap(r => r.flags.map(f => [
        f.id, f.reportId, r.state, f.reason,
        // The flagger hash is deliberately absent: it is a rate-limiting
        // identifier, not a fact about the report, and it does not travel.
        (r.pressure.find(p => p.reason === f.reason)?.threshold ?? null),
        f.upheld === null ? 'undecided' : f.upheld ? 'upheld' : 'dismissed',
        f.note, f.link, f.createdAt, f.handledAt,
      ])),
    }
  }

  if (set === 'offices') {
    const { offices } = await loadMail()
    return {
      headers: ['slug', 'upazila_en', 'upazila_bn', 'district_en', 'email', 'status',
                'sent_at', 'provider', 'delivery_event', 'opened', 'replied', 'message_id', 'lookup_note'],
      rows: offices.map(o => [
        o.slug, o.upazilaEn, o.upazilaBn, o.districtEn, o.email, o.status,
        o.sentAt, o.provider, o.event,
        // Not measured, and an empty cell is the honest form of that. A 'no'
        // here would be a claim nobody can support.
        o.openedAt, o.repliedAt, o.messageId, o.lookupNote,
      ]),
    }
  }

  if (set === 'mail') {
    const { all } = await loadMail()
    return {
      headers: ['message_id', 'to', 'subject', 'sent_at', 'last_event', 'opened', 'replied'],
      rows: all.map(m => [m.id, m.to, m.subject, m.sentAt, m.event, m.openedAt, m.repliedAt]),
    }
  }

  const stats = await loadAdminStats()
  const byDay = new Map<string, { v: number; p: number }>()
  for (const d of stats.visitors.full) byDay.set(d.date, { v: d.count, p: 0 })
  for (const d of stats.pageviews.full) byDay.set(d.date, { v: byDay.get(d.date)?.v ?? 0, p: d.count })
  return {
    headers: ['day', 'visitors', 'pageviews'],
    rows: [...byDay.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([d, n]) => [d, n.v, n.p]),
  }
}

export async function GET(_req: Request, ctx: { params: Promise<{ set: string }> }) {
  if (!(await currentSession())) return new NextResponse('not signed in', { status: 401 })

  const { set } = await ctx.params
  if (!SETS.includes(set as Set)) return new NextResponse('no such set', { status: 404 })

  const table = await build(set as Set)
  const csv = toCsv(table, {
    title: `somossha.me admin export: ${set}`,
    url: `https://xtx.somossha.me/export/${set}`,
    lang: 'en',
    scope: 'internal',
  })

  return new NextResponse(csv, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="${csvName(`admin-${set}`)}"`,
      // An operational export is a snapshot of a moving system. A cached copy
      // of it is a wrong answer that looks like a right one.
      'cache-control': 'no-store, max-age=0',
      'x-robots-tag': 'noindex, nofollow',
    },
  })
}
