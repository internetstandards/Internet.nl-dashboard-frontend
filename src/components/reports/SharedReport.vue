<!-- SPDX-License-Identifier: Apache-2.0 -->
<template>
  <div id="report-template">
    <page-header
      class="do-not-print"
      :title="$t('report.shared-report.title')"
      :subtitle="$t('report.shared-report.intro')"
    >
      <template #icon>
        <i-bi-file-bar-graph />
      </template>
    </page-header>

    <content-block v-if="reports_to_load > 0">
        <loading :loading="reports_to_load > 0"></loading>
    </content-block>

    <server-response v-for="(response, index) in report_errors" :key="index" :response="response" />

    <content-block v-if="reports.length === 0 && reports_to_load === 0">
      <h2>{{$t("report.shared-report.not_found.title")}}</h2>
      <b-alert variant="danger" :model-value="true" >
        {{$t("report.shared-report.not_found.content")}}
      </b-alert>
    </content-block>

    <div v-if="reports.length > 0 && reports_to_load === 0">

      <template v-if="reports_require_authentication">
        <ReportPasswords :reports="shallow_reports" @retry="retry"></ReportPasswords>
      </template>
      <template v-else>
        <content-block>
          <report-header :show_application_links="false" :reports="shallow_reports"/>
        </content-block>

        <ReportCharts :show_timeline="false" :reports="reports"/>

        <!-- The table can show up to two reports (the first as the source, the second as a comparison). -->
        <content-block
          v-if="reports.length < 3"
          class="start-on-new-page"
          :full-width="metrics_full_width"
        >
          <ReportMetricsTable :reports="reports" :load_comparison_with_current="false">
            <template #actions>
              <ReportTableWidthToggle v-model="metrics_full_width" />
            </template>
          </ReportMetricsTable>
        </content-block>
      </template>
    </div>

  </div>
</template>

<script>
import ReportCharts from './ReportCharts.vue'
import ReportPasswords from './ReportPasswords.vue'
import report_mixin from './report_mixin.vue'
import report_mixin_2 from './report_mixin_2.vue'
import ReportHeader from './ReportHeader.vue'
import ReportMetricsTable from "@/components/reports/ReportMetricsTable.vue";
import ReportTableWidthToggle from '@/components/reports/ReportTableWidthToggle.vue'


export default {
  components: {
    ReportTableWidthToggle,
    ReportMetricsTable,
    ReportCharts,
    ReportPasswords,
    ReportHeader,
  },
  mixins: [report_mixin, report_mixin_2],
  name: 'SharedReport',

  data() {
    return {
      metrics_full_width: false,
    }
  },

  props: {
    // list of report ids that should be shown as a report
    requested_report_ids: {type: Array, required: true},
  },

  mounted() {
    this.load_visible_metrics();
  },

  methods: {
    retry() {
      this.load_shared_reports_by_ids(this.requested_report_ids);
    }
  },

  watch: {
    requested_report_ids(report_ids) {
      this.load_shared_reports_by_ids(report_ids);
    },
  },

  computed: {
    reports_require_authentication() {
      for (let i = 0; i < this.reports.length; i++) {
        if (this.reports[i].authentication_required === true)
          return true
      }
      return false
    },

  }
}
</script>
