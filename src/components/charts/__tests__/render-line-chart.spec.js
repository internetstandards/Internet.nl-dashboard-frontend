// SPDX-License-Identifier: Apache-2.0
import {shallowMount} from '@vue/test-utils'
import {describe, expect, it} from 'vitest'
import RenderLineChart from '../render-line-chart.vue'
import ActionTrendChart from '../../admin/ActionTrendChart.vue'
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
  it('keeps a single score visible and hides markers when there is a line', async () => {
    const {wrapper, chart, options, point} = mountChart(true)
    expect(options.series[0].symbol).toBe('rect')
    expect(point.data.itemStyle.opacity).toBe(1)
    const mail = wrapper.props('timeline_data')[0]
    await wrapper.setProps({timeline_data: [{
      ...mail, data: [...mail.data, {date: '2026-01-02', average_internet_nl_score: 90, report: 'next'}],
    }]})
    const [line] = chart.props('options')(800).series
    expect(line.smooth).toBeTruthy()
    expect(line.data.every(item => item.itemStyle.opacity === 0)).toBe(true)
    expect(line.label.opacity).toBe(1)
  })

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

describe('admin trends', () => {
  it('draws a dash for a single month and a smooth line without markers for multiple months', async () => {
    const wrapper = shallowMount(ActionTrendChart, {props: {values: [20]}})
    const options = wrapper.findComponent(EChart).props('options')
    expect(options(800).series[0].symbol).toBe('rect')
    await wrapper.setProps({values: [20, 35, 30]})
    const [line] = options(800).series
    expect(line.smooth).toBeTruthy()
    expect(line.symbol).toBe('none')
  })
})
