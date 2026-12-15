import {describe, expect, it} from 'vitest'
import router from '@/router/router'

import {
  reportIdsFromRoute,
  routeForReportIds,
  sameReportIds,
} from '@/components/reports/reportRoutes'

describe('report routes', () => {
  it('reads up to three report IDs from route parameters in comparison order', () => {
    expect(reportIdsFromRoute({
      params: {report: '48', compare_with: '49', compare_with_2: '50'},
    })).toEqual([48, 49, 50])
  })

  it.each([
    ['/shared/report/48', 'shared_report', {report: '48'}],
    ['/shared/report/48/49', 'shared_report', {report: '48', compare_with: '49'}],
    ['/published/1/', 'published_report', {account: '1'}],
    ['/published/1/2/', 'published_report', {account: '1', list_id: '2'}],
  ])('resolves and rebuilds public report URL %s', (path, name, params) => {
    expect(router.resolve(path)).toMatchObject({name, params})
    expect(router.resolve({name, params}).fullPath).toBe(path)
  })

  it('builds a three-report Vue Router destination', () => {
    const destination = routeForReportIds([48, 49, 50])

    expect(destination).toEqual({
      name: 'three_numbered_reports',
      params: {report: 48, compare_with: 49, compare_with_2: 50},
    })
    expect(router.resolve(destination).fullPath).toBe('/report/48/49/50')
  })

  it('builds the empty, single, and two-report destinations', () => {
    expect(routeForReportIds([])).toEqual({path: '/report'})
    expect(routeForReportIds([48])).toEqual({
      name: 'numbered_report',
      params: {report: 48},
    })
    expect(routeForReportIds([48, 49])).toEqual({
      name: 'compared_numbered_report',
      params: {report: 48, compare_with: 49},
    })
  })

  it('limits programmatic report selections to three IDs', () => {
    expect(routeForReportIds([48, 49, 50, 51])).toEqual({
      name: 'three_numbered_reports',
      params: {report: 48, compare_with: 49, compare_with_2: 50},
    })
  })

  it('compares ordered report selections', () => {
    expect(sameReportIds([48, 49], [48, 49])).toBe(true)
    expect(sameReportIds([48, 49], [49, 48])).toBe(false)
    expect(sameReportIds([48], [48, 49])).toBe(false)
  })
})
