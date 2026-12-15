<!-- SPDX-License-Identifier: Apache-2.0 -->
<template>
  <EChart
    :controls="table ? 'below' : undefined"
    :table="table"
    :filename="filename"
    :height-for-width="description ? heightForWidth : undefined"
    :style="{height: description ? 'auto' : height + 'px', width: width ? width + 'px' : '100%'}"
    :options="options"
    :role="table ? 'group' : 'img'"
    :aria-label="accessibleLabel"
    :title="table ? undefined : accessibleLabel"
  />
</template>

<script setup lang="ts">
import {graphic as echartsGraphic} from 'echarts/core'
import {computed, type PropType} from 'vue'
import EChart from './EChart.vue'
import {donutColors} from './reportColors'

type Slice = {key: keyof typeof donutColors, name: string, value: number}

const props = defineProps({
  slices: {type: Array as PropType<Slice[]>, required: true},
  height: {type: Number, required: true},
  width: Number,
  datalabels: Boolean,
  tooltip: Boolean,
  show_number_in_center: Boolean,
  description: String,
  table: Object,
  filename: String,
})

const percentage = (value: number) => Math.round(value * 10) / 10 + '%'
const score = computed(() => percentage(props.slices[0].value))
const accessibleLabel = computed(() => (props.description || props.slices[0].name) + ': ' + score.value)

function captionStyle(width: number) {
  return {
    text: props.description, align: 'center', width: width - 6, overflow: 'break',
    fontSize: 13, fontWeight: 600, lineHeight: 16, fill: '#212529',
  } as const
}

function heightForWidth(width: number) {
  // Measure with the same renderer as the exported image, including wrapped translations.
  const caption = new echartsGraphic.Text({style: captionStyle(width)})
  return Math.ceil(Math.min(width, 224) + 12 + caption.getBoundingRect().height)
}

function options(width: number, height: number) {
  const diameter = Math.min(width, props.description ? 224 : height)
  const x = width / 2
  const y = props.description ? diameter / 2 + 2 : height / 2
  const graphic = []
  if (props.show_number_in_center) {
    graphic.push({
      type: 'text', silent: true, x, y,
      style: {
        text: score.value, align: 'center', verticalAlign: 'middle',
        fontSize: Math.round(diameter * 0.155), fontWeight: 700,
        fill: donutColors[props.slices[0].key],
      },
    })
  }
  if (props.description) {
    graphic.push({
      type: 'text', silent: true, x, y: y + diameter / 2 + 10,
      style: captionStyle(width),
    })
  }
  return {
    graphic,
    tooltip: {show: props.tooltip, valueFormatter: percentage, confine: true},
    series: [{
      type: 'pie', center: [x, y], radius: [diameter * 0.33, diameter * 0.49],
      stillShowZeroSum: false, silent: !props.tooltip, emphasis: {scale: false},
      label: {
        show: props.datalabels, position: 'inside', color: '#fff',
        formatter: ({value}) => value >= 10 ? percentage(value) : '',
      },
      data: props.slices.map(({key, value, name}) => ({
        name, value, itemStyle: {color: donutColors[key]},
      })),
    }],
  }
}
</script>
