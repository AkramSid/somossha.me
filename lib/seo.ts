import type { Metadata } from 'next'
import { path, strings, type Lang } from '@/lib/i18n'

/**
 * One page's identity, for a search engine and for a shared link.
 *
 * WHY THIS IS A FUNCTION AND NOT A DEFAULT. Next merges metadata shallowly, so
 * a page that sets only `title` inherits the layout's `alternates` and
 * `openGraph` whole. The layout's say "this is the homepage". Until 2026-12-23
 * every fee page, category page and office page therefore told Google it was a
 * duplicate of `/`, which asks for it not to be indexed, and told Facebook its
 * real address was `/`, so a shared passport fee table arrived as the front
 * page. Nothing errored. scripts/seo-check.mjs now asks the built pages.
 *
 * `route` is the unprefixed path, '/fee/passport', never '/en/fee/passport'.
 */
export function pageMeta(
  lang: Lang, route: string, title: string, description?: string,
): Metadata {
  const s = strings(lang)
  const url = path(lang, route)
  const desc = description ?? s.brand.tagline
  const image = lang === 'bn' ? '/og.png' : '/og-en.png'
  return {
    title,
    description: desc,
    alternates: {
      canonical: url,
      languages: { 'bn-BD': path('bn', route), en: path('en', route) },
    },
    openGraph: {
      type: 'website',
      siteName: s.brand.name,
      title, description: desc, url,
      locale: lang === 'bn' ? 'bn_BD' : 'en_US',
      images: [{
        url: image, width: 1200, height: 630,
        alt: `${s.brand.name}, ${s.brand.titleLine}`,
      }],
    },
    twitter: { card: 'summary_large_image', title, description: desc, images: [image] },
  }
}
