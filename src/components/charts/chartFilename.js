// SPDX-License-Identifier: Apache-2.0
import {format} from 'date-fns/format'

// Base name without the image extension.
export function chartFilename(reports, chartType, category, date = new Date()) {
  const name = reports.map(report => `${report.urllist_name || 'report'}-${report.id}`).join('-vs-')
  return [name, chartType, category, format(date, 'yyyy-MM-dd')].map(part =>
    part.normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .toLowerCase()
      .slice(0, 80)
  ).filter(Boolean).join('_')
}
