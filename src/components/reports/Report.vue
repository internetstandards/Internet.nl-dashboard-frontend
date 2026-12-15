<!-- SPDX-License-Identifier: Apache-2.0 -->
<template>
  <div id="report-template">
    <page-header
      class="do-not-print"
      :title="$t('report.page.title')"
      :subtitle="$t('report.page.intro')"
    >
      <template #icon>
        <i-bi-file-bar-graph />
      </template>

      <report-selection @tags_applied="apply_tags"/>
    </page-header>

    <loading :loading="reports_to_load > 0"></loading>

    <server-response v-for="(response, index) in report_errors" :key="index" :response="response" />

    <div v-if="reports.length > 0 && reports_to_load === 0">

      <template v-if="!tags_applied">
        <content-block class="do-not-print">
          <b-container>
            <report-download :report="report" v-for="report in shallow_reports" :key="`d${report.id}`"
                             class="mb-2"></report-download>
            <small>{{ $t("report.page.patience") }}</small>
          </b-container>
        </content-block>

        <!-- create a shallow report that can be mutated and does not contain the full data, which saves a lot of memory. -->
        <sharing-configuration
          :report="report" v-for="report in shallow_reports"
          :key="`shared_report_${report.id}`"></sharing-configuration>
      </template>

      <content-block>
        <report-header :reports="shallow_reports"/>
      </content-block>

      <b-tabs variant="info" nav-class="">
        <b-tab :title='$t("report.page.tab_metrics")' lazy>
          <content-block
            v-if="reports.length < 3"
            class="start-on-new-page"
            :full-width="metrics_full_width"
          >
            <ReportMetricsTable :reports="reports" :load_comparison_with_current="!tags_applied">
              <template #actions>
                <ReportTableWidthToggle v-model="metrics_full_width" />
              </template>
            </ReportMetricsTable>
          </content-block>
        </b-tab>


        <b-tab :title='$t("report.page.tab_graphs")' lazy>
          <ReportCharts :reports="reports" :show_timeline="!tags_applied"/>
        </b-tab>

        <b-tab :title='$t("report.page.tab_changes")' lazy>
          <ReportImprovementAndRegressions :report_id="reports[0].id"/>
        </b-tab>

      </b-tabs>
    </div>
  </div>
</template>

<script>
import ReportCharts from '@/components/reports/ReportCharts.vue'

import ReportMetricsTable from '@/components/reports/ReportMetricsTable.vue'
import report_mixin from '@/components/reports/report_mixin.vue'
import report_mixin_2 from '@/components/reports/report_mixin_2.vue'
import ReportHeader from '@/components/reports/ReportHeader.vue'
import ReportDownload from '@/components/reports/ReportDownload.vue'
import ReportSelection from "@/components/reports/ReportSelection.vue";
import {mapState} from 'pinia'
import SharingConfiguration from '@/components/reports/SharingConfiguration.vue'
import ReportImprovementAndRegressions from "@/components/reports/ReportImprovementAndRegressions.vue";
import ReportTableWidthToggle from '@/components/reports/ReportTableWidthToggle.vue'

import {dashboardStore} from '@/dashboardStore'
import {reportIdsFromRoute, sameReportIds} from '@/components/reports/reportRoutes'

export default {
  components: {
    ReportTableWidthToggle,
    ReportImprovementAndRegressions,
    ReportSelection,
    ReportCharts,

    ReportHeader,
    ReportDownload,
    SharingConfiguration,
    ReportMetricsTable
  },
  mixins: [report_mixin, report_mixin_2],
  name: 'report',
  data() {
    return {
      // list of report ids that should be shown as a report
      requested_report_ids: [],
      tags_applied: false,
      metrics_full_width: false,
    }
  },

  mounted() {
    this.load_visible_metrics();
    this.sync_reports_with_route(this.$route);
  },
  methods: {
    sync_reports_with_route(route) {
      const reportIds = reportIdsFromRoute(route)

      if (!sameReportIds(reportIds, this.report_ids)) {
        this.my_store.set_report_ids(reportIds)
      }

      if (reportIds.length === 0) {
        this.requested_report_ids = []
        this.reports = []
        this.shallow_reports = []
        this.reports_to_load = 0
        return
      }

      if (!sameReportIds(reportIds, this.requested_report_ids)) {
        this.requested_report_ids = reportIds
      }
    },
    apply_tags() {
      this.tags_applied = this.tags.length > 0;
      this.load_reports_by_ids(this.report_ids, {
        tags: this.tags,
        custom_date: this.ad_hoc_report_custom_date,
        custom_time: this.ad_hoc_report_custom_time
      });
    }
  },

  watch: {
    $route(to) {
      this.sync_reports_with_route(to)
    },

    requested_report_ids(report_ids) {
      this.tags_applied = false;
      this.load_reports_by_ids(report_ids, {});
    },
  },
  computed: {
    report_category() {
      if (this.reports.length > 0)
        return this.reports[0].report_type;
      return ""
    },
    ...mapState(dashboardStore, ['report_ids', 'tags', 'ad_hoc_report_custom_date', 'ad_hoc_report_custom_time']),
  }
}
</script>
