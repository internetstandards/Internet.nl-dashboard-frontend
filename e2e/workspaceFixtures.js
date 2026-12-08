// Read-only API fixtures used by the production preview check, never by application routes.
const fields = [
  'internet_nl_web_ipv6',
  'internet_nl_web_dnssec',
  'internet_nl_web_tls',
  'internet_nl_web_appsecpriv',
  'internet_nl_web_rpki',
  'internet_nl_web_ipv6_ns_address',
  'internet_nl_web_ipv6_ns_reach',
]
export const reportFixture = {
  id: 201,
  urllist_id: 101,
  urllist_name: 'Public websites',
  average_internet_nl_score: 75,
  total_urls: 2,
  is_publicly_shared: true,
  at_when: '2030-01-01T12:00:00Z',
  report_type: 'web',
  public_report_code: 'preview-public-report',
  public_share_code: '',
  calculation: {
    urls: ['internet.nl', 'example.nl'].map((url, index) => ({
      url,
      endpoints: [
        {
          ratings: {
            ...Object.fromEntries(
              fields.map((key) => [
                key,
                {
                  test_result: index ? 'failed' : 'passed',
                  ok: index ? 0 : 1,
                  simple_progression: index ? 100 : 400,
                  since: 1893499200,
                  evidence: '{"answer":"example"}',
                },
              ]),
            ),
            internet_nl_score: {
              internet_nl_score: index ? 50 : 100,
              internet_nl_url: `https://internet.nl/site/${url}/123/`,
            },
          },
        },
      ],
    })),
    statistics_per_issue_type: Object.fromEntries(
      fields.map((key) => [
        key,
        {
          ok: 1,
          high: 1,
          medium: 0,
          low: 0,
          not_applicable: 0,
          not_testable: 0,
          error_in_test: 0,
          pct_ok: 50,
          pct_high: 50,
          pct_medium: 0,
          pct_low: 0,
          pct_not_applicable: 0,
          pct_not_testable: 0,
          pct_error_in_test: 0,
        },
      ]),
    ),
  },
}
const history = { total: 5, per_year: { 2026: 5 }, per_month: { 2026: { 10: 2, 11: 3 } } }
export function workspaceFixtureResponse(path) {
  if (path === '/api/v1/scans')
    return [
      {
        id: 301,
        state: 'finished',
        type: 'web',
        started_on: '2030-01-01T12:00:00Z',
        finished_on: '2030-01-01T12:01:00Z',
        finished: true,
        last_check: null,
        list_name: 'Public websites',
        list_id: 101,
        runtime: 60000,
        status_url: '',
        last_report_id: 201,
        log: [{ state: 'finished', at_when: '2030-01-01T12:01:00Z' }],
      },
    ]
  if (path === '/api/v1/admin/accounts')
    return {
      current_account: { id: 42, name: 'Preview account' },
      accounts: [
        { id: 42, name: 'Preview account', scans: 1, lists: 1, users: ['preview-user'] },
        { id: 43, name: 'Another account', scans: 0, lists: 0, users: [] },
      ],
    }
  if (path === '/api/v1/admin/usage-statistics')
    return {
      users: { total: 2, logged_in_the_past_1_days: 1 },
      lists: { total: 1 },
      scans: history,
      domains: history,
      actions: { 'logged in': history },
    }
  if (path === '/api/v1/admin/action-statistics')
    return { years: ['2026'], verbs: ['logged in'], actions: { 'logged in': history } }
  if (path === '/api/v1/admin/user-statistics')
    return {
      start_date: '2026-10-01',
      end_date: '2026-10-31',
      max_records: 10,
      actors: [
        {
          actor: 'Preview user',
          total_actions: 5,
          total_distinct_verbs: 1,
          verbs: { 'logged in': 5 },
        },
      ],
    }
  if (path === '/api/v1/public-reports') return [reportFixture]
  if (path === '/api/v1/reports')
    return [
      {
        id: 201,
        report: 201,
        list_name: 'Public websites',
        type: 'web',
        number_of_urls: 2,
        at_when: reportFixture.at_when,
        urllist_id: 101,
        urllist_scan_type: 'web',
      },
    ]
  if (path === '/api/v1/reports/201' || path === '/api/v1/public-reports/preview-public-report')
    return reportFixture
  if (path.startsWith('/api/v1/public-reports/accounts/'))
    return [
      { list: { id: 101, name: 'Public websites', scan_type: 'web' }, reports: [reportFixture] },
    ]
  if (path.startsWith('/api/v1/public-reports/urllists/101/latest'))
    return { latest_report_public_report_code: 'preview-public-report' }
}
