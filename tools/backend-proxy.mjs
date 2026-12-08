import { createHash } from 'node:crypto'

export function backendCookieName(target, name) {
  const scope = createHash('sha256').update(new URL(target).origin).digest('hex').slice(0, 12)
  return `internetnl_${scope}_${name}`
}

// Development only: the browser talks to localhost while Vite connects to Django.
export function backendProxy(target) {
  const prefix = backendCookieName(target, '')
  return {
    target,
    changeOrigin: true,
    cookieDomainRewrite: '',
    configure(proxy) {
      proxy.on('proxyReq', (outgoing, incoming) => {
        // localhost cookies are shared across ports. Never send another local
        // Django app's session, or another backend's cookies, upstream.
        const cookies = (incoming.headers.cookie || '')
          .split(';')
          .map((cookie) => cookie.trim())
          .filter((cookie) => cookie.startsWith(prefix))
          .map((cookie) => cookie.slice(prefix.length))
        if (cookies.length) outgoing.setHeader('cookie', cookies.join('; '))
        else outgoing.removeHeader('cookie')
      })
      proxy.on('proxyRes', (response) => {
        const cookies = response.headers['set-cookie']
        if (!cookies) return
        // The local development server uses HTTP. Keep HttpOnly, SameSite and
        // expiry intact; the upstream HTTPS connection still verifies its TLS certificate.
        response.headers['set-cookie'] = cookies.map((cookie) =>
          cookie.replace(/^([^=;]+)=/, `${prefix}$1=`).replace(/;\s*Secure(?=;|$)/gi, ''),
        )
      })
    },
  }
}
