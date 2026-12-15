<!-- SPDX-License-Identifier: Apache-2.0 -->
<template>
  <div :class="{'report-donut': report}">
    <h3 v-if="elements.includes('title')">{{ $t('metric.' + title + '.title') }}</h3>
    <donut-chart v-if="!elements.includes('table')" v-bind="chartProps" />
    <b-tabs v-else content-class="mt-3" end>
      <b-tab v-if="elements.includes('donut')" :title="$t('chart.donut.graph')" active>
        <donut-chart v-bind="chartProps" />
      </b-tab>
      <b-tab :title="$t('chart.donut.table')">
        <b-table striped hover small :items="slices" :fields="table_fields">
          <template #cell(value)="data">{{ data.value }}%</template>
        </b-table>
      </b-tab>
    </b-tabs>
  </div>
</template>

<script lang="ts">
import DonutChart from './donutChart.vue'
import {chartFilename} from './chartFilename'
import {ratingColors} from './reportColors'

export default {
  name: 'ReportDonut',
  components: {DonutChart},
  props: {
    data: {type: Object, required: true},
    title: String,
    report: Object,
    comparison: Boolean,
    datalabels: Boolean,
    tooltip: {type: Boolean, default: true},
    height: {type: Number, default: 100},
    width: Number,
    show_number_in_center: {type: Boolean, default: true},
    elements: {type: Array, default: () => ['donut', 'table', 'title']},
    axis: {type: Array, default: () => Object.keys(ratingColors)},
  },
  computed: {
    slices() {
      return this.axis.map(key => ({
        key,
        name: key in ratingColors ? this.$t('metric.rating.' + key) : this.$t('chart.donut.' + key),
        value: Number(this.data[key]) || 0,
      }))
    },
    chartProps() {
      const description = this.elements.includes('subtitle') ? this.$t('metric.' + this.title + '.title') : ''
      return {
        description,
        filename: this.report ? chartFilename([this.report], 'donut', description) : undefined,
        table: this.report ? {
          caption: this.comparison ? `${description} – #${this.report.id}` : description,
          headers: this.table_fields.map(field => field.label),
          rows: this.slices.map(slice => [slice.name, slice.value + '%']),
        } : undefined,
        slices: this.slices, height: this.height, width: this.width,
        datalabels: this.datalabels, tooltip: this.tooltip,
        show_number_in_center: this.show_number_in_center,
      }
    },
    table_fields() {
      return [
        {key: 'name', label: this.$t('chart.donut.measurement'), sortable: true},
        {key: 'value', label: this.$t('chart.donut.value'), sortable: true},
      ]
    },
  },
}
</script>

<style scoped>
.report-donut {
  display: grid;
  min-width: 0;
}
</style>
