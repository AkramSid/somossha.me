/**
 * Shared client for the FREE-TIER Gemini API. PUBLIC DOCUMENTS ONLY.
 *
 * Read this before adding a caller.
 *
 * Google's free tier states, on the pricing page, "Content used to improve our
 * products: Yes". Everything sent through this module is training data for
 * somebody else. That is an acceptable price for a ministry's own PDF, which is
 * already public, and it is not acceptable for one line a citizen wrote about an
 * official who took money from them. /privacy tells reporters what happens to
 * what they type. Sending it here would make that page false.
 *
 * So the rule is structural, not a matter of remembering:
 *
 *   - This module reads GEMINI_KEY_PUBLIC_DOCS_ONLY, never GEMINI_API_KEY.
 *   - It lives in scripts/ and nothing under app/ or lib/ may import it.
 *   - scripts/key-guard.mjs fails the build if that is ever violated.
 *
 * Anything touching a complaint, an evidence photograph, a narrative or a
 * reporter's contact detail belongs on a model we host ourselves, where the text
 * never leaves the machine. Not here.
 */
import { readFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/**
 * Model per task, and the fallback for when the first has no capacity.
 *
 * Measured on the free tier, 2026-08-27, same 40-office batch to each:
 *   gemini-3.7-flash       503 UNAVAILABLE, "experiencing high demand"
 *   gemini-3.5-flash       ok, 15s
 *   gemini-2.5-flash       404, not served on v1beta for this project
 *   gemini-2.5-flash-lite  404, same
 *
 * 3.7 answers a one-line prompt and 503s on a real batch, so free-tier capacity
 * for the newest model is not something a run can depend on. Both entries are
 * pinned ids, never a `-latest` alias, and every report records which one
 * actually answered: a fallback nobody can see is a silent change of method.
 */
export const MODELS = {
  audit: { first: 'gemini-3.7-flash', then: 'gemini-3.5-flash' },
  extract: { first: 'gemini-3.7-flash', then: 'gemini-3.5-flash' },
}

const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models'

function envFile() {
  const out = {}
  let text = ''
  try {
    text = readFileSync(resolve(ROOT, '.env.local'), 'utf8')
  } catch {
    return out
  }
  for (const line of text.split('\n')) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/)
    if (m) out[m[1]] = m[2].replace(/^"|"$/g, '').trim()
  }
  return out
}

export function apiKey() {
  const env = envFile()
  const key = process.env.GEMINI_KEY_PUBLIC_DOCS_ONLY || env.GEMINI_KEY_PUBLIC_DOCS_ONLY
  if (!key) {
    console.error(
      'GEMINI_KEY_PUBLIC_DOCS_ONLY is not set.\n' +
      'Create a key on a Google Cloud project with NO billing account linked,\n' +
      'so it stays on the free tier, and put it in .env.local.\n' +
      'See the note in .env.local.example before you use it for anything.'
    )
    process.exit(1)
  }
  return key
}

/**
 * Models that have already proven unusable this run.
 *
 * Free-tier capacity does not flap: when 3.7 Flash is saturated it stays
 * saturated, and every batch after the first pays the same three minutes of
 * backoff to learn what the first one already found out. So a model that
 * exhausts its retries, or answers 404, is struck off for the rest of the
 * process and the run drops straight to the fallback.
 *
 * Deliberately per-process, not persisted. Tomorrow's capacity is not today's,
 * and a cache on disk would quietly pin this project to the older model forever.
 */
const dead = new Map()

function strike(id, why) {
  if (!dead.has(id)) {
    dead.set(id, why)
    console.warn(`    ${id} struck off for this run: ${why}`)
  }
}

/** True when every model for a task is struck off, so more batches are pointless. */
export const exhausted = task => [task.first, task.then].filter(Boolean).every(m => dead.has(m))

const sleep = ms => new Promise(r => setTimeout(r, ms))

/** Pull JSON out of a response that may or may not have honoured the schema. */
function parseJson(text) {
  const trimmed = text.trim()
  const unfenced = trimmed.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
  try {
    return JSON.parse(unfenced)
  } catch {
    // Last resort: the outermost {...} or [...] in the body.
    const m = unfenced.match(/[[{][\s\S]*[\]}]/)
    if (m) return JSON.parse(m[0])
    throw new Error(`model did not return JSON:\n${trimmed.slice(0, 400)}`)
  }
}

/**
 * One request, with a pinned fallback model behind it.
 *
 * `task` takes a MODELS entry ({first, then}); `model` takes a single id.
 * Returns { data, model } so a caller can record which model actually answered,
 * because on the free tier that is not knowable in advance.
 *
 * Three failures are handled differently on purpose:
 *   400 mentioning schema  our responseSchema is wrong. Drop it, retry once, and
 *                          let parseJson do the work rather than lose the run.
 *   404                    the model is not served to this project at all. No
 *                          amount of waiting fixes that, so move on immediately.
 *   429 / 5xx              capacity or rate limit. Back off, then fall back.
 */
export async function ask({ task, model, prompt, schema, parts = [], retries = 2 }) {
  const key = apiKey()
  const chain = task ? [task.first, task.then].filter(Boolean) : [model]
  if (!chain.length) throw new Error('ask() needs a task or a model')

  const base = {
    contents: [{ parts: [{ text: prompt }, ...parts] }],
    generationConfig: {
      responseMimeType: 'application/json',
      temperature: 0,
      ...(schema ? { responseSchema: schema } : {}),
    },
  }

  let lastError = 'no attempt made'

  for (const [i, id] of chain.entries()) {
    if (dead.has(id)) { lastError = `${id} struck off: ${dead.get(id)}`; continue }
    let withoutSchema = false

    for (let attempt = 0; attempt <= retries; attempt++) {
      const payload = withoutSchema
        ? { ...base, generationConfig: { ...base.generationConfig, responseSchema: undefined } }
        : base

      let res
      try {
        res = await fetch(`${ENDPOINT}/${id}:generateContent`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
          body: JSON.stringify(payload),
        })
      } catch (e) {
        // A thrown fetch is a network failure, not an HTTP status: DNS, a dropped
        // connection, a socket timeout on a request the model is still thinking
        // about. It has to be retried like a 5xx, or one blip loses 40 offices.
        lastError = `network on ${id}: ${e.message}`
        if (attempt < retries) {
          const wait = Math.min(30000, 2000 * 2 ** attempt)
          console.warn(`    ${id}: ${e.message}, waiting ${Math.round(wait / 1000)}s (${attempt + 1}/${retries})`)
          await sleep(wait)
          continue
        }
        break
      }

      if (res.ok) {
        const json = await res.json()
        const cand = json.candidates?.[0]
        if (!cand) throw new Error(`no candidate returned: ${JSON.stringify(json).slice(0, 300)}`)
        const text = (cand.content?.parts ?? []).map(p => p.text ?? '').join('')
        if (!text) throw new Error(`empty response, finishReason=${cand.finishReason}`)
        return { data: parseJson(text), model: id }
      }

      const body = await res.text()
      lastError = `${res.status} on ${id}: ${body.replace(/\s+/g, ' ').slice(0, 160)}`

      if (res.status === 400 && /schema/i.test(body) && !withoutSchema) {
        console.warn(`    ${id}: responseSchema rejected, retrying without it`)
        withoutSchema = true
        continue
      }

      if (res.status === 404) {
        strike(id, `404, not served to this project`)
        break
      }

      if ((res.status === 429 || res.status >= 500) && attempt < retries) {
        const wait = Math.min(30000, 2000 * 2 ** attempt)
        console.warn(`    ${id}: ${res.status}, waiting ${Math.round(wait / 1000)}s (${attempt + 1}/${retries})`)
        await sleep(wait)
        continue
      }

      break
    }

    if (/^(429|5\d\d|network)/.test(lastError.split(" on ")[0]) || /^network/.test(lastError)) {
      strike(id, lastError.slice(0, 60))
    }
    if (i < chain.length - 1 && !dead.has(chain[i + 1])) console.warn(`    falling back to ${chain[i + 1]}`)
  }

  throw new Error(`all models failed. last: ${lastError}`)
}

/** Free-tier limits are per project and unpublished. Pace requests. */
export const PACE_MS = 4000
export const pace = () => sleep(PACE_MS)
