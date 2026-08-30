/**
 * Per-session size and effort.
 *
 *   npm run stats                 the table
 *   npm run stats -- --write      the same, into SESSIONS.md
 *   npm run stats -- --this       only the session in progress
 *
 * WHY THIS IS A SCRIPT AND NOT A NOTE. Numbers kept by hand drift the moment
 * somebody is busy, and "how much have we built" is exactly the question nobody
 * remembers to update. Every input is already on disk. So the ledger is derived,
 * and a session that forgets to run it loses nothing but a row it can regenerate.
 *
 * A SESSION IS A CONVERSATION, not a day and not a git tag. That is the unit the
 * work actually happens in, and it is the only one with an honest start time:
 * `~/.claude/projects/<slug>/*.jsonl` records a timestamp per message, so the
 * clock starts before any code exists to commit.
 *
 * NOTHING BUT TIMESTAMPS AND COUNTS IS READ OUT OF A TRANSCRIPT. No message
 * content, no file paths, no tool arguments. A transcript of this project
 * contains complaint text and credentials in tool output, so this reads
 * `timestamp`, `type` and `cwd` and writes only arithmetic over them.
 *
 * TWO TIME FIGURES, because one would be a lie in both directions:
 *
 *   span    first message to last. Includes lunch, sleep, a laptop left open.
 *   active  the same with any gap over GAP_MINUTES removed. This is the honest
 *           one, and still slightly high: a 40-minute pause counts in full.
 *
 * COMMITS ARE ATTRIBUTED BY TIMESTAMP, so no tagging discipline is needed and a
 * session that committed nothing still gets a row with its hours.
 *
 * TRANSCRIPTS OVERLAP, and that had to be handled rather than ignored. Two
 * conversations can be open at once, or one can be left open overnight while
 * another does the work, so a naive "every commit inside the window" attributed
 * 133 commits across 11 sessions when the repository holds 129. Each commit goes
 * to the session with the LATEST start that contains it, which is the innermost
 * window and the one actually being typed into. The totals union the intervals
 * instead of summing them, for the same reason.
 *
 * CODE IS COUNTED TWICE, with and without comments, because this codebase is
 * deliberately comment-heavy and either number alone misrepresents it.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const argv = process.argv.slice(2)
const has = name => argv.includes(`--${name}`)

/** A pause longer than this is a break, not work. Ninety minutes covers a meal
 *  and a long think without ever counting a night's sleep as a sitting. */
const GAP_MINUTES = 90

const SOURCE = /\.(tsx|ts|mjs|sql|css)$/
const DOCS = /\.md$/
const REGISTRY = /^lib\/registry\//

const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 128 * 1024 * 1024 })
const REPO = git('rev-parse', '--show-toplevel').trim()

// ---------------------------------------------------------------------------
// Sessions, from the transcripts
// ---------------------------------------------------------------------------

/**
 * Every conversation whose working directory was this repository.
 *
 * `cwd` is checked on every line rather than once, because a transcript can span
 * more than one project when the directory changed mid-session: a session counts
 * if it ever worked here, and its span is the whole conversation.
 */
function fromTranscripts() {
  const root = join(homedir(), '.claude', 'projects')
  if (!existsSync(root)) return []

  const dirs = readdirSync(root).map(d => join(root, d)).filter(existsSync)
  const out = []

  for (const dir of dirs) {
    let files
    try { files = readdirSync(dir).filter(f => f.endsWith('.jsonl')) } catch { continue }
    for (const f of files) {
      let text
      try { text = readFileSync(join(dir, f), 'utf8') } catch { continue }
      // Cheap prefilter. Parsing 150MB of JSON to find ten files is wasteful,
      // and a transcript that never names this path cannot belong to it.
      if (!text.includes(`"cwd":"${REPO}"`)) continue

      const stamps = []
      let turns = 0
      for (const line of text.split('\n')) {
        if (!line || !line.includes('"timestamp"')) continue
        let o
        try { o = JSON.parse(line) } catch { continue }
        if (o.type === 'user') turns += 1
        const t = Date.parse(o.timestamp)
        if (Number.isFinite(t)) stamps.push(t)
      }
      if (stamps.length < 2) continue

      stamps.sort((a, b) => a - b)
      out.push({ id: f.slice(0, 8), start: stamps[0], end: stamps[stamps.length - 1], stamps, turns })
    }
  }
  out.sort((a, b) => a.start - b.start)
  return out
}

/** Elapsed time with every gap over the threshold removed. */
function activeHours(stamps) {
  const gap = GAP_MINUTES * 60_000
  let total = 0
  for (let i = 1; i < stamps.length; i++) {
    const step = stamps[i] - stamps[i - 1]
    if (step <= gap) total += step
  }
  return total / 3_600_000
}

// ---------------------------------------------------------------------------
// The code side, from git
// ---------------------------------------------------------------------------

const commits = git('log', '--reverse', '--format=%H %ct').trim().split('\n').filter(Boolean)
  .map(l => { const [sha, ct] = l.split(' '); return { sha, at: Number(ct) * 1000 } })

/**
 * One commit, one session: the innermost containing window.
 *
 * Built once as a map rather than filtered per session, so a commit cannot be
 * counted twice and the per-session numbers add up to the repository's own.
 */
function attribute(sessions) {
  const owner = new Map()
  for (const c of commits) {
    let best = null
    for (const s of sessions) {
      if (c.at < s.start || c.at > s.end) continue
      if (!best || s.start > best.start) best = s
    }
    if (best) owner.set(c.sha, best)
  }
  return owner
}

/** Total time covered by any session, counting an overlap once. */
function unionActive(sessions) {
  const gap = GAP_MINUTES * 60_000
  const spans = []
  for (const s of sessions) {
    for (let i = 1; i < s.stamps.length; i++) {
      const a = s.stamps[i - 1], b = s.stamps[i]
      if (b - a <= gap) spans.push([a, b])
    }
  }
  spans.sort((x, y) => x[0] - y[0])
  let total = 0, cur = null
  for (const [a, b] of spans) {
    if (!cur) { cur = [a, b]; continue }
    if (a <= cur[1]) cur[1] = Math.max(cur[1], b)
    else { total += cur[1] - cur[0]; cur = [a, b] }
  }
  if (cur) total += cur[1] - cur[0]
  return total / 3_600_000
}

/** Added and removed, split by the kind of file it landed in. */
function churn(shas) {
  const src = [0, 0], docs = [0, 0]
  const files = new Set()
  for (const sha of shas) {
    let out
    try { out = git('show', '--numstat', '--format=', sha) } catch { continue }
    for (const l of out.trim().split('\n').filter(Boolean)) {
      const [a, d, file] = l.split('\t')
      if (a === '-' || d === '-') continue        // binary
      files.add(file)
      if (SOURCE.test(file)) { src[0] += Number(a); src[1] += Number(d) }
      else if (DOCS.test(file)) { docs[0] += Number(a); docs[1] += Number(d) }
    }
  }
  return { src, docs, files: files.size }
}

/** Blank, comment and code. Line-based, as every tool of this kind is: a
 *  trailing comment after a statement counts as code. */
function countLines(text) {
  let blank = 0, comment = 0, code = 0, inBlock = false
  for (const raw of text.split('\n')) {
    const t = raw.trim()
    if (!t) { blank += 1; continue }
    if (inBlock) { comment += 1; if (t.includes('*/')) inBlock = false; continue }
    if (t.startsWith('/*')) { comment += 1; if (!t.includes('*/')) inBlock = true; continue }
    if (t.startsWith('//') || t.startsWith('*') || t.startsWith('--')) { comment += 1; continue }
    code += 1
  }
  return { blank, comment, code }
}

/** The size of the tree AT a commit, so a past session's figure does not move
 *  when a later one edits the same file. */
function sizeAt(ref) {
  const out = { code: 0, comment: 0, blank: 0, registry: 0, docs: 0, files: 0 }
  for (const f of git('ls-tree', '-r', '--name-only', ref).trim().split('\n').filter(Boolean)) {
    if (DOCS.test(f)) { out.docs += git('show', `${ref}:${f}`).split('\n').length - 1; continue }
    if (!SOURCE.test(f)) continue
    out.files += 1
    const c = countLines(git('show', `${ref}:${f}`))
    if (REGISTRY.test(f)) out.registry += c.code
    out.code += c.code
    out.comment += c.comment
    out.blank += c.blank
  }
  return out
}

// ---------------------------------------------------------------------------
// Assemble
// ---------------------------------------------------------------------------

const sessions = fromTranscripts()
if (!sessions.length) {
  console.error('No transcripts found for this repository. Nothing to measure.')
  process.exit(1)
}

const owner = attribute(sessions)

const rows = sessions.map((s, i) => {
  const cs = commits.filter(c => owner.get(c.sha) === s)
  const c = churn(cs.map(x => x.sha))
  // The tree as it stood when the session ENDED, not at its last attributed
  // commit. With overlapping sessions the latter goes backwards, which reads as
  // a bug in the table rather than as the honest artefact it is.
  const asOf = [...commits].reverse().find(c => c.at <= s.end)
  return {
    n: i + 1,
    start: new Date(s.start),
    span: (s.end - s.start) / 3_600_000,
    active: activeHours(s.stamps),
    turns: s.turns,
    commits: cs.length,
    added: c.src[0],
    removed: c.src[1],
    docs: c.docs[0],
    code: asOf ? sizeAt(asOf.sha).code : null,
  }
})

// Commits inside no session's window: made outside a tracked conversation, or
// belonging to a transcript that has since been pruned. Named rather than
// silently dropped, so the table can be reconciled against `git log`.
const orphans = commits.filter(c => !owner.has(c.sha))

const n = v => (v === null ? '-' : v.toLocaleString('en-US'))
const pad = (v, w) => String(v).padStart(w)
const local = t => t.toLocaleString('en-US', {
  month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
}).replace(',', '')

const shown = has('this') ? rows.slice(-1) : rows
const sum = k => rows.reduce((a, r) => a + r[k], 0)
const last = rows.filter(r => r.code !== null).pop()

console.log('')
console.log('   #   started         span   active   turns   commits        code +/-    lines')
console.log('  ' + '-'.repeat(76))
for (const r of shown) {
  console.log('  ' + pad(r.n, 2) + '   ' + local(r.start).padEnd(14) +
    pad(r.span.toFixed(1) + 'h', 6) + pad(r.active.toFixed(1) + 'h', 9) +
    pad(r.turns, 8) + pad(r.commits, 10) +
    pad(`+${n(r.added)}/-${n(r.removed)}`, 16) + pad(n(r.code), 9))
}
console.log('  ' + '-'.repeat(76))
// Union, not sum: two overlapping sessions are not twice the time.
const totalActive = unionActive(sessions)
console.log(`  ${rows.length} sessions` +
  `   ${totalActive.toFixed(1)}h active` +
  `   ${n(sum('turns'))} turns` +
  `   ${n(sum('commits'))} commits of ${commits.length} in the repo`)
if (orphans.length) {
  console.log(`  ${orphans.length} commit(s) sit outside every tracked session: ` +
    orphans.slice(0, 6).map(c => c.sha.slice(0, 7)).join(' ') + (orphans.length > 6 ? ' …' : ''))
}
if (last) console.log(`  now: ${n(last.code)} lines of code`)
console.log('')
console.log('  span   first message to last, including every break')
console.log(`  active the same with gaps over ${GAP_MINUTES} min removed. The figure to quote.`)
console.log('')

if (has('write')) {
  const size = sizeAt('HEAD')
  const md = [
    '# Sessions',
    '',
    '**Generated. Do not edit by hand:** `npm run stats -- --write`.',
    '',
    'A session is a conversation, which is the unit the work happens in and the',
    'only one with an honest start time: the transcript records a timestamp per',
    'message, so the clock starts before any code exists to commit. Commits are',
    'attributed to whichever session was open when they landed, so no tagging',
    'discipline is needed for the table to be right.',
    '',
    'Only timestamps and counts are read out of a transcript, never message',
    'content.',
    '',
    '## Per session',
    '',
    '| # | Started | Span | Active | Turns | Commits | Source +/- | Docs + | Code at end |',
    '|---:|---|---:|---:|---:|---:|---:|---:|---:|',
    ...rows.map(r => `| ${r.n} | ${local(r.start)} | ${r.span.toFixed(1)} h | ` +
      `${r.active.toFixed(1)} h | ${r.turns} | ${r.commits} | ` +
      `+${n(r.added)} / -${n(r.removed)} | +${n(r.docs)} | ${n(r.code)} |`),
    '',
    '## Totals',
    '',
    '| | |',
    '|---|---|',
    `| Sessions | ${rows.length} |`,
    `| **Active, overlaps counted once** | **${totalActive.toFixed(1)} h** |`,
    `| Sum of per-session active | ${sum('active').toFixed(1)} h |`,
    `| Turns | ${n(sum('turns'))} |`,
    `| Commits | ${n(sum('commits'))} of ${commits.length} in the repository |`,
    ...(orphans.length ? [`| Outside a tracked session | ${orphans.length} commit(s) |`] : []),
    `| Lines of code | ${n(size.code)} |`,
    `| Lines of comment | ${n(size.comment)} (${Math.round(size.comment / (size.code + size.comment) * 100)}%) |`,
    `| Of that code, registry data | ${n(size.registry)} |`,
    `| Blank | ${n(size.blank)} |`,
    `| Source files | ${n(size.files)} |`,
    `| Documentation | ${n(size.docs)} lines |`,
    '',
    '## What the two time figures mean',
    '',
    '**Span** is the first message to the last, including lunch, sleep and a',
    'laptop left open overnight. An upper bound, and mostly useless alone.',
    '',
    `**Active** removes every gap longer than ${GAP_MINUTES} minutes. This is the figure to`,
    'quote. It still runs slightly high, because a 40-minute pause inside the',
    'threshold counts in full, and slightly low at the end of a session, where',
    'the last message is not the last thought.',
    '',
    'Two sessions can be open at once, so the total unions the intervals rather',
    'than summing them, and each commit is attributed to the innermost window.',
    'Without that the table claimed more commits than the repository holds.',
    '',
    'Both are better than anything derivable from git alone. This project commits',
    'in batches at the end of a sitting, so commit-interval arithmetic put several',
    'real sessions at 0.0 hours.',
    '',
    '## Keeping it current',
    '',
    'At the end of a session:',
    '',
    '```bash',
    'git tag session-N              # the last commit of the session',
    'npm run stats -- --write       # regenerate this file',
    'git add SESSIONS.md && git commit && git push origin main --tags',
    '```',
    '',
    'The tag is belt and braces. The table does not need it, but transcripts live',
    'in `~/.claude/` outside the repository and can be pruned, and once this file',
    'is committed the numbers survive that.',
    '',
  ].join('\n')
  writeFileSync(join(REPO, 'SESSIONS.md'), md)
  console.log('  wrote SESSIONS.md')
  console.log('')
}
