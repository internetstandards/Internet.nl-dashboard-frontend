import { describe, expect, it } from 'vitest'
import {
  ratingFor,
  reportScore,
  compareRating,
  verdictInfo,
  reportIdFromInput,
} from '../reportModel'
import { previousMonthRange, monthlyTrend, normalizeUsers } from '../statisticsModel'
import { duration, scanDuration, safeWebUrl } from '../workspaceQueries'
import { scanPresentation } from '../scanPresentation'

describe('report results', () => {
  it('reads current and legacy endpoint ratings and preserves a zero score', () => {
    const old = {
      endpoints: [
        { ratings_by_type: { internet_nl_score: { internet_nl_score: 0 }, dnssec: { ok: 1 } } },
      ],
    }
    expect(reportScore(old)).toBe(0)
    expect(verdictInfo(ratingFor(old, 'dnssec'), 'dnssec').label).toBe('Passed')
    expect(ratingFor({ endpoints: [] }, 'dnssec')).toBeNull()
    expect(reportScore({ endpoints: [] })).toBeNull()
    expect(
      ratingFor(
        { endpoints: [{ ratings: {} }, { ratings: { dnssec: { test_result: 'failed' } } }] },
        'dnssec',
      ),
    ).toEqual({ test_result: 'failed' })
  })
  it('does not count untestable, missing or unchanged results as improvements', () => {
    const failed = { test_result: 'failed', simple_progression: 100 },
      passed = { test_result: 'passed', simple_progression: 400 }
    expect(compareRating(passed, failed, 'dnssec')).toBe('Improved')
    expect(compareRating(failed, passed, 'dnssec')).toBe('Regressed')
    expect(compareRating(passed, passed, 'dnssec')).toBe('')
    expect(compareRating(passed, { test_result: 'not_testable' }, 'dnssec')).toBe('')
    expect(compareRating(passed, null, 'dnssec')).toBe('')
  })
  it('accepts existing and prototype report links and rejects invalid IDs', () => {
    expect(reportIdFromInput('http://localhost:5173/shared/report/example-code?mode=dark')).toBe(
      'example-code',
    )
    expect(reportIdFromInput('/shared/report/example-code')).toBe('example-code')
    expect(reportIdFromInput('/report/42', false)).toBe('42')
    expect(reportIdFromInput('not a code')).toBe('')
    expect(reportIdFromInput('../reports')).toBe('')
    expect(reportIdFromInput('/shared/report/%not-encoded')).toBe('')
  })
})
describe('statistics', () => {
  it('uses the complete previous calendar month across a year boundary', () => {
    expect(previousMonthRange(new Date(2026, 0, 15))).toEqual({
      startDate: '2025-12-01',
      endDate: '2025-12-31',
      maxRecords: 10,
    })
    expect(previousMonthRange(new Date(2024, 2, 1)).endDate).toBe('2024-02-29')
  })
  it('fills missing months between real observations without dropping zero values', () => {
    expect(monthlyTrend({ per_month: { 2025: { 11: 4 }, 2026: { 2: 0 } } })).toEqual({
      labels: ['2025-11', '2025-12', '2026-01', '2026-02'],
      values: [4, 0, 0, 0],
    })
  })
  it('supports the actors/verbs API and its earlier users/actions representation', () => {
    const a = normalizeUsers({
      actors: [
        {
          actor: 'Admin',
          total_actions: 7,
          total_distinct_verbs: 2,
          verbs: { login: 2, report: 5 },
        },
      ],
    })[0]
    expect(a).toMatchObject({
      name: 'Admin',
      total: 7,
      distinct: 2,
      actions: [
        { name: 'report', count: 5 },
        { name: 'login', count: 2 },
      ],
    })
    expect(normalizeUsers({ users: [{ user: 'Other', actions: { login: 1 } }] })[0]).toMatchObject({
      name: 'Other',
      distinct: 1,
    })
  })
})
describe('scan presentation', () => {
  it('formats API runtimes as milliseconds and freezes completed scan durations', () => {
    expect(duration(65000)).toBe('1m 5s')
    expect(
      scanDuration({
        runtime: 999999999,
        started_on: '2026-01-01T00:00:00Z',
        finished_on: '2026-01-01T00:01:05Z',
      }),
    ).toBe('1m 5s')
  })
  it('keeps recoverable scan errors cancellable and recognises terminal states', () => {
    expect(scanPresentation({ state: 'network_error' })).toMatchObject({
      active: true,
      error: true,
      color: 'error',
    })
    expect(scanPresentation({ state: 'finished' })).toMatchObject({
      active: false,
      finished: true,
      progress: 100,
    })
    expect(scanPresentation({ state: 'cancelled' })).toMatchObject({
      active: false,
      cancelled: true,
    })
  })
  it('only exposes HTTP links from scan and report data', () => {
    expect(safeWebUrl('javascript:alert(1)')).toBe('')
    expect(safeWebUrl('https://internet.nl/')).toBe('https://internet.nl/')
  })
})
