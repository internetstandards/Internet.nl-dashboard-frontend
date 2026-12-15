// SPDX-License-Identifier: Apache-2.0
export function mailReport(id) {
  const passed = {test_result: 'passed', simple_progression: 400, since: 1700000000, evidence: '{"example":"<b>text</b>"}'}
  const failed = {test_result: 'failed', simple_progression: 100}
  const urls = Array.from({length: 500}, (_, i) => {
    const score = i === 1 && id === 1 ? 100 : 40
    const result = score === 100 ? passed : failed
    const ratings = {
      internet_nl_score: {internet_nl_score: score, internet_nl_url: 'https://internet.nl/'},
      internet_nl_mail_dashboard_tls: result,
      internet_nl_mail_starttls_tls_available: result,
    }
    return {url: `mail-${i}.example`, endpoints: [id === 1 ? {ratings} : {ratings_by_type: ratings}]}
  })
  return {
    id, report_type: 'mail', urllist_id: 1, urllist_name: 'Mail', at_when: '2026-01-01T12:00:00Z',
    average_internet_nl_score: 40, total_urls: urls.length, calculation: {urls, statistics_per_issue_type: {}},
  }
}
