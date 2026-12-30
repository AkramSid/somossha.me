#!/usr/bin/env python3
"""
One look at everything, once a day, with no AI in it.

  npm run check                     run every check and print the report
  npm run check -- --done <id>      close an item that stays open until handled
  npm run check -- --selftest       prove the checks can still catch a mistake

THREE ANSWERS, NEVER TWO. A check says OK, NEEDS YOU, or COULD NOT CHECK. A
question that could not be asked is never printed as zero or as fine.

IT ONLY READS. It does not post, reply, or change the site. Replies go to real
people about real money, so a person or Claude writes each one.

WHERE IT WRITES. ~/.somossha/daily/, never this repository, because the report
quotes commenters by name and this repository is public:
  latest.txt     the report          <day>.json   the evidence behind it
  audit.jsonl    one line per run, only ever appended
  open.json      items that stay until closed with --done
  config.json    videos due on a date, and other people's videos we replied on
"""
import asyncio, json, re, subprocess, sys, time, urllib.request
from datetime import datetime, timezone, timedelta
from email.header import decode_header, make_header
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = Path.home() / '.somossha' / 'daily'
SITE = 'https://somossha.me'
HANDLE = '@somossha-me'
TIKTOK = '@somossha.me'
UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/153.0.0.0 Safari/537.36'
BN = str.maketrans('০১২৩৪৫৬৭৮৯', '0123456789')
TOPIC = {'নামজারি': 'mutation', 'ড্রাইভিং': 'driving', 'পাসপোর্ট': 'passport',
         'খতিয়ান': 'mutation', 'জন্ম': 'birth', 'মৃত্যু': 'birth', 'পুলিশ': 'police-clearance', 'ট্রেড': 'trade-licence', 'হোল্ডিং': 'holding-tax'}
NON_FEE = ('ছুটি', 'বেতন', 'বাড়িভাড়া', 'অগ্রিম', 'ওজন', 'মামলা', 'ওভারটাইম', 'দাম', 'রসিদ')

MACHINES = ('zoho.com', 'zohocorp.com', 'zeptomail.com', 'zohocrm.in', 'vercel.com', 'tiktok.com')

OK, NEEDS, UNKNOWN = 'OK', 'NEEDS YOU', 'COULD NOT CHECK'
results = []          # (status, name, detail)
evidence = {}


def add(status, name, detail=''):
    results.append((status, name, detail))


def load(name, default):
    p = OUT / name
    return json.loads(p.read_text()) if p.exists() else default


def http(url, headers=None, tries=2):
    for n in range(tries):
        try:
            req = urllib.request.Request(url, headers={'user-agent': UA, **(headers or {})})
            with urllib.request.urlopen(req, timeout=20) as r:
                return r.status, r.read().decode('utf-8', 'replace'), r.headers
        except urllib.error.HTTPError as e:
            if e.code < 500 or n == tries - 1:
                return e.code, '', e.headers
        except Exception:
            if n == tries - 1:
                raise
        time.sleep(3)


# ---------------------------------------------------------------- fees

def charter():
    """id -> (the fee strings on the page, the sums a video may state).

    Only the fee rows and the lead count. The caveat quotes old fees to warn
    people off them, so a number found there proves nothing.
    """
    src = (ROOT / 'lib/registry/charter.ts').read_text()
    src = src[src.index('export const SERVICES'):]
    out = {}
    for block in re.split(r"\n  \{\n(?=    id: ')", src)[1:]:
        sid = re.match(r"\s*id: '([^']+)'", block)[1]
        rows = re.findall(r"feeBn: '([^']+)'", block)
        lead = re.search(r"leadBn: '([^']*)'", block)
        out[sid] = (rows + ([lead[1]] if lead else []), amounts('\n'.join(rows + [lead[1] if lead else ''])))
    return out


def amounts(text):
    """Sums of money in a video's own words. Dates and years are not money."""
    t = text.translate(BN)
    found = re.findall(r'(\d[\d,]*)\s*(?=টাকা)', t) + re.findall(r'\d{1,3}(?:,\d{2,3})+', t)
    for line in t.split('\n'):
        if '=' in line and 'টাকা' in line:
            found += re.findall(r'(\d[\d,]*)\s*[+=]', line)
    return {int(n.replace(',', '')) for n in found if n.strip(',')}


def wrong_amounts(title, description, fees):
    # The subject is the word that comes first: a police clearance text also says passport.
    named = [(title.index(word), s) for word, s in TOPIC.items() if word in title]
    sid = min(named)[1] if named else None
    if sid is None and any(w in title for w in NON_FEE):
        return []
    if not sid or sid not in fees:
        return None
    return sorted(amounts(title + '\n' + description) - fees[sid][1])


# ------------------------------------------------------------- comments

def unanswered(threads, ours_only):
    """Threads where somebody else spoke last. ours_only: only ones we joined."""
    out = []
    for t in threads:
        if not t or t[-1]['who'] == HANDLE:
            continue
        if ours_only and not any(c['who'] == HANDLE for c in t):
            continue
        out.append(t[-1])
    return out


# Comments are read through youtubei/next by fetch() inside a Chromium page on
# youtube.com. Never by scrolling the page: on a Shorts URL a wheel swipe changes
# which creator's Short is on screen, and other people's comments get filed under
# our title.
READ_COMMENTS_JS = r"""
async ({vid, key, ctx, maxTopPages}) => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const extractJson = (html, name) => {
    const re = name === 'ytInitialPlayerResponse' ? /var ytInitialPlayerResponse = (\{)/ : /var ytInitialData = (\{)/;
    const m = html.match(re);
    if (!m) return null;
    const start = m.index + m[0].length - 1;
    let depth = 0, inStr = false, esc = false;
    for (let i = start; i < html.length; i++) {
      const c = html[i];
      if (inStr) {
        if (esc) esc = false;
        else if (c === '\\') esc = true;
        else if (c === '"') inStr = false;
      } else {
        if (c === '"') inStr = true;
        else if (c === '{') depth++;
        else if (c === '}') { depth--; if (depth === 0) return JSON.parse(html.slice(start, i + 1)); }
      }
    }
    return null;
  };
  const findAll = (o, k, acc = []) => {
    if (o && typeof o === 'object') {
      if (Array.isArray(o)) o.forEach(v => findAll(v, k, acc));
      else {
        if (Object.prototype.hasOwnProperty.call(o, k)) acc.push(o[k]);
        Object.values(o).forEach(v => findAll(v, k, acc));
      }
    }
    return acc;
  };
  const postNext = async (tok) => {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const r = await fetch('https://www.youtube.com/youtubei/v1/next?key=' + key + '&prettyPrint=false', {
          method: 'POST', credentials: 'include', headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({context: ctx, continuation: tok})
        });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return await r.json();
      } catch (e) {
        await sleep(800 * (attempt + 1));
      }
    }
    return null;
  };

  let pr = null, yd = null;
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      const html = await (await fetch('https://www.youtube.com/watch?v=' + vid + '&hl=en', {credentials: 'include'})).text();
      pr = extractJson(html, 'ytInitialPlayerResponse');
      yd = extractJson(html, 'ytInitialData');
      const vd = (pr && pr.videoDetails) || {};
      if (pr && pr.playabilityStatus && pr.playabilityStatus.status === 'OK' && vd.videoId === vid && vd.viewCount && yd) break;
    } catch (e) {}
    await sleep(1200 * (attempt + 1));
  }
  const vd = (pr && pr.videoDetails) || {};
  if (vd.videoId && vd.videoId !== vid) throw new Error('asked for ' + vid + ' but got ' + vd.videoId);
  const fmts = (pr && pr.streamingData && pr.streamingData.adaptiveFormats) || [];
  const base = {
    status: (pr && pr.playabilityStatus && pr.playabilityStatus.status) || 'UNKNOWN',
    title: vd.title || null, description: vd.shortDescription || '',
    views: vd.viewCount !== undefined ? Number(vd.viewCount) : null, channel: vd.channelId || null,
    sharp: Math.max(0, ...fmts.map(f => Math.min(f.width || 0, f.height || 0))),
    sound: fmts.some(f => (f.mimeType || '').startsWith('audio')),
  };

  let initTok = null, sortTok = null;
  for (const p of ((yd && yd.engagementPanels) || [])) {
    const r = p.engagementPanelSectionListRenderer || {};
    const pid = (r.panelIdentifier || '') + (r.targetId || '');
    if (pid.toLowerCase().includes('comment')) {
      for (const c of (((r.content && r.content.sectionListRenderer) || {}).contents || [])) {
        for (const x of findAll(c, 'continuationItemRenderer')) {
          const t = x.continuationEndpoint && x.continuationEndpoint.continuationCommand && x.continuationEndpoint.continuationCommand.token;
          if (t && !initTok) initTok = t;
        }
      }
      for (const sm of findAll(r.header || {}, 'sortFilterSubMenuRenderer')) {
        for (const item of (sm.subMenuItems || [])) {
          const title = item.title && (typeof item.title === 'string' ? item.title : (item.title.simpleText || (item.title.runs || []).map(x => x.text).join('')));
          if ((title || '').includes('Newest')) {
            const t = item.serviceEndpoint && item.serviceEndpoint.continuationCommand && item.serviceEndpoint.continuationCommand.token;
            if (t) sortTok = t;
          }
        }
      }
    }
  }
  if (!initTok) return {...base, ok: false, count: null, threads: []};

  const parseListResp = (resp) => {
    const comments = {};
    for (const cep of findAll(resp, 'commentEntityPayload')) {
      const p = cep.properties || {}, a = cep.author || {}, tb = cep.toolbar || {};
      const cid = p.commentId;
      if (cid) comments[cid] = {
        cid,
        who: a.displayName || '',
        authorId: a.channelId || null,
        text: (p.content && p.content.content) || '',
        when: p.publishedTime || '',
        level: p.replyLevel || 0,
        exp: parseInt(((tb.replyCount || '0') + '').replace(/,/g, '')) || 0,
      };
    }
    for (const cr of findAll(resp, 'commentRenderer')) {
      const cid = cr.commentId;
      if (cid && !comments[cid]) comments[cid] = {
        cid,
        who: cr.authorText ? ((cr.authorText.runs || []).map(r => r.text).join('') || cr.authorText.simpleText || '') : '',
        authorId: (cr.authorEndpoint && cr.authorEndpoint.browseEndpoint && cr.authorEndpoint.browseEndpoint.browseId) || null,
        text: cr.contentText ? ((cr.contentText.runs || []).map(r => r.text).join('') || cr.contentText.simpleText || '') : '',
        when: cr.publishedTimeText ? ((cr.publishedTimeText.runs || []).map(r => r.text).join('') || cr.publishedTimeText.simpleText || '') : '',
        level: cr.parentCommentId ? 1 : 0,
        exp: 0,
      };
    }
    const tids = [], inline = {}, rts = {}, nexts = [];
    const handleItems = (items) => {
      for (const it of items) {
        if (it.commentThreadRenderer) {
          const th = it.commentThreadRenderer;
          let cid = null;
          for (const cvm of findAll(th.commentViewModel || {}, 'commentViewModel')) if (cvm.commentId) cid = cvm.commentId;
          if (!cid) { const crs = findAll(th.comment || {}, 'commentRenderer'); if (crs[0]) cid = crs[0].commentId; }
          if (cid) {
            tids.push(cid);
            const repIds = [];
            for (const cvm of findAll(th.replies || {}, 'commentViewModel')) {
              if (cvm.commentId && cvm.commentId !== cid && !repIds.includes(cvm.commentId)) repIds.push(cvm.commentId);
            }
            for (const cr of findAll(th.replies || {}, 'commentRenderer')) {
              if (cr.commentId && cr.commentId !== cid && !repIds.includes(cr.commentId)) repIds.push(cr.commentId);
            }
            inline[cid] = repIds.map(id => comments[id]).filter(Boolean);
            const toks = [];
            for (const t of findAll(th.replies || {}, 'continuationCommand')) {
              if (t.token && !toks.includes(t.token)) toks.push(t.token);
            }
            if (toks.length) rts[cid] = toks;
          }
        } else if (it.continuationItemRenderer || it.buttonRenderer || it.commandRenderer) {
          for (const cc of findAll(it, 'continuationCommand')) if (cc.token) nexts.push(cc.token);
        }
      }
    };
    for (const ep of (resp.onResponseReceivedEndpoints || [])) {
      for (const k of ['appendContinuationItemsAction', 'reloadContinuationItemsCommand']) {
        for (const act of findAll(ep, k)) {
          if (Array.isArray(act.continuationItems)) handleItems(act.continuationItems);
        }
      }
    }
    if (!nexts.length) {
      for (const nc of findAll(resp, 'nextContinuationData')) if (nc.continuation) nexts.push(nc.continuation);
    }
    return {comments, tids, inline, rts, nexts};
  };

  const mergedOrder = [], merged = {};
  let moreTop = false;
  const tokens = sortTok && sortTok !== initTok ? [initTok, sortTok] : [initTok];
  for (const first of tokens) {
    const seenTop = new Set();
    let nextTok = first, pages = 0;
    while (nextTok && !seenTop.has(nextTok)) {
      if (pages >= maxTopPages) { moreTop = true; break; }
      seenTop.add(nextTok);
      pages++;
      const resp = await postNext(nextTok);
      if (!resp) { moreTop = true; break; }
      const parsed = parseListResp(resp);
      for (const tid of parsed.tids) {
        if (!merged[tid]) {
          merged[tid] = {root: parsed.comments[tid] || null, inline: [], rts: []};
          mergedOrder.push(tid);
        }
        const m = merged[tid];
        if (!m.root && parsed.comments[tid]) m.root = parsed.comments[tid];
        for (const id of (parsed.inline[tid] || [])) if (!m.inline.includes(id)) m.inline.push(id);
        for (const t of (parsed.rts[tid] || [])) if (!m.rts.includes(t)) m.rts.push(t);
      }
      // Only top-level page continuations belong in nextTok (not per-thread reply continuations).
      const nextOnly = [];
      for (const ep of (resp.onResponseReceivedEndpoints || [])) {
        for (const k of ['appendContinuationItemsAction', 'reloadContinuationItemsCommand']) {
          for (const act of findAll(ep, k)) {
            for (const it of (act.continuationItems || [])) {
              if (!it.commentThreadRenderer) {
                for (const cc of findAll(it, 'continuationCommand')) if (cc.token) nextOnly.push(cc.token);
              }
            }
          }
        }
      }
      if (!nextOnly.length) for (const nc of findAll(resp, 'nextContinuationData')) if (nc.continuation) nextOnly.push(nc.continuation);
      nextTok = nextOnly.find(t => !seenTop.has(t)) || null;
      if (!nextTok && nextOnly.length) moreTop = false;
    }
  }

  const fetchedReplies = {};
  let failedReplyPages = 0;
  for (let i = 0; i < mergedOrder.length; i += 4) {
    const batch = mergedOrder.slice(i, i + 4);
    const results = await Promise.all(batch.map(async (tid) => {
      const got = {};
      const q = (merged[tid].rts || []).slice(), seenRt = new Set();
      let pn = 0;
      while (q.length && pn < 20) {
        const rt = q.shift();
        if (seenRt.has(rt)) continue;
        seenRt.add(rt);
        pn++;
        const r = await postNext(rt);
        if (!r) { failedReplyPages++; continue; }
        const parsed = parseListResp(r);
        for (const [cid, c] of Object.entries(parsed.comments)) {
          if (cid !== tid && (c.level !== 0 || !(cid in merged))) got[cid] = c;
        }
        // More replies under this thread only (never another top-level page).
        for (const cr of findAll(r, 'commentRepliesRenderer')) {
          for (const cc of findAll(cr, 'continuationCommand')) if (cc.token && !seenRt.has(cc.token) && !q.includes(cc.token)) q.push(cc.token);
        }
      }
      return [tid, Object.values(got)];
    }));
    for (const [tid, arr] of results) fetchedReplies[tid] = arr;
  }

  const threads = [];
  let expectedTotal = 0, readTotal = 0;
  for (const tid of mergedOrder) {
    const root = merged[tid].root;
    if (!root) continue;
    const all = [root], used = new Set([tid]);
    const combined = [...(merged[tid].inline || []), ...(fetchedReplies[tid] || [])];
    for (const c of combined) {
      if (c && c.cid && !used.has(c.cid)) { used.add(c.cid); all.push(c); }
    }
    expectedTotal += 1 + (root.exp || 0);
    readTotal += all.length;
    threads.push(all.map(c => ({who: c.who, text: c.text, when: c.when,
      link: 'https://www.youtube.com/watch?v=' + vid + '&lc=' + c.cid})));
  }
  const count = Math.max(expectedTotal, readTotal);
  const incomplete = moreTop || failedReplyPages > 0 || readTotal < expectedTotal;
  return {...base, ok: true, count, read: readTotal, incomplete, threads};
}
"""


async def read_video(browser, vid, yt_cfg, sem):
    """Up to three reads if a page came back incomplete, and keep the fuller one."""
    async with sem:
        v = None
        for attempt in range(3):
            try:
                # A tiny static file on youtube.com gives a youtube.com origin
                # without opening the Shorts feed, where a swipe changes videos.
                wpg = await browser.new_page(locale='en-US')
                try:
                    await wpg.goto('https://www.youtube.com/robots.txt', wait_until='domcontentloaded', timeout=20000)
                    got = await wpg.evaluate(READ_COMMENTS_JS, {'vid': vid, 'key': yt_cfg['key'], 'ctx': yt_cfg['ctx'], 'maxTopPages': 50})
                finally:
                    await wpg.close()
            except Exception:
                if v is None and attempt == 2:
                    raise
                continue
            if v is None or (not got.get('incomplete'), got['count'] is not None, got.get('read') or 0) > (not v.get('incomplete'), v['count'] is not None, v.get('read') or 0):
                v = got
            if v.get('views') is not None and not v.get('incomplete') and v.get('count') is not None:
                break
        return v


async def youtube(fees, config, before):
    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        b = await p.chromium.launch()
        try:
            pg = await b.new_page(locale='en-US')
            await pg.goto(f'https://www.youtube.com/{HANDLE}/shorts', wait_until='domcontentloaded', timeout=30000)
            await pg.wait_for_timeout(3500)
            hrefs = await pg.evaluate("""[...document.querySelectorAll('a[href*="/shorts/"]')].map(a => a.getAttribute('href'))""")
            yt_cfg = await pg.evaluate("({key: ytcfg.get('INNERTUBE_API_KEY'), ctx: ytcfg.get('INNERTUBE_CONTEXT')})")
            await pg.close()
            mine = list(dict.fromkeys(m[1] for h in hrefs if (m := re.search(r'/shorts/([\w-]{11})', h))))
            # A video we know of and cannot see listed is still checked by its id.
            mine = list(dict.fromkeys(mine + list(before.get('videos', {}))))
            others = [v for v in config.get('replied_on', []) if v not in mine]
            sem = asyncio.Semaphore(3)
            got = await asyncio.gather(*[read_video(b, v, yt_cfg, sem) for v in mine + others], return_exceptions=True)
        finally:
            await b.close()
    if not mine:
        return add(UNKNOWN, 'YouTube', 'the channel page listed no videos')

    evidence['videos'], evidence['others'] = {}, {}
    waiting, unread = [], 0
    for vid, v in zip(mine + others, got):
        own = vid in mine
        link = f'https://www.youtube.com/watch?v={vid}'
        if isinstance(v, Exception):
            add(UNKNOWN, f'Video {vid}', f'{type(v).__name__}, {link}')
            unread += 1
            if own:
                evidence['videos'][vid] = before.get('videos', {}).get(vid, {})
            continue
        evidence['videos' if own else 'others'][vid] = v
        name = v['title'] or vid
        if own:
            if v['status'] != 'OK':
                add(NEEDS, name, f"does not play signed out ({v['status']}), {link}")
                continue
            old = before.get('videos', {}).get(vid, {}).get('views')
            gain = f", {v['views'] - old:+d} since last check" if old is not None and v['views'] is not None else ''
            if v['views'] is None:
                add(UNKNOWN, name, 'view count missing')
            else:
                add(OK, name, f"{v['views']} views{gain}, sharpest version {v['sharp']}p")
            if not v['sound']:
                add(NEEDS, name, 'has no sound')
            if 0 < v['sharp'] < 1080:
                add(NEEDS, name, f"only offered at {v['sharp']}p")
            bad = wrong_amounts(name, v['description'] or '', fees)
            if bad is None:
                add(UNKNOWN, name, 'no fee entry matches this title, so its amounts were not checked')
            elif bad:
                add(NEEDS, name, f'says {bad} taka, which is not on our fee page')
        if v['count'] is None:
            add(UNKNOWN, name, 'comments did not load')
            unread += 1
        elif v.get('incomplete') or (own and v['read'] != v['count']):
            add(UNKNOWN, name, f"read {v.get('read') or 0} of {v['count']} comments, so a reply may be missing here")
            unread += 1
        elif not own and not any(c['who'].lower() == HANDLE.lower() for t in v['threads'] for c in t):
            # Our own thread is what we came to read. Without it, silence proves nothing.
            add(UNKNOWN, name, f'our comment did not load, so a reply to it may be missing here: {link}')
            unread += 1
        waiting += [(name, c) for c in unanswered(v['threads'], ours_only=not own)]
    for name, c in waiting:
        add(NEEDS, 'Reply to a comment', f"{c['who']} ({c['when']}) on \"{name}\": {c['text'][:300]}\n      {c['link']}")
    if not waiting and not unread:
        add(OK, 'Comments', 'all read, nobody is waiting for a reply')

    titles = ' '.join(v.get('title') or '' for v in evidence['videos'].values())
    for q in config.get('scheduled', []):
        if q['title'] in titles:
            continue
        due = datetime.fromisoformat(q['at'])
        late = datetime.now().astimezone() > due + timedelta(minutes=15)
        add(NEEDS if late else OK, 'Scheduled video', f"{q['title']}: " +
            (f'was due {due:%d %B, %H:%M} and is not on the channel' if late else f'goes out {due:%d %B, %H:%M}'))


# --------------------------------------------------------------- tiktok

def tiktok_page(url):
    code, body, _ = http(url)
    m = re.search(r'id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>(.*?)</script>', body, re.S)
    if code != 200 or not m:
        raise RuntimeError(f'TikTok answered {code}' + ('' if m else ' without its data'))
    return json.loads(m[1])['__DEFAULT_SCOPE__']


def tiktok(fees, config, before, open_items):
    """Signed out, as a stranger sees it. TikTok shows a stranger how many
    comments there are and not what they say, so a rise opens an item."""
    old = before.get('tiktok', {})
    evidence['tiktok'] = dict(old)
    user = tiktok_page(f'https://www.tiktok.com/{TIKTOK}').get('webapp.user-detail', {})
    if user.get('statusCode') != 0:
        add(NEEDS, 'TikTok', f"our profile does not open for strangers (code {user.get('statusCode')})")
    else:
        add(OK, 'TikTok', f"{user['userInfo']['stats']['followerCount']} followers")
    for vid in config.get('tiktok', []):
        link = f'https://www.tiktok.com/{TIKTOK}/video/{vid}'
        try:
            d = tiktok_page(link).get('webapp.video-detail', {})
        except Exception as e:
            add(UNKNOWN, f'TikTok video {vid}', str(e)[:120])
            continue
        item = (d.get('itemInfo') or {}).get('itemStruct') or {}
        if d.get('statusCode') != 0 or not item.get('stats'):
            add(NEEDS, f'TikTok video {vid}', f"strangers cannot see it yet (code {d.get('statusCode')}), {link}")
            continue
        title, views, comments = item['desc'].split('?')[0], int(item['stats']['playCount']), int(item['stats']['commentCount'])
        was = old.get(vid, {})
        evidence['tiktok'][vid] = {'views': views, 'comments': comments}
        add(OK, f'TikTok: {title}', f'{views} views' + (f", {views - was['views']:+d} since last check" if was else '') + f', {comments} comments')
        if comments > was.get('comments', 0):
            open_items[f'tiktok-{vid}'] = f"{comments} comments on {link}, was {was.get('comments', 0)}. Read and answer them signed in."
        bad = wrong_amounts(item['desc'], '', fees)
        if bad is None:
            add(UNKNOWN, f'TikTok: {title}', 'no fee entry matches this caption, so its amounts were not checked')
        elif bad:
            add(NEEDS, f'TikTok: {title}', f'says {bad} taka, which is not on our fee page')


# ----------------------------------------------------------------- site

def site(fees):
    bad = []
    for path in ['/', '/fee', '/report', '/report/quick', '/served', *[f'/fee/{s}' for s in fees]]:
        try:
            code, body, _ = http(SITE + path)
        except Exception as e:
            add(UNKNOWN, f'Site {path}', type(e).__name__)
            bad.append(path)
            continue
        if code != 200:
            add(NEEDS, f'Site {path}', f'answered {code}')
            bad.append(path)
        elif path.startswith('/fee/'):
            missing = [f for f in fees[path[5:]][0] if f not in body]
            if missing:
                add(NEEDS, f'Site {path}', f'live page does not show {missing}, so the last change may not be live')
                bad.append(path)
    if not bad:
        add(OK, 'Site', f'{5 + len(fees)} pages open, and every fee on them matches the source file')


def plain(subject):
    return str(make_header(decode_header(subject or '')))


def machine_mail(sender, subject):
    """Only what is certain. Anything unsure is shown as a person waiting."""
    host = (sender or '').lower().rstrip('>').split('@')[-1]
    ours = any(host == d or host.endswith('.' + d) for d in MACHINES)
    subj = plain(subject).strip()
    # TikTok sends its people-you-may-know and login alerts through SparkPost.
    tiktok_spark = host == 'sparkpostmail1.com' and (
        subj.endswith(' is someone who you may know') or subj == 'Security alert: New login detected')
    return ours or tiktok_spark or bool(re.match(r'(\[Preview\] )?Report Domain: \S+ Submitter: ', subj))


def database():
    env = dict(l.split('=', 1) for l in (ROOT / '.env.local').read_text().split('\n') if '=' in l and not l.startswith('#'))
    base = env['NEXT_PUBLIC_SUPABASE_URL'].strip().strip('"') + '/rest/v1/'
    key = env['SUPABASE_SERVICE_ROLE_KEY'].strip().strip('"')
    # Supabase refuses a secret key from anything that looks like a browser.
    head = {'apikey': key, 'Authorization': f'Bearer {key}', 'user-agent': 'somossha-daily-check'}
    since = (datetime.now(timezone.utc).date() - timedelta(days=6)).isoformat()

    def rows(q):
        out = []
        while True:
            code, body, _ = http(f'{base}{q}&limit=1000&offset={len(out)}', head)
            if code not in (200, 206):
                raise RuntimeError(f'database answered {code}')
            page = json.loads(body)
            out += page
            if len(page) < 1000:
                return out

    def ask(name, fn):
        try:
            fn()
        except Exception as e:
            add(UNKNOWN, name, str(e)[:120])

    def visitors():
        by = {}
        for r in rows(f'visits?select=day,country,hits&day=gte.{since}&order=day,country'):
            by[r['country'] or '??'] = by.get(r['country'] or '??', 0) + 1
        evidence['visits7d'] = by
        rest = ', '.join(f'{k} {n}' for k, n in sorted(by.items(), key=lambda x: -x[1]) if k != 'BD')
        add(OK, 'Visits from Bangladesh, 7 days', f"{by.get('BD', 0)}   (elsewhere, mostly bots: {rest or 'none'})")

    def campaigns():
        by = {}
        for r in rows(f'campaign_daily?select=src,step,hits&day=gte.{since}&order=day,src,step'):
            if r['src'] != 'direct':
                by.setdefault(r['src'], {}).setdefault(r['step'], 0)
                by[r['src']][r['step']] += r['hits']
        evidence['campaigns7d'] = by
        add(OK, 'People who used our links, 7 days', '; '.join(f"{s}: " + ', '.join(f'{k} {n}' for k, n in v.items()) for s, v in by.items()) or 'none')

    def reports():
        n = len(rows('reports?select=id,state&order=id'))
        hidden = len(rows('reports?select=id&state=eq.hidden&order=id'))
        evidence['reports'] = n
        add(OK, 'Reports on the site', str(n))
        if hidden:
            add(NEEDS, 'Reports', f'{hidden} hidden by flags, waiting for a person: npm run flags')

    def mail():
        got = rows('mail_inbound?select=from_address,subject,received_at&handled_at=is.null&or=(kind.is.null,kind.eq.reply)&order=received_at.desc,id')
        people = [m for m in got if not machine_mail(m['from_address'], m['subject'])]
        for m in people:
            add(NEEDS, 'Email waiting', f"{m['received_at'][:10]}, {plain(m['subject'])[:90]}: https://xtx.somossha.me/replies")
        add(OK, 'Email', f'{len(people)} from people waiting, {len(got) - len(people)} automatic ones (adverts, mail reports, sign-in notices) left unmarked')

    for name, fn in (('Visits', visitors), ('Our links', campaigns), ('Reports', reports), ('Email replies', mail)):
        ask(name, fn)


def fee_sources(open_items):
    p = subprocess.run(['node', 'scripts/watch-sources.mjs', '--json'], cwd=ROOT, capture_output=True, text=True, timeout=90,
                       env={**__import__('os').environ, 'SOURCE_WATCH_STATE': str(OUT / 'source-watch.json')})
    if p.returncode:
        return add(UNKNOWN, 'Government fee pages', (p.stderr or 'watcher failed').strip()[:160])
    r = json.loads(p.stdout)
    evidence['fee_sources'] = r
    # The watcher reports a change once. It stays open here until someone reads it.
    for c in r['changed']:
        rates = f" Rates were {c.get('fromPercents', [])}%, now {c.get('percents', [])}%." if c.get('percents') or c.get('fromPercents') else ''
        open_items[f"fee-{re.sub(r'[^a-z0-9]+', '-', c['url'].split('//')[1].lower()).strip('-')[:40]}"] = \
            f"{c['url']} changed on {r['ranAt'][:10]}. Re-check our fee against it. Amounts were {c['fromAmounts']}, now {c['amounts']}.{rates}"
    for f in r['failed']:
        add(UNKNOWN, 'Government fee page', f"{f['url']} did not answer")
    for u in r['unreadable']:
        add(UNKNOWN, 'Government fee page', f"{u['url']} shows a script no amount and no notice, so open it in a browser and compare")
    same = r['total'] - len(r['changed']) - len(r['failed']) - len(r['new']) - len(r['unreadable'])
    add(OK, 'Government fee pages', f"{same} of {r['total']} read and unchanged" +
        (f", {len(r['new'])} read for the first time" if r['new'] else ''))


def machinery():
    files = sorted((Path.home() / 'somossha-backups').glob('*.enc'), key=lambda f: f.stat().st_mtime)
    age = (time.time() - files[-1].stat().st_mtime) / 3600 if files else None
    if age is None or age > 50 or files[-1].stat().st_size < 100_000:
        add(NEEDS, 'Backup', 'none found' if age is None else f'newest is {age:.0f} hours old')
    else:
        add(OK, 'Backup', f'{files[-1].name}, {age:.0f} hours old')
    code, body, _ = http('https://api.github.com/repos/AkramSid/somossha-web/actions/workflows/heartbeat.yml/runs?per_page=1&status=completed')
    if code != 200:
        return add(UNKNOWN, 'Site health check on GitHub', f'GitHub answered {code}')
    run = json.loads(body)['workflow_runs'][0]
    add(OK if run['conclusion'] == 'success' else NEEDS, 'Site health check on GitHub',
        f"{run['conclusion']} at {run['created_at']}" + ('' if run['conclusion'] == 'success' else f", {run['html_url']}"))


# -------------------------------------------------------------- selftest

def selftest():
    """Feed it known mistakes. If any slips through, the report says so first."""
    fees = {'mutation': (['১,১৭০ টাকা'], {20, 50, 1100, 1170})}
    real = charter()
    good = 'কোর্ট ফি ২০ + নোটিশ ৫০ + ডিসিআর ১,১০০ = ১,১৭০ টাকা। ২৩ ডিসেম্বর ২০২৬'
    them, us = {'who': '@a', 'text': 'x'}, {'who': HANDLE, 'text': 'y'}
    cases = {
        'right fee passes': wrong_amounts('নামজারি ১,১৭০ টাকা', good, fees) == [],
        'wrong total caught': wrong_amounts('নামজারি ১,২৭০ টাকা', good, fees) == [1270],
        'wrong part caught': wrong_amounts('নামজারি', good.replace('৫০', '৬০'), fees) == [60],
        'unknown topic not passed': wrong_amounts('অন্য কিছু ৫ টাকা', '', fees) is None,
        'first subject named wins': wrong_amounts('পুলিশ ক্লিয়ারেন্সে পাসপোর্ট লাগে, ফি ১,৭২৫ টাকা', '', real) == [],
        'old police total caught': wrong_amounts('পুলিশ ক্লিয়ারেন্স মোট ১,৬০০ টাকা', '', real) == [1600],
        'new comment caught': len(unanswered([[them]], False)) == 1,
        'answer back caught': len(unanswered([[them, us, them]], False)) == 1,
        'answered left alone': unanswered([[them, us]], False) == [],
        'strangers on other channels left alone': unanswered([[them]], True) == [],
        'old licence fee caught': wrong_amounts('ড্রাইভিং লাইসেন্স ২,৫৪২ টাকা', '', real) == [2542],
        'a person\'s email shown': not machine_mail('a@gmail.com', 'Re: Zoho'),
        'lookalike sender shown': not machine_mail('a@notzoho.com', 'hello'),
        'advert set aside': machine_mail('x@mail.zoho.com', 'REGISTER NOW'),
        'TikTok suggestion set aside': machine_mail('msprvs1=1=bounces-2@sparkpostmail1.com', 'Mahmoud Hammad is someone who you may know'),
        'TikTok login alert set aside': machine_mail('msprvs1=1=bounces-2@sparkpostmail1.com', 'Security alert: New login detected'),
        'person via SparkPost still shown': not machine_mail('msprvs1=1@sparkpostmail1.com', 'Question about a fee'),
        'non-fee topic needs no fee entry': wrong_amounts('চাকরিতে বছরে কত দিন বেতনসহ ছুটি?', '', real) == [],
        'fee topic still beats non-fee word': wrong_amounts('ড্রাইভিং লাইসেন্স বেতন ফি ৯,৯৯৯ টাকা', '', real) == [9999],
        'fee file readable': len(real) >= 7 and all(rows for rows, _ in real.values()),
        'passport fees readable': {4025, 6325, 8625, 5750} <= real['passport'][1],
    }
    return [name for name, passed in cases.items() if not passed]


# ------------------------------------------------------------------ main

def guarded(name, fn, *a):
    try:
        fn(*a)
    except Exception as e:
        add(UNKNOWN, name, f'{type(e).__name__}: {str(e)[:140]}')


async def run(fees, config, before, open_items):
    async def yt():
        try:
            await youtube(fees, config, before)
        except Exception as e:
            add(UNKNOWN, 'YouTube', f'{type(e).__name__}: {str(e)[:140]}')
    await asyncio.gather(yt(), *[asyncio.to_thread(guarded, n, f, *a) for n, f, *a in (
        ('Site', site, fees), ('TikTok', tiktok, fees, config, before, open_items), ('Database', database), ('Government fee pages', fee_sources, open_items), ('Backup and health', machinery))])


def main():
    OUT.mkdir(mode=0o700, parents=True, exist_ok=True)
    open_items = load('open.json', {})
    if '--selftest' in sys.argv:
        failed = selftest()
        print('selftest: ' + ('FAILED ' + '; '.join(failed) if failed else 'all passed'))
        return 1 if failed else 0
    if '--done' in sys.argv:
        item = sys.argv[sys.argv.index('--done') + 1]
        if item not in open_items:
            print('no open item called', item, '. Open:', ', '.join(open_items) or 'none')
            return 1
        closed = open_items.pop(item)
        (OUT / 'open.json').write_text(json.dumps(open_items, ensure_ascii=False, indent=1))
        with (OUT / 'audit.jsonl').open('a') as f:
            f.write(json.dumps({'at': datetime.now().astimezone().isoformat(timespec='seconds'), 'closed': item, 'was': closed}, ensure_ascii=False) + '\n')
        print('closed', item)
        return 0

    started = time.time()
    # Woken from sleep, the Mac can run this before Wi-Fi is back.
    for _ in range(12):
        try:
            http(SITE, tries=1)
            break
        except Exception:
            time.sleep(5)
    failed = selftest()
    if failed:
        add(NEEDS, 'The checker itself', 'failed its own test: ' + '; '.join(failed))
    before = load('latest.json', {})
    asyncio.run(run(charter(), load('config.json', {}), before, open_items))
    for k, text in open_items.items():
        add(NEEDS, 'Open item', f'{text}\n      close with: npm run check -- --done {k}')

    now = datetime.now().astimezone()
    groups = {s: [r for r in results if r[0] == s] for s in (NEEDS, UNKNOWN, OK)}
    lines = [f'somossha.me daily check, {now:%A %d %B %Y, %H:%M %Z}',
             f'{len(groups[NEEDS])} need you, {len(groups[UNKNOWN])} could not be checked, {len(groups[OK])} fine', '']
    for s, rows in groups.items():
        if rows:
            lines += [s] + [f'  - {n}: {d}' for _, n, d in sorted(rows, key=lambda r: r[1])] + ['']
    text = '\n'.join(lines)
    print(text)

    if not evidence.get('videos'):
        evidence['videos'] = before.get('videos', {})
    snap = json.dumps({'at': now.isoformat(timespec='seconds'), 'results': results, **evidence}, ensure_ascii=False, indent=1)
    (OUT / 'latest.txt').write_text(text)
    (OUT / 'latest.json').write_text(snap)
    (OUT / f'{now:%Y-%m-%d}.json').write_text(snap)
    (OUT / 'open.json').write_text(json.dumps(open_items, ensure_ascii=False, indent=1))
    with (OUT / 'audit.jsonl').open('a') as f:
        f.write(json.dumps({'at': now.isoformat(timespec='seconds'), 'seconds': round(time.time() - started),
                            'needs': [r[1:] for r in groups[NEEDS]], 'could_not_check': [r[1:] for r in groups[UNKNOWN]],
                            'ok': len(groups[OK]), 'selftest': 'failed' if failed else 'passed',
                            'views': {k: v.get('views') for k, v in evidence['videos'].items()},
                            'bd_visits_7d': evidence.get('visits7d', {}).get('BD', 0) if 'visits7d' in evidence else None}, ensure_ascii=False) + '\n')
    if '--notify' in sys.argv and (groups[NEEDS] or groups[UNKNOWN]):
        subprocess.run(['osascript', '-e', f'display notification "{len(groups[NEEDS])} need you, {len(groups[UNKNOWN])} could not be checked. Tell Claude: check everything" with title "somossha.me"'], capture_output=True)
    return 0


if __name__ == '__main__':
    sys.exit(main())
