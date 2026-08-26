import { existsSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { dirname, resolve as pres } from 'node:path'

const ROOT = pres(fileURLToPath(import.meta.url), '../..')

export async function resolve(specifier, context, next) {
  let spec = specifier
  if (spec.startsWith('@/')) spec = pathToFileURL(pres(ROOT, spec.slice(2))).href
  const isRel = spec.startsWith('./') || spec.startsWith('../')
  if (isRel || spec.startsWith('file:')) {
    const base = context.parentURL ? dirname(fileURLToPath(context.parentURL)) : ROOT
    const abs = spec.startsWith('file:') ? fileURLToPath(spec) : pres(base, spec)
    for (const cand of [abs, `${abs}.ts`, `${abs}.tsx`, `${abs}/index.ts`]) {
      if (existsSync(cand) && !cand.endsWith('/')) return next(pathToFileURL(cand).href, context)
    }
  }
  return next(specifier, context)
}
