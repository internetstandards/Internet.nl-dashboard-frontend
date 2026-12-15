<!-- SPDX-License-Identifier: Apache-2.0 -->
<template>
  <EChart
    class="trend-chart"
    :options="options"
    :filename="title"
    :table="{headers: ['Year/Month', 'Amount'], rows: labels.map((label, i) => [label, values[i]])}"
    :aria-label="title"
  />
</template>

<script setup lang="ts">
import EChart from '../charts/EChart.vue'

const props = withDefaults(defineProps<{
  labels?: string[]
  values?: number[]
  title?: string
}>(), {labels: () => [], values: () => [], title: ''})

function options(width: number) {
  return {
    title: {
      text: props.title, top: 2, left: 0,
      textStyle: {width: width - 90, overflow: 'truncate', fontSize: 14},
    },
    grid: {top: 50, bottom: 46, left: 76, right: 24},
    tooltip: {trigger: 'axis', confine: true},
    xAxis: {
      type: 'category', data: props.labels, name: 'Year/Month',
      nameLocation: 'middle', nameGap: 30, axisLabel: {hideOverlap: true},
    },
    yAxis: {
      type: 'value', min: 0, minInterval: 1, name: 'Amount',
      nameLocation: 'middle', nameGap: 54,
    },
    series: [{
      type: 'line', name: 'Amount', data: props.values, smooth: 0.35, smoothMonotone: 'x',
      color: '#154273', cursor: 'default',
      // A single month has no line segment to draw.
      symbol: props.values.length === 1 ? 'rect' : 'none', symbolSize: [12, 2],
    }],
  }
}
</script>

<style scoped>
.trend-chart {
  height: clamp(240px, 38vh, 250px);
}
</style>
