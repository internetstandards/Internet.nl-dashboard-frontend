import { describe, expect, it } from 'vitest'
import { readonly } from 'vue'
import { reportPreferences, reportSettingsData } from '../reportPreferences'

const saved = {
  internet_nl_web_ipv6: { visible: true, show_dynamic_average: false },
  internet_nl_web_https_tls_version: { visible: false },
  internet_nl_mail_dashboard_ipv6: { visible: true },
  internet_nl_mail_starttls_tls_version: { visible: false },
}
const envelope = (data) => ({
  success: true,
  error: false,
  message: 'settings.restored_from_database',
  state: '',
  data,
  timestamp: '2026-11-05T11:00:00Z',
})

describe('report metric preferences', () => {
  it('reads the deployed operation envelope and newer direct response identically', () => {
    const expected = reportPreferences(saved)
    const actual = reportPreferences(envelope(saved))
    expect(actual).toEqual(expected)
    for (const key of Object.keys(saved)) expect(actual[key]).toMatchObject(saved[key])
    expect(actual).not.toHaveProperty('data')
    expect(actual).not.toHaveProperty('success')
    expect(actual).not.toHaveProperty('timestamp')
  })

  it.each([undefined, null, {}, envelope({}), envelope(null)])(
    'uses defaults for an empty account (%j)',
    (value) => {
      const preferences = reportPreferences(value)
      expect(preferences.internet_nl_web_ipv6.visible).toBe(true)
      expect(preferences.internet_nl_mail_dashboard_ipv6.visible).toBe(true)
      expect(preferences.internet_nl_web_legacy_category.visible).toBe(false)
    },
  )

  it('fills missing fields from defaults while retaining explicit hidden metrics and averages', () => {
    const preferences = reportPreferences(saved)
    expect(preferences.internet_nl_web_dnssec.visible).toBe(true)
    expect(preferences.internet_nl_mail_dashboard_dnssec.visible).toBe(true)
    expect(preferences.internet_nl_web_ipv6.show_dynamic_average).toBe(false)
    expect(preferences.internet_nl_web_https_tls_version.visible).toBe(false)
    expect(preferences.internet_nl_mail_starttls_tls_version.visible).toBe(false)
  })

  it('does not mutate saved settings or share mutable values with the query cache', () => {
    const custom = { ...saved, custom_metric: { visible: true } }
    const preferences = reportPreferences(readonly(envelope(custom)))
    preferences.internet_nl_web_ipv6.visible = false
    preferences.custom_metric.visible = false
    expect(custom.internet_nl_web_ipv6.visible).toBe(true)
    expect(custom.custom_metric.visible).toBe(true)
    expect(() => structuredClone(preferences)).not.toThrow()
  })

  it('reports an unsuccessful legacy operation instead of interpreting it as hidden metrics', () => {
    expect(() =>
      reportSettingsData({ success: false, error: true, message: 'Settings unavailable' }),
    ).toThrow('Settings unavailable')
  })
})
