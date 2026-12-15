import {describe, expect, it, vi} from "vitest";
import {shallowMount} from "@vue/test-utils";
import {createPinia} from "pinia";
import {dashboardStore} from "@/dashboardStore";
import http from "@/httpclient";
import DonutChart from "../donutChart.vue";
import EChart from "../EChart.vue";

import Donut from "@/components/charts/donut.vue";
import Donuts from "@/components/charts/donuts.vue";

describe("donuts", () => {
  it("only creates layout items for charts present in the report", () => {
    const context = {
      scan_methods: [{name: "web"}, {name: "mail"}],
      visible_fields_from_scan_form: () => ["first", "missing", "second"],
    };
    const report = {
      report_type: "mail",
      calculation: {
        statistics_per_issue_type: {
          first: {pct_ok: 50},
          second: {pct_ok: 75},
        },
      },
    };

    expect(Donuts.methods.donut_items.call(context, report)).toEqual(["first", "second"]);
  });

  it("includes non-testable result states in each donut", () => {
    expect(Donut.props.axis.default()).toEqual([
      "pct_ok",
      "pct_low",
      "pct_medium",
      "pct_high",
      "pct_not_testable",
      "pct_not_applicable",
      "pct_error_in_test",
    ]);
  });
});

describe('report donuts', () => {
  it.each([[73.16, '73.2%'], [80, '80%'], [0, '0%'], [100, '100%']])(
    'renders %s with at most one decimal and the Internet.nl colors', (value, label) => {
      const wrapper = shallowMount(DonutChart, {props: {
        slices: [{key: 'score', name: 'Score', value}, {key: 'rest', name: 'Rest', value: 100 - value}],
        height: 100, show_number_in_center: true,
      }})
      const chart = wrapper.findComponent(EChart)
      const options = chart.props('options')(100, 100)
      expect(chart.attributes('aria-label')).toBe('Score: ' + label)
      expect(options.graphic[0].style.text).toBe(label)
      expect(options.series[0].data.map(item => item.itemStyle.color)).toEqual(['#05BFD6', '#FFAC40'])
    },
  )

  it('hides extra web fields by default and reacts to account settings arriving later', async () => {
    const pinia = createPinia()
    const store = dashboardStore(pinia)
    const statistics = {
      internet_nl_web_ipv6: {pct_ok: 90},
      internet_nl_web_legacy_category: {pct_ok: 60},
    }
    const wrapper = shallowMount(Donuts, {
      props: {reports: [{id: 1, report_type: 'web', calculation: {statistics_per_issue_type: statistics}}]},
      global: {plugins: [pinia], mocks: {$i18n: {t: key => key}}},
    })
    const get = vi.spyOn(http, 'get').mockRejectedValueOnce(new Error('Anonymous visitor'))
    wrapper.vm.load_visible_metrics()
    get.mockRestore()
    await wrapper.vm.$nextTick()
    expect(store.visible_metrics.internet_nl_web_legacy_tls_1_3.visible).toBe(false)
    expect(wrapper.findAllComponents(Donut).map(d => d.props('title'))).toEqual(['internet_nl_web_ipv6'])
    store.set_visible_metrics({
      internet_nl_web_legacy_category: {visible: true},
      internet_nl_web_legacy_tls_1_3: {visible: true},
    })
    await wrapper.vm.$nextTick()
    expect(wrapper.findAllComponents(Donut).map(d => d.props('title'))).toEqual(['internet_nl_web_legacy_category'])
  })
})
