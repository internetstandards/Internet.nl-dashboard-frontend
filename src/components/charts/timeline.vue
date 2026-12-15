<!-- SPDX-License-Identifier: Apache-2.0 -->
<template>
  <div>
    <h2>{{ $t("chart.timeline.title") }}</h2>
    <p>{{ $t("chart.timeline.intro") }}</p>

    <b-tabs content-class="mt-3">
      <b-tab :title='$t("chart.timeline.graph")' active>
        <time-line-chart
            :timeline_data="timeline_data"
            :table="timelineTable"
            :highlight_report_ids="highlight_report_ids"
            :title='$t("chart.timeline.title")'
            :x_axis_label='$t("chart.timeline.x_axis_label")'
            :y_axis_label='$t("chart.timeline.y_axis_label")'
            :accessibility_text='$t("chart.timeline.accessibility_text")'
        />
      </b-tab>

      <b-tab :title='$t("chart.timeline.table")'>
        <download-data :data="data_from_graph" :fields="table_fields"></download-data>
        <b-table striped hover small :items="data_from_graph" :fields="table_fields">
          <template #table-caption>{{ $t("chart.timeline.title") }}</template>
          <template #cell(value)="data">
            {{ data.value }}%
          </template>
        </b-table>
      </b-tab>

    </b-tabs>
  </div>
</template>

<script lang="ts">
import TimeLineChart from './../charts/render-line-chart.vue'
import DownloadData from './../charts/DownloadData.vue'
import http from "@/httpclient";

export default {
  name: 'ReportTimeline',
  components: {TimeLineChart, DownloadData},

  mounted() {
    this.get_timeline();
  },
  props: {
    urllist_ids: {type: Array, required: true},
    highlight_report_ids: {type: Array, required: false},
    report_type: {type: String, required: false, default: "web"},
  },

  data() {
    return {
      timeline_data: [],

      table_fields: [
        {key: 'series', label: this.$t("chart.timeline.series"), sortable: true},
        {key: 'date', label: this.$t("chart.timeline.x_axis_label"), sortable: true},
        {key: 'value', label: this.$t("chart.timeline.y_axis_label"), sortable: true},
        {key: 'report', label: this.$t("chart.timeline.report"), sortable: true},
      ]
    }
  },

  computed: {
    timelineTable() {
      return {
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
    urllist_ids() {
      this.get_timeline();
    },
    highlight_report_ids() {
      this.get_timeline();
    }
  },

  methods: {
    get_timeline() {
      http.get(`/api/v1/urllists/${this.urllist_ids}/timeline-graph/${this.report_type}`).then(data => {
        this.timeline_data = data.data;
      });
    },
  },
}
</script>
