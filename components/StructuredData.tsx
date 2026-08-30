import { SITE } from '@/lib/cite'
import { strings, type Lang } from '@/lib/i18n'

/**
 * JSON-LD, so a search engine can tell what this site IS.
 *
 * WHY IT IS WORTH THE BYTES on a site that counts them. A crawler reading the
 * HTML learns that a page exists and roughly what words are on it. It cannot
 * tell, from prose alone, that this is one organisation publishing a dataset
 * about a named country's public administration, that the Bangla and English
 * pages are one thing, or that a complaint page is a dated record rather than a
 * blog post. That is what the graph below states, in about 900 bytes, once, in
 * the layout, gzipped alongside the rest of the head.
 *
 * NO ORGANISATION ADDRESS, NO FOUNDER, NO EMPLOYEE. Every optional field that
 * schema.org offers for an `Organization` is a field that would link this
 * anonymously-operated ledger to a person or a place, and search engines do not
 * need any of them to understand the site. `url`, `name`, `logo` and one contact
 * address that is already published on every page is the whole of it.
 *
 * `inLanguage` matters more here than on most sites: without it a Bangla page
 * about Bangladesh can be classified as the wrong language entirely, and the
 * two-language pair reads as duplicate content rather than as translations.
 *
 * THE SEARCH ACTION IS REAL. `/track` takes a complaint number, which is the one
 * thing a returning citizen searches for, so the `SearchAction` points there
 * rather than at an invented endpoint. Declaring one that does not work is worse
 * than declaring none.
 */
export default function StructuredData({ lang }: { lang: Lang }) {
  const s = strings(lang)
  const home = lang === 'en' ? `${SITE}/en` : SITE

  const graph = [
    {
      '@type': 'Organization',
      '@id': `${SITE}/#org`,
      name: s.brand.name,
      alternateName: 'Somossha',
      url: SITE,
      logo: `${SITE}/icon.png`,
      description: s.brand.tagline,
      email: 'somossha@somossha.me',
      // What the ledger is about, so the site is classified against the subject
      // rather than only against its words.
      knowsAbout: [
        'public administration in Bangladesh',
        'government accountability',
        'citizen complaints',
        'transparency',
      ],
      areaServed: { '@type': 'Country', name: 'Bangladesh' },
    },
    {
      '@type': 'WebSite',
      '@id': `${SITE}/#site`,
      url: home,
      name: s.brand.name,
      description: s.brand.tagline,
      inLanguage: lang === 'en' ? 'en' : 'bn-BD',
      publisher: { '@id': `${SITE}/#org` },
      potentialAction: {
        '@type': 'SearchAction',
        target: {
          '@type': 'EntryPoint',
          urlTemplate: `${lang === 'en' ? `${SITE}/en` : SITE}/track?id={search_term_string}`,
        },
        'query-input': 'required name=search_term_string',
      },
    },
    {
      // The ledger itself, as a dataset. This is the entry that makes the site
      // legible to anyone looking for data on the subject rather than for a
      // page about it, and it is an honest claim: the figures are published,
      // dated and derived from rows.
      '@type': 'Dataset',
      '@id': `${SITE}/#dataset`,
      name: s.brand.name,
      description: s.brand.tagline,
      url: `${home === SITE ? SITE : home}/explore`,
      creator: { '@id': `${SITE}/#org` },
      isAccessibleForFree: true,
      inLanguage: ['bn-BD', 'en'],
      spatialCoverage: { '@type': 'Place', name: 'Bangladesh' },
      // No `distribution`: the CSV routes are keyed and unpublished, and
      // advertising a download that answers 404 is a broken promise to a
      // crawler as much as to a person.
    },
  ]

  return (
    <script
      type="application/ld+json"
      // Rendered by the framework, from a literal object built here. No user
      // input reaches it, and `</script>` cannot appear in a JSON string, so
      // there is nothing here to break out of.
      dangerouslySetInnerHTML={{ __html: JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }) }}
    />
  )
}

/**
 * One complaint, as a dated record.
 *
 * `Report` is a schema.org subtype of `Article`, which is exactly what a
 * published complaint is: a piece of writing with an author, a date and a
 * subject. The alternative, `Article`, would classify it as journalism, and
 * `Claim` would be closer but is barely supported.
 *
 * `author` is the ORGANISATION, never the reporter. That is not a modelling
 * shortcut, it is the content rule: nothing published here names a person, and a
 * structured-data field is published content. The reporter is anonymous and this
 * markup must not be the one place that stops being true.
 */
export function ReportData({
  lang, id, subject, narrative, occurredOn, createdAt, office, district,
}: {
  lang: Lang
  id: string
  subject: string
  narrative: string
  occurredOn: string
  createdAt: string
  office: string
  district: string
}) {
  const url = `${SITE}${lang === 'en' ? '/en' : ''}/r/${id}`
  const data = {
    '@context': 'https://schema.org',
    '@type': 'Report',
    '@id': `${url}#report`,
    url,
    headline: subject,
    abstract: narrative.replace(/\s+/g, ' ').slice(0, 300),
    datePublished: createdAt,
    dateCreated: occurredOn,
    inLanguage: lang === 'en' ? 'en' : 'bn-BD',
    identifier: id,
    author: { '@id': `${SITE}/#org` },
    publisher: { '@id': `${SITE}/#org` },
    isPartOf: { '@id': `${SITE}/#dataset` },
    about: [
      { '@type': 'GovernmentOrganization', name: office },
      { '@type': 'Place', name: district },
    ],
  }
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  )
}
