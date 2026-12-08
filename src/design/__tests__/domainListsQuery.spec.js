import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { flushPromises, mount } from '@vue/test-utils'
import { VueQueryPlugin } from '@tanstack/vue-query'
import { dashboardStore } from '@/dashboardStore'
import {
  bindQuerySession,
  designQueryClient,
  domainListsKey,
  useDomainLists,
} from '../domainListsQuery'
import { isListScanning } from '../domainSource'

let wrapper, stopSession
function account(id) {
  dashboardStore().set_user({
    is_authenticated: id !== null,
    account_id: id,
    account_name: `Account ${id}`,
    is_superuser: false,
  })
}
function mountLists(source, count = 1) {
  const queries = []
  const Child = defineComponent({
    setup() {
      const query = useDomainLists(source)
      queries.push(query)
      return () => h('span', query.data.value?.lists[0]?.name || 'Loading')
    },
  })
  wrapper = mount(
    defineComponent({
      setup: () => () =>
        h(
          'div',
          Array.from({ length: count }, () => h(Child)),
        ),
    }),
    { global: { plugins: [[VueQueryPlugin, { queryClient: designQueryClient }]] } },
  )
  return queries
}
beforeEach(() => {
  setActivePinia(createPinia())
  designQueryClient.setDefaultOptions({
    queries: { retry: false, staleTime: 30000, gcTime: Infinity },
  })
  account(42)
})
afterEach(() => {
  wrapper?.unmount()
  stopSession?.()
  stopSession = undefined
  designQueryClient.clear()
})

describe('account list queries', () => {
  it('deduplicates consumers and refreshes cached data after a change', async () => {
    const source = {
      lists: vi
        .fn()
        .mockResolvedValueOnce({ lists: [{ id: 1, name: 'Before' }] })
        .mockResolvedValueOnce({ lists: [{ id: 2, name: 'After' }] }),
    }
    const queries = mountLists(source, 2)
    await flushPromises()
    expect(source.lists).toHaveBeenCalledTimes(1)
    expect(wrapper.text()).toBe('BeforeBefore')
    await queries[0].refresh()
    await flushPromises()
    expect(source.lists).toHaveBeenCalledTimes(2)
    expect(wrapper.text()).toBe('AfterAfter')
  })

  it('aborts an old account request and removes its cache when the session changes', async () => {
    let signal
    const source = {
      lists: vi
        .fn()
        .mockImplementationOnce(({ signal: requestSignal }) => {
          signal = requestSignal
          return new Promise((_resolve, reject) =>
            signal.addEventListener('abort', () =>
              reject(new DOMException('Aborted', 'AbortError')),
            ),
          )
        })
        .mockResolvedValueOnce({ lists: [{ id: 2, name: 'Other account' }] }),
    }
    stopSession = bindQuerySession(dashboardStore())
    const privateKey = ['design', 'accounts', 42, 'report', 123]
    designQueryClient.setQueryData(privateKey, { name: 'Previous account report' })
    mountLists(source)
    await flushPromises()
    account(null)
    await flushPromises()
    expect(signal.aborted).toBe(true)
    expect(designQueryClient.getQueryData(domainListsKey(42))).toBeUndefined()
    expect(designQueryClient.getQueryData(privateKey)).toBeUndefined()
    account(43)
    await flushPromises()
    expect(source.lists).toHaveBeenCalledTimes(2)
    expect(wrapper.text()).toBe('Other account')
  })

  it('does not fetch lists for a signed-out session', async () => {
    account(null)
    const source = { lists: vi.fn() }
    mountLists(source)
    await flushPromises()
    expect(source.lists).not.toHaveBeenCalled()
  })
})

it('shows scan activity from the actual scan state rather than availability', () => {
  expect(
    isListScanning({ enable_scans: false, scan_now_available: false, last_scan_state: null }),
  ).toBe(false)
  expect(isListScanning({ last_scan_state: 'running', last_scan_finished: false })).toBe(true)
  for (const state of ['finished', 'cancelled', 'error_user_token', 'connection_error']) {
    expect(isListScanning({ last_scan_state: state, last_scan_finished: false })).toBe(false)
  }
})
