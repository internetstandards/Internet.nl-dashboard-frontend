// SPDX-License-Identifier: Apache-2.0

function ratingsFor(domain) {
  const endpoint = domain?.endpoints?.[0]
  return endpoint?.ratings ?? endpoint?.ratings_by_type
}

// Keep the large rating objects in the original report. Tabulator reads only the
// selected fields, even when switching from a summary to a wide category.
export function reportRows(reports) {
  const previous = reports[1]?.calculation.urls_by_url
  return reports[0].calculation.urls.map(domain => {
    const ratings = ratingsFor(domain)
    return {
      url: domain.url,
      score: ratings?.internet_nl_score?.internet_nl_score,
      ratings,
      previous: ratingsFor(previous?.[domain.url]),
    }
  })
}

export function visibleFields(groups, visibility) {
  return groups.flatMap(group => group.fields
    .filter(field => visibility[field.name]?.visible)
    .map(({name}, index) => ({name, group, first: index === 0})))
}

export function verdict(rating, name, summary) {
  if (!rating || typeof rating !== 'object') return null
  if ('test_result' in rating) return rating.test_result || null
  // API v1 has an ok flag for categories and a separate verdict for subtests.
  if (!summary) return rating.simple_verdict || null
  if (rating.ok == null) return null
  if (rating.ok > 0) return 'passed'
  return name === 'internet_nl_web_appsecpriv' ? 'warning' : 'failed'
}

// Check the whole report so zooming doesn't change which domains qualify.
// A failed scan can populate every metric with an error placeholder.
export function hasMetricResults({ratings, score}, categories) {
  if (!ratings || score === 'error') return false
  return categories.some(category =>
    category.fields.some(({name}) => verdict(ratings[name], name, true)) ||
    category.categories.some(group =>
      group.fields.some(({name}) => verdict(ratings[name], name, false))))
}

const categoryOrder = {passed: 4, warning: 3, info: 2, failed: 1}

export function change(current, previous) {
  if (current == null || previous == null || current === previous || current === 'error' || previous === 'error') return ''
  return current > previous ? 'improved' : 'regressed'
}

export function metricChange(current, previous, name, summary) {
  if (!current || !previous) return ''
  const now = verdict(current, name, summary)
  const before = verdict(previous, name, summary)
  // Errors, skipped tests and unknowns are neutral in either direction.
  if (now === before || !categoryOrder[now] || !categoryOrder[before]) return ''
  return summary
    ? change(categoryOrder[now], categoryOrder[before])
    : change(current.simple_progression, previous.simple_progression)
}

export function formatEvidence(value) {
  if (typeof value === 'string') {
    if (!value.startsWith('{') || value === '{}') return ''
    try {
      value = JSON.parse(value)
    } catch {
      return value
    }
  }
  return value && Object.keys(value).length ? JSON.stringify(value, null, 2) : ''
}
