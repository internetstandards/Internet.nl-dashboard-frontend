<!-- SPDX-License-Identifier: Apache-2.0 -->
<template>
  <div class="mb-3">
    <AppliedTags />
    <div class="d-flex flex-column gap-3" :class="reports.length === 3 ? 'flex-lg-row' : 'flex-md-row'">
      <article
        v-for="(report, index) in reports" :key="report.id"
        class="card w-100 border-0 shadow-sm" :aria-labelledby="`report-title-${index}`"
      >
        <div class="card-body d-flex align-items-center gap-3">
          <Donut
            class="flex-shrink-0"
            :data="{score: report.average_internet_nl_score, rest: 100 - report.average_internet_nl_score}"
            :axis="['score', 'rest']" :elements="['donut']" :tooltip="false" :width="96" :height="96"
          />
          <div class="text-break w-100">
            <h2 :id="`report-title-${index}`" class="mt-0 mb-1">
              <span class="d-block fs-6 lh-sm mb-1" :style="{color: comparisonColors[index]}">
                <i-bi-arrow-left-right v-if="index" aria-hidden="true" />
                {{ index ? $t('report.header.compared_to') : $t('chart.timeline.report') }}
                <span v-if="show_application_links"> #{{ report.id }}</span>
              </span>
              {{ report.urllist_name }}
            </h2>
            <slot v-if="index && $slots.edit" name="edit" :report="report" />
            <time :datetime="report.at_when" :class="{'d-none d-print-inline': index && $slots.edit}">
              {{ humanize_date(report.at_when) }}
            </time>
            <div class="d-flex flex-wrap align-items-center gap-2">
              <span><ScanTypeIcon :type="report.report_type" /> {{ report.report_type }}</span>
              <span aria-hidden="true">·</span>
              <router-link
                v-if="show_application_links"
                :to="{name: 'domains', query: {open: String(report.urllist_id)}, hash: `#${report.urllist_id}`}"
              >{{ $t('public-reports.table.domains', report.total_urls) }}</router-link>
              <span v-else>{{ $t('public-reports.table.domains', report.total_urls) }}</span>
            </div>
          </div>
        </div>
        <div v-if="$slots.actions" class="card-footer bg-white do-not-print">
          <slot name="actions" :report="report" />
        </div>
      </article>
      <slot v-if="reports.length === 1" name="comparison" />
    </div>
    <p v-if="reports.length > 2" class="mb-0">⚠️ {{ $t('report.header.only_graphs') }}</p>
  </div>
</template>

<script lang="ts">
import ScanTypeIcon from '@/components/ScanTypeIcon.vue'
import Donut from '@/components/charts/donut.vue'
import {comparisonColors} from '@/components/charts/reportColors'
import AppliedTags from '@/components/reports/AppliedTags.vue'

export default {
  components: {AppliedTags, Donut, ScanTypeIcon},
  setup: () => ({comparisonColors}),
  props: {
    reports: {type: Array, required: true},
    show_application_links: {type: Boolean, default: true},
  },
}
</script>
