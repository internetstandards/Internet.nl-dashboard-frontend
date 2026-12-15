<!-- SPDX-License-Identifier: Apache-2.0 -->
<template>
  <div class="report-bars">
    <EChart
      controls="top"
      role="group"
      :table="{...chartData.table, caption: caption || title}"
      :filename="filename"
      @chart-click="zoom"
      :options="options"
      :class="{dense: chartData.labels.length > 8}"
      :style="{'--rows': chartData.labels.length}"
      :aria-label="title"
    />
  </div>
</template>

<script setup lang="ts">
import type {PropType} from 'vue'
import type {reportBars} from './reportBars'
import EChart from './EChart.vue'
import {ratingColors} from './reportColors'

const props = defineProps({
  chartData: {type: Object as PropType<ReturnType<typeof reportBars>>, required: true},
  title: {type: String, required: true},
  filename: String,
  caption: String,
  zoomTargets: {type: Array as PropType<(string | null)[]>, default: () => []},
})
const emit = defineEmits(['zoom'])

function zoom({seriesType, dataIndex}) {
  const target = props.zoomTargets[dataIndex]
  if (seriesType === 'bar' && target) emit('zoom', target)
}

function options(width: number) {
  const {labels, datasets} = props.chartData
  const horizontal = width < 700 || labels.length > 8
  const visible = datasets.filter(dataset => dataset.data.some(value => value > 0))
  const category = {
    type: 'category', inverse: horizontal,
    data: labels.map(label => Array.isArray(label) ? label.filter(Boolean).join('\n') : label),
    axisLabel: {
      interval: 0, overflow: 'break', lineHeight: 15,
      width: horizontal ? Math.min(280, width * 0.4) : (width - 65) / Math.max(1, labels.length) - 8,
    },
  }
  const percent = {
    type: 'value', min: 0, max: 100, interval: horizontal ? 25 : 10,
    axisLabel: {formatter: '{value}%', hideOverlap: true},
  }
  return {
    title: {
      text: props.title, top: 2, left: width < 700 ? 0 : 'center',
      textStyle: {fontSize: 13, width: width - (width < 700 ? 84 : 158), overflow: 'truncate'},
    },
    legend: {
      type: 'scroll', top: 38, left: 'center', width: '96%',
      data: visible.map(dataset => dataset.label),
      selected: Object.fromEntries(visible.map(dataset => [dataset.label, dataset.key !== 'pct_high'])),
    },
    tooltip: {trigger: 'axis', confine: true, valueFormatter: value => value == null ? '—' : value + '%'},
    grid: {top: 78, left: 6, right: 16, bottom: 8},
    xAxis: horizontal ? percent : category,
    yAxis: horizontal ? category : percent,
    series: visible.map(({key, stack, label, data}) => ({
      type: 'bar', name: label, stack, barMaxWidth: 100, cursor: 'default',
      data: data.map((value, i) => props.zoomTargets[i] ? {value, cursor: 'zoom-in'} : value),
      itemStyle: {color: ratingColors[key]},
      label: {
        show: true, silent: true, position: 'inside', fontWeight: 'bold',
        color: key === 'pct_medium' ? '#212529' : '#fff',
        formatter: ({value}) => value >= (horizontal ? 10 : 5) ? Math.round(value) + '%' : '',
      },
      labelLayout: {hideOverlap: true},
    })),
  }
}
</script>

<style scoped>
.report-bars {
  container-type: inline-size;
}
.echart {
  height: 480px;
}
.echart.dense {
  height: calc(120px + var(--rows) * 55px);
}
@container (width < 700px) {
  .echart, .echart.dense {
    height: max(360px, calc(120px + var(--rows) * 84px));
  }
}
</style>
