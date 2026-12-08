import groups from './reportMetricGroups.json'
import { metric as english } from '@/locales/en.json'
import { metric as dutch } from '@/locales/nl.json'

export function metricText(key, locale = 'en', part = 'title') {
  const categoryNames = {
    internet_nl_web_ipv6: ['IPv6', 'IPv6'],
    internet_nl_mail_dashboard_ipv6: ['IPv6', 'IPv6'],
    internet_nl_web_dnssec: ['DNSSEC', 'DNSSEC'],
    internet_nl_mail_dashboard_dnssec: ['DNSSEC', 'DNSSEC'],
    internet_nl_web_tls: ['HTTPS', 'HTTPS'],
    internet_nl_mail_dashboard_tls: ['STARTTLS', 'STARTTLS'],
    internet_nl_web_appsecpriv: ['Security options', 'Beveiligingsopties'],
    internet_nl_mail_dashboard_auth: ['Email authentication', 'E-mailauthenticatie'],
    internet_nl_web_rpki: ['RPKI', 'RPKI'],
    internet_nl_mail_dashboard_rpki: ['RPKI', 'RPKI'],
  }
  if (part === 'title' && categoryNames[key]) return categoryNames[key][locale === 'nl' ? 1 : 0]
  const metric = (locale === 'nl' ? dutch : english)[key] || english[key]
  return (
    metric?.[part] ||
    english[key]?.[part] ||
    key.replace(/^internet_nl_(?:web_|mail_)?/, '').replaceAll('_', ' ')
  )
}
export function hierarchy(type, locale = 'en') {
  const translate = (key) => {
    if (!key?.startsWith('metric.')) return key
    const path = key.slice(7).split('.')
    const source = locale === 'nl' ? dutch : english
    return (
      path.reduce((data, part) => data?.[part], source) ||
      path.reduce((data, part) => data?.[part], english) ||
      path[0]
    )
  }
  const group = groups.find((group) => group.name === type) || groups[0]
  return group.categories.map((category) => ({
    ...category,
    label: category.key.includes('legacy')
      ? translate(category.label)
      : metricText(category.key, locale),
    categories: category.categories.map((sub) => ({ ...sub, label: translate(sub.label) })),
  }))
}
export function ratingFor(domain, metric) {
  if (!domain) return null
  return (
    domain.ratings?.[metric] ||
    domain.endpoints
      ?.map((endpoint) => (endpoint.ratings || endpoint.ratings_by_type || {})[metric])
      .find(Boolean) ||
    null
  )
}
export function reportScore(domain) {
  for (const key of [
    'internet_nl_score',
    'internet_nl_web_overall_score',
    'internet_nl_mail_dashboard_overall_score',
  ]) {
    const value = ratingFor(domain, key)?.internet_nl_score
    if (value != null && Number.isFinite(Number(value))) return Number(value)
  }
  return null
}
export function verdict(rating, metric = '') {
  if (!rating) return 'unknown'
  const result = rating.test_result ?? rating.simple_verdict
  if (result != null) return String(result).replaceAll('-', '_')
  if (rating.ok != null)
    return rating.ok > 0 ? 'passed' : metric === 'internet_nl_web_appsecpriv' ? 'warning' : 'failed'
  return 'unknown'
}
export const verdicts = {
  passed: { label: 'Passed', color: 'success', rank: 4 },
  warning: { label: 'Warning', color: 'warning', rank: 3 },
  info: { label: 'Informational', color: 'info', rank: 2 },
  failed: { label: 'Failed', color: 'error', rank: 1 },
  error: { label: 'Test error', color: 'error', rank: 0 },
  error_in_test: { label: 'Test error', color: 'error', rank: 0 },
  not_testable: { label: 'Not testable', color: undefined, rank: -1 },
  not_tested: { label: 'Not tested', color: undefined, rank: -1 },
  not_applicable: { label: 'Not applicable', color: undefined, rank: -1 },
  no_mx: { label: 'Not applicable', color: undefined, rank: -1 },
  unknown: { label: 'No result', color: undefined, rank: -2 },
}
export const verdictInfo = (rating, metric) => verdicts[verdict(rating, metric)] || verdicts.unknown
export function compareRating(current, previous, metric) {
  if (!current || !previous) return ''
  const next = verdict(current, metric),
    old = verdict(previous, metric)
  if (
    next === old ||
    [next, old].some((value) => !['passed', 'warning', 'info', 'failed'].includes(value))
  )
    return ''
  const a = Number(current.simple_progression),
    b = Number(previous.simple_progression)
  const difference =
    Number.isFinite(a) && Number.isFinite(b)
      ? a - b
      : verdictInfo(current, metric).rank - verdictInfo(previous, metric).rank
  return difference > 0 ? 'Improved' : difference < 0 ? 'Regressed' : ''
}
export function plainText(value) {
  if (!value) return ''
  const document = new DOMParser().parseFromString(
    String(value).replace(/<\/p>/g, '</p>\n\n'),
    'text/html',
  )
  return document.body.textContent.trim()
}
export function evidenceText(rating) {
  const value = rating?.evidence || rating?.technical_details
  if (!value || value === '{}') return ''
  if (typeof value === 'object') return JSON.stringify(value, null, 2)
  try {
    return JSON.stringify(JSON.parse(value), null, 2)
  } catch {
    return String(value)
  }
}
export function reportIdFromInput(value, shared = true) {
  const text = String(value || '').trim()
  const match = text.match(shared ? /\/shared\/report\/([^/?#]+)/ : /\/report\/(\d+)/)
  let id = text
  try {
    if (match) id = decodeURIComponent(match[1])
  } catch {
    return ''
  }
  return (shared ? /^[a-zA-Z0-9_-]+$/.test(id) : /^\d+$/.test(id)) ? id : ''
}
