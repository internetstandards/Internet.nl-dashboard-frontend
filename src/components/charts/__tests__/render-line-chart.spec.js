// SPDX-License-Identifier: Apache-2.0
import {shallowMount} from '@vue/test-utils'
import {describe, expect, it} from 'vitest'
import RenderLineChart from '../render-line-chart.vue'
import EChart from '../EChart.vue'

function mountChart(clickable_reports) {
  const wrapper = shallowMount(RenderLineChart, {
    props: {
      timeline_data: [{
        name: 'Mail',
        data: [{date: '2026-01-01', average_internet_nl_score: 80, report: 'public-report-code'}],
      }],
      clickable_reports,
      highlight_report_ids: ['public-report-code'],
    },
  })
  const chart = wrapper.findComponent(EChart)
  const options = chart.props('options')(800)
  const data = options.series[0].data[0]
  return {wrapper, chart, options, point: {data, value: data.value, seriesName: 'Mail'}}
}

describe('timeline reports', () => {
  it('opens the report from a point or its tooltip', () => {
    const {wrapper, chart, options, point} = mountChart(true)
    chart.vm.$emit('chart-click', point)
    const tooltip = options.tooltip.formatter(point)
    expect(tooltip.textContent).toContain('80%')
    tooltip.click()
    expect(wrapper.emitted('report-clicked')).toEqual([['public-report-code'], ['public-report-code']])
  })

  it('highlights selected reports without enabling clicks on private timelines', () => {
    const {wrapper, chart, options, point} = mountChart(false)
    expect(options.series[0].label.formatter(point)).toBe('#public-report-code · 80%')
    chart.vm.$emit('chart-click', point)
    expect(wrapper.emitted('report-clicked')).toBeUndefined()
  })
})
