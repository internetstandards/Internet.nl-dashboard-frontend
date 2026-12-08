import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'

const updates = new WeakMap()
// Merge simultaneous controls without dropping another control's pending URL
// update. Read the latest route so unrelated parameters and hashes survive.
export function updateQuery(router, patch) {
  let update = updates.get(router)
  if (!update) {
    update = { patch: {}, pending: false }
    updates.set(router, update)
  }
  Object.assign(update.patch, patch)
  if (update.pending) return
  update.pending = true
  queueMicrotask(async () => {
    try {
      while (Object.keys(update.patch).length) {
        const query = { ...router.currentRoute.value.query, ...update.patch }
        update.patch = {}
        for (const key of Object.keys(query)) if (query[key] === undefined) delete query[key]
        await router.replace({ query, hash: router.currentRoute.value.hash })
      }
    } finally {
      update.pending = false
    }
  })
}

export function useUrlQuery(key, fallback = '', { values } = {}) {
  const route = useRoute()
  const router = useRouter()
  return computed({
    get() {
      const value = route.query[key]
      if (Array.isArray(fallback))
        return (Array.isArray(value) ? value : value ? [value] : []).filter(
          (item) => typeof item === 'string' && item.length,
        )
      const scalar = Array.isArray(value) ? value[0] : value
      if (typeof fallback === 'number')
        return /^\d+$/.test(scalar || '') && Number(scalar) > 0 ? Number(scalar) : fallback
      return typeof scalar === 'string' && (!values || values.includes(scalar)) ? scalar : fallback
    },
    set(value) {
      updateQuery(router, {
        [key]:
          value == null ||
          value === fallback ||
          value === '' ||
          (Array.isArray(value) && !value.length)
            ? undefined
            : Array.isArray(value)
              ? value
              : String(value),
      })
    },
  })
}
