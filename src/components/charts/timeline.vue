<!-- SPDX-License-Identifier: Apache-2.0 -->
<template>
  <div>
    <div class="d-flex align-items-center justify-content-between gap-2">
      <h2 class="m-0">{{ $t('chart.timeline.title') }}</h2>
      <DownloadData :data="data_from_graph" :fields="table_fields" />
    </div>
    <TimeLineChart
      :timeline_data="timeline_data"
      :table="timelineTable"
      :highlight_report_ids="highlight_report_ids"
      :title="$t('chart.timeline.title')"
      :x_axis_label="$t('chart.timeline.x_axis_label')"
      :y_axis_label="$t('chart.timeline.y_axis_label')"
      :accessibility_text="$t('chart.timeline.accessibility_text')"
    />
  </div>
</template>

<script lang="ts">
import TimeLineChart from './../charts/render-line-chart.vue'
import DownloadData from './../charts/DownloadData.vue'
import http from "@/httpclient";

export default {
  name: 'ReportTimeline',
  components: {TimeLineChart, DownloadData},

  props: {
    urllist_ids: {type: Array, required: true},
    highlight_report_ids: {type: Array, required: false},
    report_type: {type: String, required: false, default: "web"},
  },

  data() {
    return {timeline_data: []}
  },

  computed: {
    timelinePath() {
      return `/api/v1/urllists/${this.urllist_ids}/timeline-graph/${this.report_type}`
    },
    table_fields() {
      return [
        {key: 'series', label: this.$t('chart.timeline.series')},
        {key: 'date', label: this.$t('chart.timeline.x_axis_label')},
        {key: 'value', label: this.$t('chart.timeline.y_axis_label')},
        {key: 'report', label: this.$t('chart.timeline.report')},
      ]
    },
    timelineTable() {
      return {
        caption: this.$t('chart.timeline.title'),
        headers: this.table_fields.map(field => field.label),
        rows: this.data_from_graph.map(row => [row.series, row.date, row.value + '%', row.report]),
      }
    },
    data_from_graph() {
      return this.timeline_data.flatMap(series => series.data.map(item => ({
        series: series.name,
        report: item.report,
        date: this.humanize_date_date_only(item.date),
        value: item.average_internet_nl_score,
      })))
    },
  },

  watch: {
    timelinePath: {
      immediate: true,
      async handler(path) {
        const {data} = await http.get(path)
        if (path === this.timelinePath) this.timeline_data = data
      },
    },
  },
}
</script>
