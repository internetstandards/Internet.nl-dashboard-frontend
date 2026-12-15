<!-- SPDX-License-Identifier: Apache-2.0 -->
<template>
  <EChart
    class="timeline-chart"
    :style="{height: typeof height === 'number' ? height + 'px' : height}"
    :options="options"
    :table="table"
    :filename="title"
    :role="table ? 'group' : 'img'"
    :aria-label="title || accessibility_text"
    @chart-click="openReport"
  />
</template>

<script setup lang="ts">
import type {PropType} from 'vue'
import EChart from './EChart.vue'

type ReportId = string | number
type TimelineSeries = {
  name: string
  data: {date: string, report: ReportId, average_internet_nl_score: number}[]
}

const props = defineProps({
  timeline_data: {type: Array as PropType<TimelineSeries[]>, required: true},
  highlight_report_ids: {type: Array as PropType<ReportId[]>, default: () => []},
  title: String,
  table: Object,
  x_axis_label: String,
  y_axis_label: String,
  accessibility_text: String,
  show_legend: {type: Boolean, default: true},
  clickable_reports: Boolean,
  height: {type: [Number, String], default: '300px'},
})
const emit = defineEmits(['report-clicked'])

function openReport({data}) {
  if (props.clickable_reports && data?.report) emit('report-clicked', data.report)
}

function reportTooltip(point) {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'btn btn-link p-0'
  button.textContent = point.value[0] + ' · ' + point.seriesName + ' ' + point.value[1] + '%'
  button.onclick = () => openReport(point)
  return button
}

function options(width: number) {
  const dates = new Set(props.timeline_data.flatMap(series => series.data.map(item => item.date)))
  const labels = [...dates].sort((a, b) => Date.parse(a) - Date.parse(b) || a.localeCompare(b))
  const titleHeight = props.title ? 28 : 0
  return {
    color: ['#154273', '#e17000', '#39870c', '#731542', '#59585c', '#000'],
    title: {
      text: props.title, top: 0, left: width < 700 ? 0 : 'center',
      textStyle: {fontSize: 14, width: width - (width < 700 ? 84 : 158), overflow: 'truncate'},
    },
    legend: {show: props.show_legend, type: 'scroll', top: titleHeight, left: 'center', icon: 'rect', itemHeight: 3},
    grid: {
      top: titleHeight + (props.show_legend ? 30 : 0) + 35,
      bottom: props.x_axis_label ? 46 : 10,
      left: props.y_axis_label ? 74 : 40,
      right: 24,
    },
    tooltip: props.clickable_reports
      ? {trigger: 'item', enterable: true, confine: true, formatter: reportTooltip}
      : {trigger: 'axis', confine: true, valueFormatter: value => value + '%'},
    xAxis: {
      type: 'category', data: labels, name: props.x_axis_label,
      nameLocation: 'middle', nameGap: 30, axisLabel: {hideOverlap: true},
    },
    yAxis: {
      type: 'value', min: 0, max: 100, splitNumber: 5, axisLabel: {formatter: '{value}%'},
      name: props.y_axis_label, nameLocation: 'middle', nameGap: 52,
    },
    series: props.timeline_data.map(series => ({
      type: 'line', name: series.name, connectNulls: true, smooth: 0.35, smoothMonotone: 'x',
      // ECharts attaches labels, tooltips and report clicks to the symbols. Keep their hit areas.
      showAllSymbol: true, symbol: 'rect', emphasis: {scale: false},
      symbolSize: series.data.length === 1 ? [18, 6] : 12,
      cursor: props.clickable_reports ? 'pointer' : 'default',
      label: {
        show: true, position: 'top', opacity: 1,
        formatter: ({data}) => (data.selected ? '#' + data.report + ' · ' : '') + Math.round(data.value[1]) + '%',
      },
      labelLayout: {hideOverlap: true},
      data: series.data.map(item => ({
        value: [item.date, item.average_internet_nl_score],
        report: item.report, selected: props.highlight_report_ids.includes(item.report),
        itemStyle: {opacity: series.data.length === 1 ? 1 : 0},
      })),
    })),
  }
}
</script>
