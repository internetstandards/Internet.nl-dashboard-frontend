// SPDX-License-Identifier: Apache-2.0
import {mount} from '@vue/test-utils'
import {defineComponent, nextTick} from 'vue'
import {afterEach, expect, it, vi} from 'vitest'
import {init} from 'echarts/core'
import EChart from '../EChart.vue'

vi.mock('echarts/core', () => ({init: vi.fn(), use: vi.fn()}))

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('waits for visible dimensions and restores the chart after keep-alive navigation', async () => {
  const chart = {
    on: vi.fn(), setOption: vi.fn(), resize: vi.fn(), dispose: vi.fn(),
    getWidth: () => 400, getHeight: () => 300,
  }
  init.mockReturnValue(chart)
  let measure
  const disconnect = vi.fn()
  vi.stubGlobal('ResizeObserver', class {
    constructor(callback) { measure = callback }
    observe() {}
    disconnect = disconnect
  })
  const wrapper = mount(defineComponent({
    components: {EChart},
    data: () => ({visible: true}),
    template: '<keep-alive><EChart v-if="visible" :options="() => ({})"/></keep-alive>',
  }))
  const host = wrapper.find('.echart__plot').element
  expect(init).not.toHaveBeenCalled()
  const width = vi.spyOn(host, 'clientWidth', 'get').mockReturnValue(400)
  vi.spyOn(host, 'clientHeight', 'get').mockReturnValue(300)
  measure()
  await nextTick()
  expect(init).toHaveBeenCalledWith(host, null, {width: 400, height: 300})
  width.mockReturnValue(0)
  measure()
  await nextTick()
  expect(chart.resize).not.toHaveBeenCalled()
  width.mockReturnValue(500)
  measure()
  await nextTick()
  expect(chart.resize).toHaveBeenCalledWith({width: 500, height: 300})
  await wrapper.setData({visible: false})
  expect(chart.dispose).toHaveBeenCalledOnce()
  expect(disconnect).toHaveBeenCalledOnce()
  await wrapper.setData({visible: true})
  expect(init).toHaveBeenLastCalledWith(host, null, {width: 500, height: 300})
  wrapper.unmount()
  expect(chart.dispose).toHaveBeenCalledTimes(2)
})
