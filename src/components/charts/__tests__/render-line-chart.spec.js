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

  it('keeps three adjacent comparisons labelled on a dense timeline in selection order', async () => {
    const {wrapper, chart} = mountChart(false)
    const data = Array.from({length: 24}, (_, index) => ({
      date: `2026-01-${String(index + 1).padStart(2, '0')}`,
      report: String(index + 1), average_internet_nl_score: 83.2,
    }))
    await wrapper.setProps({timeline_data: [{name: 'Mail', data}], highlight_report_ids: [24, 22, 23]})
    for (const width of [340, 1000]) {
      const [line] = chart.props('options')(width).series
      const points = line.data.filter(point => point.selected)
      expect(points.map(point => point.report)).toEqual(['22', '23', '24'])
      expect(new Set(points.map(point => point.itemStyle.color)).size).toBe(3)
      for (const point of points) {
        expect(point.itemStyle.opacity).toBe(1)
        expect(point.label.show).toBe(true)
        expect(point.labelLine.show).toBe(true)
        expect(line.label.formatter({data: point})).toContain('#' + point.report)
        expect(line.label.formatter({data: point})).toContain('83.2%')
      }
      const layout = line.labelLayout({dataIndex: 23, rect: {x: width - 10, width: 15}, labelRect: {width: 100}})
      expect(layout.moveOverlap).toBe('shiftX')
      expect(layout.x + 50).toBeLessThanOrEqual(width)
    }
    await wrapper.setProps({highlight_report_ids: [24, 23]})
    const [updated] = chart.props('options')(1000).series
    expect(updated.data[21].itemStyle.opacity).toBe(0)
    expect(updated.data[22].itemStyle.color).toBeDefined()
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
