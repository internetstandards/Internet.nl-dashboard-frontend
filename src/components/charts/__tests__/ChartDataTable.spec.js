// SPDX-License-Identifier: Apache-2.0
import {mount} from '@vue/test-utils'
import {describe, expect, it, vi} from 'vitest'
import {init} from 'echarts/core'
import EChart from '../EChart.vue'

vi.mock('echarts/core', () => ({init: vi.fn(), use: vi.fn(), format: {encodeHTML: text => text}}))

describe('ECharts toolbox', () => {
  it('shows the accessible table in the read-only Data View and offers native PNG export', async () => {
    const chart = {on: vi.fn(), setOption: vi.fn(), dispose: vi.fn()}
    init.mockReturnValue(chart)
    vi.stubGlobal('ResizeObserver', class {
      observe() {}
      disconnect() {}
    })
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(800)
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(400)
    const wrapper = mount(EChart, {props: {
      options: () => ({series: []}),
      filename: 'report-1',
      table: {headers: ['Category', 'Passed', 'Failed'], rows: [['<b>TLS</b>', '79.36%', null]]},
    }})
    try {
      await wrapper.vm.$nextTick()
      const {dataView, saveAsImage} = chart.setOption.mock.calls[0][0].toolbox.feature
      expect(saveAsImage).toMatchObject({name: 'report-1', type: 'png'})
      expect(dataView.readOnly).toBe(true)
      const table = dataView.optionToContent()
      expect(table).not.toBe(wrapper.find('table').element)
      expect(table.querySelectorAll('th[scope="col"]')).toHaveLength(3)
      expect(table.querySelector('th[scope="row"]').textContent).toBe('<b>TLS</b>')
      expect(table.querySelector('b')).toBeNull()
      expect([...table.querySelectorAll('td')].map(td => td.lastChild.textContent.trim())).toEqual(['79.36%', '—'])
    } finally {
      wrapper.unmount()
      vi.unstubAllGlobals()
      vi.restoreAllMocks()
    }
  })
})
