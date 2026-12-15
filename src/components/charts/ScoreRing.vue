<!-- SPDX-License-Identifier: Apache-2.0 -->
<template>
  <svg
    :width="size" :height="size" viewBox="0 0 100 100"
    :role="showLabel ? 'img' : undefined"
    :aria-label="showLabel ? $t('chart.donut.score') + ': ' + percentage : undefined"
    :aria-hidden="!showLabel"
  >
    <g fill="none" stroke-width="16">
      <circle cx="50" cy="50" r="41" :stroke="donutColors.rest" />
      <circle
        cx="50" cy="50" r="41" pathLength="100" transform="rotate(-90 50 50)"
        :stroke="donutColors.score" :stroke-dasharray="amount + ' 100'"
      />
    </g>
    <text
      v-if="showLabel" x="50" y="50" text-anchor="middle" dominant-baseline="central"
      font-size="15.5" font-weight="700" :fill="donutColors.score"
    >{{ percentage }}</text>
  </svg>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {donutColors} from './reportColors'

const props = defineProps<{score: number, size: number, showLabel?: boolean}>()
const amount = computed(() => Math.min(100, Math.max(0, Number(props.score) || 0)))
const percentage = computed(() => Math.round(amount.value * 10) / 10 + '%')
</script>
