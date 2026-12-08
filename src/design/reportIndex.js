export function groupReports(reports, { published = false, scores = new Map() } = {}) {
  const groups = new Map()
  for (const report of reports) {
    const name = report.urllist_name || report.urllist__name || report.list_name || ''
    const listId = report.urllist_id ?? report.urllist__id
    const key = listId == null ? `name:${name}` : `id:${listId}`
    const type = report.report_type || report.type || 'web'
    const id = published ? report.public_report_code : (report.report ?? report.id)
    if (!groups.has(key)) groups.set(key, { key, name, sets: new Map() })
    const group = groups.get(key)
    if (!group.sets.has(type))
      group.sets.set(type, { key: `${key}:${type}`, name, type, reports: [] })
    group.sets.get(type).reports.push({
      ...report,
      id,
      type,
      count: report.total_urls ?? report.number_of_urls,
      score: report.average_internet_nl_score ?? scores.get(String(id)) ?? null,
      to: `/${published ? 'shared/report' : 'report'}/${encodeURIComponent(id)}`,
    })
  }
  return [...groups.values()]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((group) => ({
      ...group,
      sets: [...group.sets.values()]
        .sort((a, b) => a.type.localeCompare(b.type) * -1)
        .map((set) => ({
          ...set,
          reports: set.reports.sort((a, b) => Date.parse(b.at_when) - Date.parse(a.at_when)),
        })),
    }))
}
