<!-- SPDX-License-Identifier: Apache-2.0 -->
<template>
  <EChart
    class="timeline-chart"
    :style="{height: typeof height === 'number' ? height + 'px' : height}"
    :options="options"
    :table="table"
    :controls="table ? 'top' : undefined"
    :filename="title"
    :role="table ? 'group' : 'img'"
    :aria-label="title || accessibility_text"
    @chart-click="openReport"
  />
</template>

<script setup lang="ts">
import type {PropType} from 'vue'
import EChart from './EChart.vue'
import {comparisonColors} from './reportColors'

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
  const highlighted = new Map((props.clickable_reports ? [] : props.highlight_report_ids)
    .map((id, index) => [String(id), comparisonColors[index]]))
  const compact = width < 410
  const colors = ['#154273', '#e17000', '#39870c', '#731542', '#59585c', '#000']
  return {
    color: colors,
    legend: {
      show: props.show_legend, type: 'scroll', top: 6, left: 'center',
      width: width - (props.table ? 168 : 0), icon: 'rect', itemHeight: 3,
    },
    grid: {
      top: highlighted.size ? 104 : (props.show_legend ? 30 : 0) + 35,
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
        show: !highlighted.size || labels.length * 45 < width, position: 'top', opacity: 1,
        formatter: ({data}) => data.selected
          ? '#' + data.report + (compact ? '\n' : ' · ') + Math.round(data.value[1] * 10) / 10 + '%'
          : Math.round(data.value[1]) + '%',
      },
      labelLayout({dataIndex, rect, labelRect}) {
        if (!highlighted.has(String(series.data[dataIndex].report))) return {hideOverlap: true}
        // Reserve a row above the plot so adjacent labels never cover the selected points.
        const inset = labelRect.width / 2 + 4
        const x = Math.min(width - inset, Math.max(inset, rect.x + rect.width / 2))
        return {x, y: compact ? 56 : 49, align: 'center', verticalAlign: 'middle', moveOverlap: 'shiftX'}
      },
      data: series.data.map(item => {
        const color = highlighted.get(String(item.report))
        const point = {
          value: [item.date, item.average_internet_nl_score],
          report: item.report, selected: !!color,
        }
        if (!color) return {...point, itemStyle: {opacity: series.data.length === 1 ? 1 : 0}}
        return {
          ...point, symbol: 'circle', symbolSize: compact ? 10 : 15,
          itemStyle: {opacity: 1, color, borderColor: '#fff', borderWidth: 2},
          label: {
            show: true, backgroundColor: color, color: '#fff', fontWeight: 'bold',
            padding: [5, 7], borderRadius: 6, borderColor: '#fff', borderWidth: 3,
          },
          // Start inside the label so a line at the chart edge exits below its own tag.
          labelLine: {show: true, length2: compact ? -32 : -53, lineStyle: {color, width: 1.5}},
        }
      }),
    })),
  }
}
</script>
