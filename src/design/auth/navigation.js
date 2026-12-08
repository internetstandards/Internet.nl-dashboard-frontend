import { useRoute, useRouter as useVueRouter } from 'vue-router'

export function designPath(value, fallback = '/domains') {
  if (
    typeof value !== 'string' ||
    !value.startsWith('/') ||
    /^\/[/\\]/.test(value) ||
    /[\\\u0000-\u001f]/.test(value)
  )
    return fallback
  value = value.replace(/^\/design(?=\/)/, '')
  if (/^\/design(?:[?#]|$)/.test(value)) return value
  if (value === '/') return value
  value = value.replace(/^\/settings(?=\/|[?#]|$)/, '/profile')
  if (/^\/account\/(?:email|password\/change|2fa(?!\/trust))(?:[/?#]|$)/.test(value))
    return value.replace('/account/', '/profile/authentication/')
  if (
    /^\/(?:account|profile|settings|domains|home|scans|reports?|shared|published|latest|demo|tour|signup|unsubscribe|switch-account|add-user|(?:usage|action|user)-statistics)(?:[/?#]|$)/.test(
      value,
    )
  )
    return value
  return fallback
}

// Resolve old preview and account URLs to the dashboard's current routes.
export function useRouter() {
  const router = useVueRouter()
  const route = useRoute()
  function target(value) {
    const location =
      typeof value === 'string'
        ? router.resolve(designPath(value))
        : { ...value, path: designPath(value.path) }
    const query = { ...location.query }
    if (query.next) query.next = designPath(query.next)
    else if (route.query.next && location.path.startsWith('/account/'))
      query.next = designPath(route.query.next)
    return { path: location.path, query, hash: location.hash }
  }
  return {
    push: (value) => router.push(target(value)),
    replace: (value) => router.replace(target(value)),
  }
}
