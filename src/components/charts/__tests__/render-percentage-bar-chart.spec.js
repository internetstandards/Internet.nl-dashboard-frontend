// SPDX-License-Identifier: Apache-2.0
import {shallowMount} from '@vue/test-utils'
import {describe, expect, it} from 'vitest'
import {reportBars} from '../reportBars'
import PercentageBarChart from '../render-percentage-bar-chart.vue'
import EChart from '../EChart.vue'

const report = (id, tls, rpki) => ({
  id,
  calculation: {statistics_per_issue_type: {
    tls: {pct_ok: tls, pct_high: 100 - tls},
    rpki: rpki == null ? undefined : {pct_ok: rpki},
  }},
})
const defaults = {
  axis: ['tls', 'missing', 'rpki'],
  reports: [report(1, 80, 60)],
  categoryNames: {},
  showAverage: true,
  t: key => key,
}

describe('report bars', () => {
  it('uses the table values in the chart, omitting empty legend entries', () => {
    const chartData = reportBars(defaults)
    const wrapper = shallowMount(PercentageBarChart, {props: {chartData, title: 'Test'}})
    const options = wrapper.findComponent(EChart).props('options')(1000)
    expect(chartData.labels).toEqual([
      ['metric.tls.title', ''], ['metric.rpki.title', ''], 'chart.percentage-bar-chart.average',
    ])
    expect(chartData.datasets[0].data).toEqual([80, 60, 70])
    expect(options.series[0].data).toEqual(chartData.datasets[0].data)
    expect(options.legend.data).toEqual(['metric.rating.pct_ok', 'metric.rating.pct_high'])
    expect(options.legend.selected['metric.rating.pct_high']).toBe(false)
  })

  it('links only the eligible bars to category details and excludes averages', () => {
    const chartData = reportBars(defaults)
    const wrapper = shallowMount(PercentageBarChart, {
      props: {chartData, title: 'Test', zoomTargets: ['category:tls', null]},
    })
    const chart = wrapper.findComponent(EChart)
    for (const width of [400, 900]) {
      const options = chart.props('options')(width)
      expect(options.series[0].data).toEqual([{value: 80, cursor: 'zoom-in'}, 60, 70])
    }
    for (const dataIndex of [0, 1, 2]) {
      chart.vm.$emit('chart-click', {seriesType: 'bar', dataIndex})
    }
    expect(wrapper.emitted('zoom')).toEqual([['category:tls']])
  })

  it('aligns the report stacks and keeps cumulative results independent', () => {
    const reports = [report(1, 80, 60), report(2, 45, null)]
    const comparison = reportBars({...defaults, reports})
    const cumulative = reportBars({...defaults, reports, cumulative: true})
    const passed = comparison.datasets.filter(dataset => dataset.key === 'pct_ok')
    expect(passed[0].stack).not.toBe(passed[1].stack)
    expect(passed[0].data).toEqual([80, 60, 70])
    expect(passed[1].data).toEqual([45, null, 45])
    expect(cumulative.datasets[0].data).toEqual([62.5, 60, 61.25])
    expect(cumulative.labels.at(-1)).toBe('chart.cumulative-percentage-bar-chart.average')
  })
})
