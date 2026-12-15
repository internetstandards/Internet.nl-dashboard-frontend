// SPDX-License-Identifier: Apache-2.0
import {ratingColors} from './reportColors'

function mean(values) {
  const available = values.filter(Number.isFinite)
  if (!available.length) return null
  return Math.round(100 * available.reduce((sum, value) => sum + value, 0) / available.length) / 100
}

// The chart and its accessible table share the same rows, including missing metrics.
export function reportBars({reports, axis, cumulative, showAverage, categoryNames, t}) {
  const stats = reports.map(report => report.calculation?.statistics_per_issue_type ?? {})
  const metrics = axis.filter(key => stats.some(report => report[key]))
  const labels = metrics.map(key => [t('metric.' + key + '.title'), categoryNames[key] || ''])
  const includeAverage = showAverage && metrics.length > 1
  if (includeAverage) {
    labels.push(t(cumulative ? 'chart.cumulative-percentage-bar-chart.average' : 'chart.percentage-bar-chart.average'))
  }

  const groups = cumulative ? [stats] : stats.map(report => [report])
  const datasets = groups.flatMap((group, index) => {
    const prefix = groups.length > 1 ? '#' + reports[index].id + ': ' : ''
    return Object.keys(ratingColors).map(key => {
      const data = metrics.map(metric => {
        const values = group.map(report => report[metric] ? Number(report[metric][key] ?? 0) : null)
        return cumulative ? mean(values) : values[0]
      })
      if (includeAverage) {
        data.push(mean(data.filter((_, i) => !metrics[i].endsWith('_legacy_category'))))
      }
      return {key, stack: String(index), label: prefix + t('metric.rating.' + key), data}
    })
  })
  const table = {
    headers: [t('report.nested-report-charts.category'), ...datasets.map(dataset => dataset.label)],
    rows: labels.map((label, index) => [
      Array.isArray(label) ? label.filter(Boolean).join('\n') : label,
      ...datasets.map(({data}) => data[index] == null ? null : data[index] + '%'),
    ]),
  }
  return {metrics, labels, datasets, table}
}
