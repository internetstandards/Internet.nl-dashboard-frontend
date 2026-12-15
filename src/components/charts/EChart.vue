<!-- SPDX-License-Identifier: Apache-2.0 -->
<template>
  <div class="echart" :class="{'controls-below': controls === 'below'}">
    <div ref="host" class="echart__plot" />
    <ChartControls
      v-if="table && controls"
      :table="table"
      :below="controls === 'below'"
      @download="download"
    />
    <div v-else-if="table" ref="accessibleData" class="visually-hidden">
      <ChartDataTable v-bind="table" />
    </div>
  </div>
</template>

<script lang="ts">
import {format, init, use, type ECharts} from 'echarts/core'
import {BarChart, LineChart, PieChart} from 'echarts/charts'
import {GraphicComponent, GridComponent, LegendComponent, TitleComponent, ToolboxComponent, TooltipComponent} from 'echarts/components'
import {LabelLayout} from 'echarts/features'
import {CanvasRenderer} from 'echarts/renderers'

use([BarChart, LineChart, PieChart, GraphicComponent, GridComponent, LegendComponent,
  TitleComponent, ToolboxComponent, TooltipComponent, LabelLayout, CanvasRenderer])
</script>

<script setup lang="ts">
import {onActivated, onBeforeUnmount, onDeactivated, onMounted, ref, shallowRef, watchEffect} from 'vue'

import ChartControls from './ChartControls.vue'
import ChartDataTable from './ChartDataTable.vue'
import i18n from '@/i18n'

const props = defineProps<{
  options: (width: number, height: number) => {series: object[]}
  controls?: 'top' | 'below'
  table?: InstanceType<typeof ChartDataTable>['$props']
  filename?: string
  heightForWidth?: (width: number) => number
}>()
const accessibleData = ref<HTMLDivElement | null>(null)
const emit = defineEmits(['chart-click'])
const host = ref<HTMLDivElement | null>(null)
const size = shallowRef<{width: number, height: number} | null>(null)
let chart: ECharts | null
let observer: ResizeObserver | null

function measure() {
  // A hidden tab or a detached keep-alive page has no usable dimensions.
  const width = host.value?.clientWidth
  const height = props.heightForWidth ? 0 : host.value?.clientHeight
  if (!width || (!height && !props.heightForWidth) || (width === size.value?.width && height === size.value?.height)) return
  size.value = {width, height: height || 0}
}

function start() {
  if (observer || !host.value) return
  observer = new ResizeObserver(measure)
  observer.observe(host.value)
  measure()
}

function stop() {
  observer?.disconnect()
  observer = null
  size.value = null
  chart?.dispose()
  chart = null
}

onMounted(start)
onActivated(start)
onDeactivated(stop)
onBeforeUnmount(stop)

function download() {
  if (!chart) return
  const link = document.createElement('a')
  link.download = (props.filename || 'chart') + '.png'
  link.href = chart.getDataURL({type: 'png', backgroundColor: '#fff', pixelRatio: Math.max(2, window.devicePixelRatio)})
  link.click()
}

function toolbox() {
  const t = i18n.global.t
  const title = t('chart.donut.table')
  return {
    itemSize: 18, itemGap: 16, padding: 5,
    top: 0, right: 4,
    iconStyle: {borderColor: '#154273', borderWidth: 1.5},
    emphasis: {iconStyle: {textBackgroundColor: '#fff', textPadding: 3}},
    feature: {
      dataView: {
        title, readOnly: true,
        // Data View inserts the heading and close label as HTML.
        lang: [format.encodeHTML(props.table?.caption || title), format.encodeHTML(t('domain.batch.close')), ''],
        backgroundColor: '#fff', textColor: '#154273', buttonColor: '#154273',
        // ECharts owns the overlay and removes it when closed. Keep Vue's table mounted.
        optionToContent: () => accessibleData.value?.firstElementChild?.cloneNode(true),
      },
      saveAsImage: {
        title: t('report.nested-report-charts.download_graph'),
        name: props.filename, type: 'png', pixelRatio: Math.max(2, window.devicePixelRatio),
      },
    },
  }
}

watchEffect(() => {
  if (!size.value || !host.value) return
  const {width} = size.value
  const height = props.heightForWidth?.(width) ?? size.value.height
  if (!chart) {
    chart = init(host.value, null, {width, height})
    chart.on('click', event => emit('chart-click', event))
  } else if (chart.getWidth() !== width || chart.getHeight() !== height) {
    chart.resize({width, height})
  }
  chart.setOption({
    animation: false,
    ...(props.table && !props.controls ? {toolbox: toolbox()} : {}),
    ...props.options(width, height),
  }, {notMerge: true})
}, {flush: 'post'})
</script>

<style scoped>
.echart {
  position: relative;
  width: 100%;
  min-width: 0;
  height: 100%;
}
.echart__plot {
  width: 100%;
  height: 100%;
  position: relative;
  overflow: hidden;
  container-type: inline-size;
}
.controls-below {
  display: flex;
  flex-direction: column;
}
.controls-below .echart__plot {
  height: auto;
}
/* The native Data View sets inline dimensions for its default textarea. */
.echart__plot :deep(> div:has(.chart-data-table)) {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: auto minmax(0, 1fr) auto;
  border: 1px solid #cbd9e6;
  border-radius: 0.5rem;
  padding: 0 !important;
}
.echart__plot :deep(h4) {
  margin: 0.55rem 0.75rem !important;
  font-size: 1rem;
  line-height: 1.25;
}
@container (width < 320px) {
  .echart__plot :deep(h4) {
    font-size: 0.8125rem;
    margin: 0.4rem !important;
  }
}
.echart__plot :deep(div:has(> .chart-data-table)) {
  height: auto !important;
  overscroll-behavior: contain;
}
.echart__plot :deep(div:has(> .chart-data-table) + div) {
  position: static !important;
  padding: 0.4rem;
}
.echart__plot :deep(div:has(> .chart-data-table) + div > div) {
  margin: 0 !important;
  font-size: 0.875rem !important;
  padding: 0.35rem 0.85rem !important;
}
</style>
