// SPDX-License-Identifier: Apache-2.0
import {describe, expect, it} from 'vitest'
import {change, formatEvidence, hasMetricResults, metricChange, reportRows, verdict, visibleFields} from '../reportMetrics'

describe('report metrics', () => {
  it('joins comparison ratings by domain without copying or mutating the source reports', () => {
    const ratings = {internet_nl_score: {internet_nl_score: 0}}
    const previous = {internet_nl_score: {internet_nl_score: 50}}
    const urls = Object.freeze([
      {url: 'b.nl', endpoints: [{ratings}]},
      {url: 'a.nl', endpoints: []},
    ])
    const urls_by_url = {'b.nl': {endpoints: [{ratings_by_type: previous}]}}
    const rows = reportRows([{calculation: {urls}}, {calculation: {urls_by_url}}])

    expect(rows.map(row => row.url)).toEqual(['b.nl', 'a.nl'])
    expect(rows[0].ratings).toBe(ratings)
    expect(rows[0].previous).toBe(previous)
    expect(rows[0].score).toBe(0)
    expect(rows[1].score).toBeUndefined()
    expect(rows[1].previous).toBeUndefined()
    expect(change(0, 50)).toBe('regressed')
    expect(change(50, undefined)).toBe('')
  })

  it('marks the first visible field in each group and skips hidden groups', () => {
    const groups = [
      {fields: [{name: 'a'}, {name: 'b'}, {name: 'c'}]},
      {fields: [{name: 'd'}]},
      {fields: [{name: 'e'}]},
    ]
    const visible = {visible: true}
    expect(visibleFields(groups, {a: {visible: false}, b: visible, c: visible, e: visible})).toEqual([
      {name: 'b', group: groups[0], first: true},
      {name: 'c', group: groups[0], first: false},
      {name: 'e', group: groups[2], first: true},
    ])
  })

  it('handles legacy category flags and detail verdicts', () => {
    expect(verdict({ok: 0}, 'internet_nl_web_appsecpriv', true)).toBe('warning')
    expect(verdict({ok: 0}, 'tls', true)).toBe('failed')
    expect(verdict({simple_verdict: 'info'}, 'tls', false)).toBe('info')
  })

  it('distinguishes missing metrics from explicit errors and skipped tests', () => {
    for (const rating of [undefined, null, {}, {test_result: null, ok: 0}, {test_result: ''}]) {
      expect(verdict(rating, 'tls', true)).toBeNull()
      expect(verdict(rating, 'tls', false)).toBeNull()
    }
    expect(verdict({test_result: 'error_in_test'}, 'tls', false)).toBe('error_in_test')
    expect(verdict({test_result: 'not_tested'}, 'tls', false)).toBe('not_tested')
  })

  it('checks category and detail results independently of comparison data', () => {
    const groups = [{fields: [{name: 'tls'}], categories: [{fields: [{name: 'hsts'}]}]}]
    expect(hasMetricResults({}, groups)).toBe(false)
    expect(hasMetricResults({ratings: {internet_nl_score: {test_result: 80}}, previous: {tls: {ok: 1}}}, groups)).toBe(false)
    expect(hasMetricResults({ratings: {tls: {ok: 0}}}, groups)).toBe(true)
    expect(hasMetricResults({ratings: {hsts: {simple_verdict: 'failed'}}}, groups)).toBe(true)
  })

  it('treats a failed scan as empty, while retaining zero scores and individual test errors', () => {
    const groups = [{fields: [{name: 'tls'}], categories: []}]
    const ratings = {tls: {test_result: 'error'}}
    expect(hasMetricResults({score: 'error', ratings}, groups)).toBe(false)
    expect(hasMetricResults({score: 0, ratings}, groups)).toBe(true)
    expect(change('error', 80)).toBe('')
    expect(change(80, 'error')).toBe('')
  })

  it('compares categories by verdict and details by progression, keeping skipped tests neutral', () => {
    const passed = {test_result: 'passed', simple_progression: 400}
    const failed = {simple_verdict: 'failed', simple_progression: 100}
    expect(metricChange(passed, {ok: 0}, 'tls', true)).toBe('improved')
    expect(metricChange(failed, passed, 'tls', false)).toBe('regressed')
    expect(metricChange(passed, {test_result: 'not_tested', simple_progression: 0}, 'tls', false)).toBe('')
    expect(metricChange(passed, undefined, 'tls', false)).toBe('')
  })

  it('formats measurement evidence lazily and tolerates malformed data', () => {
    expect(formatEvidence('{}')).toBe('')
    expect(formatEvidence('{"key":1}')).toBe('{\n  "key": 1\n}')
    expect(formatEvidence('{invalid')).toBe('{invalid')
    expect(formatEvidence(undefined)).toBe('')
  })
})
