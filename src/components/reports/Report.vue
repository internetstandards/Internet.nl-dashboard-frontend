<!-- SPDX-License-Identifier: Apache-2.0 -->
<template>
  <div id="report-template">
    <page-header
      class="do-not-print"
      :title="$t('report.page.title')"
      :subtitle="requested_report_ids.length ? '' : $t('report.page.intro')"
    >
      <template #icon>
        <i-bi-file-bar-graph />
      </template>

      <report-selection @reports-loaded="recent_reports = $event" @tags_applied="apply_tags" />
    </page-header>

    <loading :loading="reports_to_load > 0"></loading>

    <server-response v-for="(response, index) in report_errors" :key="index" :response="response" />

    <div v-if="reports.length > 0 && reports_to_load === 0">

      <ReportHeader :reports="shallow_reports">
        <template v-if="!tags_applied" #actions="{report}">
          <div class="d-flex flex-wrap align-items-center justify-content-between gap-2">
            <ReportDownload :report="report" />
            <SharingConfiguration :initial-report="report" />
          </div>
        </template>
        <template #edit="{report}">
          <ReportComparisonPicker
            editing :report="report" :recent-reports="recent_reports" :selected-ids="report_ids"
            @select="update_comparison(report.id, $event)" @remove="update_comparison(report.id)"
          />
        </template>
        <template #comparison>
          <div class="card w-100 bg-light do-not-print">
            <div class="card-body d-flex flex-column justify-content-center gap-2">
              <label for="compare-report" class="h5 mb-0">
                <i-bi-arrow-left-right class="me-1" aria-hidden="true" />
                {{ $t('report.header.compare_with') }}
              </label>
              <div id="compare-hint" class="small text-body-secondary">{{ $t('report.header.same_list_and_type') }}</div>
              <ReportComparisonPicker
                :report="shallow_reports[0]" :recent-reports="recent_reports" :selected-ids="report_ids"
                @select="compare_with"
              />
            </div>
          </div>
        </template>
      </ReportHeader>
      <small v-if="!tags_applied && shallow_reports.some(report => report.total_urls > 1000)" class="do-not-print d-block mb-2">
        {{ $t('report.page.patience') }}
      </small>

      <b-tabs v-model="active_tab" variant="info">
        <b-tab id="report-metrics" v-if="reports.length < 3" :title='$t("report.page.tab_metrics")' lazy>
          <content-block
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


        <b-tab id="report-graphs" :title='$t("report.page.tab_graphs")' lazy>
          <ReportCharts :reports="reports" :show_timeline="!tags_applied"/>
        </b-tab>

        <b-tab id="report-changes" :title='$t("report.page.tab_changes")' lazy>
          <ReportImprovementAndRegressions :report_id="reports[0].id"/>
        </b-tab>

      </b-tabs>
    </div>
  </div>
</template>

<script lang="ts">
import ReportCharts from '@/components/reports/ReportCharts.vue'

import ReportMetricsTable from '@/components/reports/ReportMetricsTable.vue'
import report_mixin from '@/components/reports/report_mixin.vue'
import report_mixin_2 from '@/components/reports/report_mixin_2.vue'
import ReportComparisonPicker from '@/components/reports/ReportComparisonPicker.vue'
import ReportHeader from '@/components/reports/ReportHeader.vue'
import ReportDownload from '@/components/reports/ReportDownload.vue'
import ReportSelection from "@/components/reports/ReportSelection.vue";
import {mapState} from 'pinia'
import SharingConfiguration from '@/components/reports/SharingConfiguration.vue'
import ReportImprovementAndRegressions from "@/components/reports/ReportImprovementAndRegressions.vue";
import ReportTableWidthToggle from '@/components/reports/ReportTableWidthToggle.vue'

import {dashboardStore} from '@/dashboardStore'
import {reportIdsFromRoute, routeForReportIds, sameReportIds} from '@/components/reports/reportRoutes'

export default {
  components: {
    ReportTableWidthToggle,
    ReportImprovementAndRegressions,
    ReportSelection,
    ReportCharts,

    ReportComparisonPicker,
    ReportHeader,
    ReportDownload,
    SharingConfiguration,
    ReportMetricsTable
  },
  mixins: [report_mixin, report_mixin_2],
  name: 'ReportPage',
  data() {
    return {
      // list of report ids that should be shown as a report
      requested_report_ids: [],
      recent_reports: null,
      tags_applied: false,
      metrics_full_width: false,
      active_tab: 'report-metrics',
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
    compare_with(reportId) {
      this.$router.push(routeForReportIds([this.shallow_reports[0].id, reportId]))
    },
    update_comparison(currentId, replacementId = null) {
      const ids = this.report_ids.map(id => id === currentId ? replacementId : id)
      this.$router.push(routeForReportIds(ids.filter(id => id !== null)))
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

    requested_report_ids(report_ids, previous_ids) {
      if (report_ids.length > 2) this.active_tab = 'report-graphs'
      else if (report_ids[0] !== previous_ids[0]) this.active_tab = 'report-metrics'

      if (this.tags_applied && report_ids.length && report_ids[0] === previous_ids[0]) {
        this.apply_tags()
        return
      }
      this.tags_applied = false;
      this.load_reports_by_ids(report_ids, {});
    },
  },
  computed: {
    ...mapState(dashboardStore, ['report_ids', 'tags', 'ad_hoc_report_custom_date', 'ad_hoc_report_custom_time']),
  }
}
</script>
