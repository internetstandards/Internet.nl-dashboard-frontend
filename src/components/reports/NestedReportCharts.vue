<!-- SPDX-License-Identifier: Apache-2.0 -->
<style scoped src="../charts/donut-layout.css"></style>
<template>
  <div>
    <b-form-group
      :label="$t('report.nested-report-charts.category')"
      class="mb-4"
    >
      <b-form-select
        v-model="selected_chart_key"
        :aria-label="$t('report.nested-report-charts.category') + ' – ' + chart_type"
        :options="chart_options"
      />
    </b-form-group>

    <div v-if="selected_chart && !show_as_donuts" class="report-chart not-on-new-page">
      <b-button
        v-if="selected_chart.key !== 'overall'"
        variant="outline-secondary"
        size="sm"
        class="mb-3 d-print-none"
        @click="selected_chart_key = 'overall'"
      >
        <i-bi-zoom-out aria-hidden="true" />
        {{ $t('report.report-table-virtual-list.report.zoom.buttons.remove_zoom') }}
      </b-button>
      <percentage-bar-chart
        :chart-data="bar_data"
        :title="chart_title"
        :caption="chart_caption"
        :filename="bar_filename"
        :zoom-targets="zoom_targets"
        @zoom="selected_chart_key = $event"
      />
    </div>

    <div v-if="selected_chart && show_as_donuts" class="not-on-new-page">
      <section v-for="report in reports" :key="report.id" class="mb-4">
        <h3 v-if="reports.length > 1" class="h5 mb-3">
          #{{ report.id }} - {{ report.urllist_name }}
        </h3>
        <div class="donut-layout">
          <div
            v-for="metric in donut_metrics_for_report(report)"
            :key="metric"
            class="donut-layout__item"
          >
            <donut
              :report="report"
              :comparison="reports.length > 1"
              :data="report.calculation.statistics_per_issue_type[metric]"
              :datalabels="false"
              :elements="['donut', 'subtitle']"
              :height="300"
              :title="metric"
              :tooltip="false"
            />
          </div>
        </div>
      </section>
    </div>

    <div v-if="selected_chart" class="mt-3">
      <b-form-checkbox v-model="show_as_donuts" switch>
        {{ $t('report.nested-report-charts.show_as_donuts') }}
      </b-form-checkbox>
      <b-form-checkbox v-if="!show_as_donuts" v-model="show_chart_averages" switch>
        {{ $t('report.nested-report-charts.show_averages') }}
      </b-form-checkbox>
    </div>
  </div>
</template>

<script lang="ts">
import {reportBars} from '../charts/reportBars'
import PercentageBarChart from './../charts/render-percentage-bar-chart.vue'
import {chartFilename} from '../charts/chartFilename'
import Donut from '@/components/charts/donut.vue'
import VisibleFields from "@/components/reports/VisibleFields.vue";
import { dashboardStore } from '@/dashboardStore'
import {mapWritableState} from 'pinia'

export default {
  mixins: [VisibleFields],

  name: "NestedReportCharts.vue",
  components: {
    PercentageBarChart,
    Donut,
  },

  props: {
    cumulative: Boolean,
    reports: {type: Array, required: true}
  },

  data() {
    return {
      selected_chart_key: 'overall',
      show_as_donuts: false,
    }
  },

  computed: {
    chart_title() {
      const titles = this.reports.map(report =>
        `#${report.id}: ${report.urllist_name} ${this.humanize_date_date_only(report.at_when)} n=${report.total_urls}`)
      return this.cumulative ? `(${titles.join(' + ')}) / ${titles.length}` : titles.join(' vs ')
    },
    chart_type() {
      return this.cumulative
        ? this.$t('report.report-charts.cumulative_adoption_bar_chart.title')
        : this.$t('report.report-charts.adoption_bar_chart.title')
    },
    chart_caption() {
      return `${this.chart_type} – ${this.selected_chart.label}`
    },
    bar_filename() {
      return chartFilename(this.reports, this.chart_type, this.selected_chart.label)
    },
    zoom_targets() {
      if (this.selected_chart.key !== 'overall') return []
      return this.bar_data.metrics.map(metric => {
        const category = this.charts_to_render.find(chart => chart.key === `category:${metric}`)
        const hasDetails = category?.axis.some(key =>
          this.reports.some(report => report.calculation?.statistics_per_issue_type?.[key]))
        return hasDetails ? category.key : null
      })
    },
    bar_data() {
      return reportBars({
        reports: this.reports,
        axis: this.selected_chart.axis,
        cumulative: this.cumulative,
        showAverage: this.show_chart_averages,
        categoryNames: this.field_name_to_category_names,
        t: this.$t,
      })
    },

    charts_to_render() {
      const form = this.scan_methods.find(method => method.name === this.reports[0].report_type)
      if (!form) return []

      const charts = [{
        key: 'overall', axis: this.visible_fields_from_scan_form(form), level: 1, label: form.label,
      }]
      for (const category of form.categories) {
        if (!this.visible_metrics[category.key]?.visible) continue
        const axis = this.visible_fields_from_categories(category)
        charts.push({key: `category:${category.key}`, axis, level: 2, label: category.label})
        for (const subcategory of category.categories) {
          const fields = this.fields_from_self(subcategory)
          // Skip subcategories that repeat all of the parent's visible fields.
          if (fields.length === axis.length && fields.every((field, i) => field === axis[i])) continue
          charts.push({key: `subcategory:${subcategory.key}`, axis: fields, level: 3, label: subcategory.label})
        }
      }
      return charts.filter(chart => chart.axis.length > 0)
    },
    chart_options() {
      return this.charts_to_render.map((chart) => ({
        value: chart.key,
        text: `${'\u00a0\u00a0'.repeat(chart.level - 1)}${chart.label}`,
      }))
    },
    selected_chart() {
      return this.charts_to_render.find((chart) => chart.key === this.selected_chart_key)
        ?? this.charts_to_render[0]
        ?? null
    },
    ...mapWritableState(dashboardStore, ['show_chart_averages']),
  },

  watch: {
    charts_to_render(charts) {
      if (!charts.some((chart) => chart.key === this.selected_chart_key)) {
        this.selected_chart_key = charts[0]?.key ?? null
      }
    },
  },

  methods: {
    donut_metrics_for_report(report) {
      const statistics = report.calculation?.statistics_per_issue_type ?? {}
      return (this.selected_chart?.axis ?? []).filter((metric) => statistics[metric])
    },
  },
}
</script>
