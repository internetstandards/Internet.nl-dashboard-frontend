// API fixtures for the production-build smoke check; the application contains no example mode.
import { workspaceFixtureResponse } from './workspaceFixtures.js'
export const designListsFixture = {
  maximum_domains_per_list: 100000,
  lists: [
    {
      id: 101,
      name: 'Public websites',
      scan_type: 'web',
      num_urls: 3,
      enable_scans: true,
      scan_now_available: true,
      automated_scan_frequency: 'disabled',
      scheduled_next_scan: null,
      automatically_share_new_reports: false,
      default_public_share_code_for_new_reports: '',
      enable_report_sharing_page: false,
      last_scan: null,
      last_scan_id: null,
      last_scan_state: null,
      last_scan_finished: null,
      last_report_id: null,
      list_warnings: [],
    },
  ],
}
export const designDomainsFixture = {
  urllist_id: 101,
  urls: [
    {
      id: 1,
      url: 'internet.nl',
      tags: ['production', 'platform'],
      has_web_endpoint: true,
      has_mail_endpoint: true,
    },
    {
      id: 2,
      url: 'www.example.nl',
      tags: ['production'],
      has_web_endpoint: true,
      has_mail_endpoint: false,
    },
    {
      id: 3,
      url: 'portal.example.nl',
      tags: ['services'],
      has_web_endpoint: true,
      has_mail_endpoint: false,
    },
  ],
}
export function designFixtureResponse(path) {
  if (path === '/api/v1/allauth/browser/v1/config')
    return {
      status: 200,
      data: {
        account: { login_methods: ['username'], is_open_for_signup: false },
        mfa: {
          supported_types: ['totp', 'recovery_codes', 'webauthn'],
          passkey_login_enabled: true,
        },
      },
    }
  if (path === '/api/v1/allauth/browser/v1/account/email')
    return { status: 200, data: [{ email: 'preview@example.test', verified: true, primary: true }] }
  if (
    path === '/api/v1/allauth/browser/v1/account/authenticators' ||
    path === '/api/v1/allauth/browser/v1/account/providers'
  )
    return { status: 200, data: [] }
  if (path === '/api/v1/allauth/browser/v1/auth/email/verify') return { status: 400, errors: [] }
  if (path === '/api/v1/settings/user')
    return {
      first_name: 'Preview',
      last_name: 'User',
      mail_preferred_language: 'en',
      mail_preferred_mail_address: 'preview@example.test',
      mail_send_mail_after_scan_finished: true,
    }
  if (path === '/api/v1/settings/account/report') return {}
  const workspace = workspaceFixtureResponse(path)
  if (workspace !== undefined) return workspace
  if (path.endsWith('/auth/session'))
    return {
      status: 200,
      data: {
        user: { id: 1, account_id: 42, account_name: 'Preview account', is_superuser: true },
      },
      meta: { is_authenticated: true },
    }
  if (path === '/api/v1/urllists') return designListsFixture
  if (path === '/api/v1/urllists/101/urls') return designDomainsFixture
  if (path === '/api/v1/urllists/101/scans')
    return {
      last_scan_id: null,
      last_report_id: null,
      last_scan_finished: null,
      last_scan_state: null,
      scan_now_available: true,
    }
  if (path.includes('domain-batches')) return []
  if (path === '/api/v1/config')
    return { app: { subdomain_suggestion: { enabled: false } }, show: {} }
  return { status: 200, data: {} }
}
