export function previousMonthRange(now = new Date()) {
  const iso = (date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  return {
    startDate: iso(new Date(now.getFullYear(), now.getMonth() - 1, 1)),
    endDate: iso(new Date(now.getFullYear(), now.getMonth(), 0)),
    maxRecords: 10,
  }
}
export function historyYears(data = {}) {
  return [...new Set([...Object.keys(data.per_year || {}), ...Object.keys(data.per_month || {})])]
    .filter((year) => /^\d{4}$/.test(year))
    .sort()
}
export function monthlyTrend(data = {}) {
  const known = Object.entries(data.per_month || {})
    .flatMap(([year, months]) =>
      Object.keys(months || {})
        .filter((month) => Number(month) >= 1 && Number(month) <= 12 && /^\d{4}$/.test(year))
        .map((month) => ({ year: Number(year), month: Number(month) })),
    )
    .sort((a, b) => a.year - b.year || a.month - b.month)
  const years = historyYears(data)
  const start = known[0] || (years.length ? { year: Number(years[0]), month: 1 } : null)
  const end = known.at(-1) || (years.length ? { year: Number(years.at(-1)), month: 12 } : null)
  const labels = [],
    values = []
  if (!start || !end) return { labels, values }
  for (
    let index = start.year * 12 + start.month - 1;
    index <= end.year * 12 + end.month - 1;
    index++
  ) {
    const year = Math.floor(index / 12),
      month = (index % 12) + 1
    labels.push(`${year}-${String(month).padStart(2, '0')}`)
    values.push(Number(data.per_month?.[year]?.[month]) || 0)
  }
  return { labels, values }
}
export function normalizeUsers(data = {}) {
  return (data.users || data.actors || []).map((user, index) => {
    const actions = Object.entries(user.actions || user.verbs || {})
      .map(([name, count]) => ({ name, count: Number(count) || 0 }))
      .sort((a, b) => b.count - a.count)
    return {
      id: `${user.actor_content_type_id ?? user.user_content_type_id}-${user.actor_object_id ?? user.user_object_id}-${index}`,
      name: user.actor || user.user || '—',
      total: Number(user.total_actions) || 0,
      distinct:
        Number(user.total_distinct_actions ?? user.total_distinct_verbs ?? actions.length) || 0,
      actions,
    }
  })
}
