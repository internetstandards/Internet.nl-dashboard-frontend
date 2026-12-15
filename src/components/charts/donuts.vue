<!-- SPDX-License-Identifier: Apache-2.0 -->
<style scoped src="./donut-layout.css"></style>

<template>
  <div>
    <div v-for="report in reports" :key="report.id">
      <template v-if="reports.length > 1">
        <h4 class="mb-4">#{{ report.id }} - {{ report.urllist_name }}</h4>
      </template>
      <div class="donut-layout" v-if="report['calculation']['statistics_per_issue_type']">
        <div
            class="donut-layout__item"
            v-for="item in donut_items(report)"
            :key="item">
          <donut :height='300'
                 :report="report"
                 :comparison="reports.length > 1"
                 :tooltip="false"
                 :data="report['calculation']['statistics_per_issue_type'][item]"
                 :elements="['donut', 'subtitle']"
                 :title="item"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<script lang="ts">
import Donut from "@/components/charts/donut.vue";
import VisibleFields from "@/components/reports/VisibleFields.vue";

export default {
  name: 'ReportDonuts',
  mixins: [VisibleFields],
  components: {Donut},
  props: {
    reports: {type: Array, required: true}
  },
  methods: {
    donut_items(report) {
      const statistics = report.calculation?.statistics_per_issue_type ?? {}
      const scanMethod = this.scan_methods[report.report_type === 'mail' ? 1 : 0]
      return this.visible_fields_from_scan_form(scanMethod).filter((item) => statistics[item])
    }
  }
}
</script>
