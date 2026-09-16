import { readFileSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const CFG_DIR = join(homedir(), '.config', 'somossha');
const CFG = join(CFG_DIR, 'reddit.json');

/**
 * The OAuth script-app path is dead on arrival as of Sep 2026: Reddit routes
 * app creation through the Responsible Builder Policy and requires Devvit
 * developer-profile registration, and the password grant breaks with 2FA.
 * Kept because it documents the token dance for a future app; the working path
 * is the CDP/headful-Chrome automation in the operator's outreach notes.
 */
function loadCreds() {
  if (existsSync(CFG)) return JSON.parse(readFileSync(CFG, 'utf8'));
  return {
    clientId: process.env.REDDIT_CLIENT_ID,
    clientSecret: process.env.REDDIT_CLIENT_SECRET,
    username: process.env.REDDIT_USERNAME,
    password: process.env.REDDIT_PASSWORD,
  };
}

function ua(c) {
  return `darwin:com.somossha.outreach:v0.1 (by /u/${c.username})`;
}

async function getToken(c) {
  const res = await fetch('https://www.reddit.com/api/v1/access_token', {
    method: 'POST',
    headers: {
      Authorization: 'Basic ' + Buffer.from(`${c.clientId}:${c.clientSecret}`).toString('base64'),
      'User-Agent': ua(c),
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ grant_type: 'password', username: c.username, password: c.password }),
  });
  const j = await res.json();
  if (!res.ok || !j.access_token) throw new Error('token failed: ' + JSON.stringify(j).slice(0, 300));
  return j.access_token;
}

async function postComment(c, thingId, text) {
  if (/^\s*$/.test(text)) throw new Error('empty comment');
  const t = await getToken(c);
  const res = await fetch('https://oauth.reddit.com/api/comment', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + t,
      'User-Agent': ua(c),
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ api_type: 'json', thing_id: thingId, text }),
  });
  const j = await res.json();
  if (!res.ok || j.json?.errors?.length) throw new Error('comment failed: ' + JSON.stringify(j).slice(0, 400));
  return j.data;
}

async function main() {
  const [, , thingId, textFile] = process.argv;
  if (!thingId || !textFile) throw new Error('usage: node reddit-post.mjs <thing_id> <textfile>');
  const c = loadCreds();
  const missing = ['clientId', 'clientSecret', 'username', 'password'].filter((k) => !c[k]);
  if (missing.length) throw new Error('missing creds: ' + missing.join(', '));
  const text = readFileSync(textFile, 'utf8');
  const d = await postComment(c, thingId, text);
  console.log('POSTED: https://www.reddit.com' + d.permalink);
}

if (process.argv[1] && process.argv[1].endsWith('reddit-post.mjs')) main().catch((e) => { console.error(e.message); process.exit(1); });