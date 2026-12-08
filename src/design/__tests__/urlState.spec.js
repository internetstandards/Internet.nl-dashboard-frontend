import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { flushPromises, mount } from '@vue/test-utils'
import { useUrlQuery } from '../urlState'

let wrapper
afterEach(() => wrapper?.unmount())
describe('URL filters', () => {
  it('merges simultaneous changes, retains unrelated parameters and restores browser history', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/domains', component: { render: () => null } }],
    })
    await router.push('/domains?skin=neutral#42')
    let search, type, tags
    wrapper = mount(
      defineComponent({
        setup() {
          search = useUrlQuery('q')
          type = useUrlQuery('type', 'all', { values: ['all', 'web', 'mail'] })
          tags = useUrlQuery('tags', [])
          return () => h('div')
        },
      }),
      { global: { plugins: [router] } },
    )
    search.value = 'example'
    type.value = 'mail'
    tags.value = ['production', 'services']
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({
      skin: 'neutral',
      q: 'example',
      type: 'mail',
      tags: ['production', 'services'],
    })
    expect(router.currentRoute.value.hash).toBe('#42')
    await router.push('/domains?q=other&type=web')
    expect(search.value).toBe('other')
    router.back()
    await flushPromises()
    expect(search.value).toBe('example')
    expect(tags.value).toEqual(['production', 'services'])
    search.value = ''
    type.value = 'all'
    tags.value = []
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ skin: 'neutral' })
  })
})
