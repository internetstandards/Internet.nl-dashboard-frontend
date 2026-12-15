import {describe, expect, it} from "vitest";

import {chartFilename} from "@/components/charts/chartFilename";
import NestedReportCharts from "@/components/reports/NestedReportCharts.vue";

describe("NestedReportCharts", () => {
  const scanForm = {
    name: "web",
    label: "Web",
    categories: [
      {
        key: "ipv6",
        label: "IPv6",
        categories: [
          {key: "name-servers", label: "Name servers"},
          {key: "web-server", label: "Web server"},
        ],
      },
    ],
  };

  it("builds selectable options in the scan, category, subcategory hierarchy", () => {
    const context = {
      scan_methods: [scanForm],
      visible_metrics: {ipv6: {visible: true}},
      reports: [{report_type: "web"}],
      visible_fields_from_scan_form: () => ["ipv6"],
      visible_fields_from_categories: () => ["name-servers", "web-server"],
      fields_from_self: (subcategory) => [subcategory.key],
    };

    const charts = NestedReportCharts.computed.charts_to_render.call(context);
    const options = NestedReportCharts.computed.chart_options.call({charts_to_render: charts});

    expect(charts.map((chart) => chart.key)).toEqual([
      "overall",
      "category:ipv6",
      "subcategory:name-servers",
      "subcategory:web-server",
    ]);
    expect(options.map((option) => option.text)).toEqual([
      "Web",
      "\u00a0\u00a0IPv6",
      "\u00a0\u00a0\u00a0\u00a0Name servers",
      "\u00a0\u00a0\u00a0\u00a0Web server",
    ]);
  });

  it('only offers zoom for overview categories with available detail data', () => {
    const context = {
      selected_chart: {key: 'overall'},
      bar_data: {metrics: ['ipv6', 'https', 'dnssec']},
      charts_to_render: [
        {key: 'category:ipv6', axis: ['ipv6-ns']},
        {key: 'category:https', axis: ['tls']},
      ],
      reports: [{calculation: {statistics_per_issue_type: {'ipv6-ns': {pct_ok: 84}}}}],
    }
    const targets = NestedReportCharts.computed.zoom_targets
    expect(targets.call(context)).toEqual(['category:ipv6', null, null])
    context.selected_chart.key = 'category:ipv6'
    expect(targets.call(context)).toEqual([])
  })

  it('keeps report and category names in native PNG downloads', () => {
    const reports = [{id: 49, urllist_name: 'Example organisation'}]
    const date = new Date(2026, 8, 1)
    expect(chartFilename(reports, 'Adoption of standards per category', 'TLS / certificates', date))
      .toBe('example-organisation-49_adoption-of-standards-per-category_tls-certificates_2026-09-01')
    expect(chartFilename(reports, 'donut', 'HTTPS', date))
      .toBe('example-organisation-49_donut_https_2026-09-01')
  })

  it("only creates donuts for selected metrics available in a report", () => {
    const context = {
      selected_chart: {axis: ["starttls", "missing", "rpki"]},
    };
    const report = {
      calculation: {
        statistics_per_issue_type: {
          starttls: {pct_ok: 80},
          rpki: {pct_ok: 60},
        },
      },
    };

    expect(NestedReportCharts.methods.donut_metrics_for_report.call(context, report))
      .toEqual(["starttls", "rpki"]);
  });

});
