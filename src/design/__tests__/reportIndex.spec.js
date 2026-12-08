import { describe, expect, it } from 'vitest'
import { groupReports } from '../reportIndex'

describe('report grouping', () => {
  it('groups by list identity and scan type, preserving date order and zero scores', () => {
    const reports = [
      {
        urllist_id: 1,
        urllist_name: 'Same name',
        report_type: 'web',
        public_report_code: 'older',
        at_when: '2026-01-01',
        average_internet_nl_score: 0,
      },
      {
        urllist_id: 1,
        urllist_name: 'Same name',
        report_type: 'web',
        public_report_code: 'newer',
        at_when: '2026-02-01',
        average_internet_nl_score: 75,
      },
      {
        urllist_id: 1,
        urllist_name: 'Same name',
        report_type: 'mail',
        public_report_code: 'mail',
        at_when: '2026-02-01',
        average_internet_nl_score: 25,
      },
      {
        urllist_id: 2,
        urllist_name: 'Same name',
        report_type: 'web',
        public_report_code: 'different-list',
        at_when: '2026-01-01',
      },
    ]
    const groups = groupReports(reports, { published: true })
    expect(groups).toHaveLength(2)
    expect(groups[0].sets.map((set) => set.type)).toEqual(['web', 'mail'])
    expect(groups[0].sets[0].reports.map((report) => report.id)).toEqual(['newer', 'older'])
    expect(groups[0].sets[0].reports[1]).toMatchObject({ score: 0, to: '/shared/report/older' })
    expect(reports[0].public_report_code).toBe('older')
  })
  it('supports older public indexes without IDs and compact private timeline scores', () => {
    const publicGroups = groupReports(
      [
        {
          urllist_name: 'Public',
          report_type: 'mail',
          public_report_code: 'code',
          at_when: '2026-01-01',
          total_urls: 3,
        },
      ],
      { published: true },
    )
    expect(publicGroups[0].key).toBe('name:Public')
    const privateGroups = groupReports(
      [
        {
          urllist_id: 7,
          list_name: 'Private',
          type: 'web',
          report: 42,
          number_of_urls: 3,
          at_when: '2026-01-01',
        },
      ],
      { scores: new Map([['42', 0]]) },
    )
    expect(privateGroups[0].sets[0].reports[0]).toMatchObject({
      score: 0,
      count: 3,
      to: '/report/42',
    })
  })
})
