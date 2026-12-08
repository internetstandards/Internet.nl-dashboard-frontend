import { describe, expect, it } from 'vitest'
import { EventEmitter } from 'node:events'
import { backendCookieName, backendProxy } from '../../tools/backend-proxy.mjs'

describe('remote development backend proxy', () => {
  it('uses the upstream host and local cookies without disabling HTTPS verification or rewriting Origin', () => {
    const config = backendProxy('https://acc.dashboard.internet.nl')
    expect(config.target).toBe('https://acc.dashboard.internet.nl')
    expect(config.changeOrigin).toBe(true)
    expect(config.cookieDomainRewrite).toBe('')
    expect(config.secure).not.toBe(false)
    expect(config.rewriteWsOrigin).not.toBe(true)
    expect(config.headers).toBeUndefined()
  })

  it('adapts secure upstream cookies for local HTTP while retaining session and CSRF attributes', () => {
    const proxy = new EventEmitter()
    const target = 'https://dashboard.internet.nl'
    backendProxy(target).configure(proxy)
    const response = {
      headers: {
        'set-cookie': [
          'csrftoken=example-token; expires=Thu, 04 Nov 2027 10:00:20 GMT; Max-Age=31449600; Path=/; SameSite=Lax; Secure',
          'sessionid=example-session; HttpOnly; Path=/; SameSite=Lax; Secure',
          'other=Secure; Path=/; secure; SameSite=Strict',
        ],
      },
    }
    proxy.emit('proxyRes', response)
    expect(response.headers['set-cookie']).toEqual([
      `${backendCookieName(target, 'csrftoken')}=example-token; expires=Thu, 04 Nov 2027 10:00:20 GMT; Max-Age=31449600; Path=/; SameSite=Lax`,
      `${backendCookieName(target, 'sessionid')}=example-session; HttpOnly; Path=/; SameSite=Lax`,
      `${backendCookieName(target, 'other')}=Secure; Path=/; SameSite=Strict`,
    ])
    expect(() => proxy.emit('proxyRes', { headers: {} })).not.toThrow()
  })

  it('isolates production and acceptance cookies and restores only its own cookies upstream', () => {
    const target = 'https://dashboard.internet.nl'
    const cookie = (name) => backendCookieName(target, name)
    expect(cookie('sessionid')).not.toBe(
      backendCookieName('https://acc.dashboard.internet.nl', 'sessionid'),
    )
    expect(cookie('sessionid')).toBe(backendCookieName(target + '/', 'sessionid'))
    const proxy = new EventEmitter()
    backendProxy(target).configure(proxy)
    const outgoing = {
      setHeader: (name, value) => {
        outgoing[name] = value
      },
      removeHeader: (name) => {
        delete outgoing[name]
      },
    }
    proxy.emit('proxyReq', outgoing, {
      headers: {
        cookie: `sessionid=local-session; csrftoken=local-csrf; ${cookie('sessionid')}=remote-session; ${backendCookieName('https://acc.dashboard.internet.nl', 'sessionid')}=acceptance-session; ${cookie('csrftoken')}=remote-csrf`,
      },
    })
    expect(outgoing.cookie).toBe('sessionid=remote-session; csrftoken=remote-csrf')
    proxy.emit('proxyReq', outgoing, {
      headers: { cookie: 'sessionid=local-session; csrftoken=local-csrf' },
    })
    expect(outgoing.cookie).toBeUndefined()
  })

  it('scopes a session deletion to this backend instead of deleting the localhost session', () => {
    const target = 'https://dashboard.internet.nl'
    const proxy = new EventEmitter()
    backendProxy(target).configure(proxy)
    const response = {
      headers: { 'set-cookie': ['sessionid=""; Max-Age=0; Path=/; SameSite=Lax'] },
    }
    proxy.emit('proxyRes', response)
    expect(response.headers['set-cookie']).toEqual([
      `${backendCookieName(target, 'sessionid')}=""; Max-Age=0; Path=/; SameSite=Lax`,
    ])
  })
})
