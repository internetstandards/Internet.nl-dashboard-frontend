<!-- SPDX-License-Identifier: Apache-2.0 -->
<template>
  <b-input-group class="do-not-print" :size="editing ? 'sm' : undefined">
    <b-form-select
      :id="editing ? undefined : 'compare-report'"
      :aria-label="editing ? $t('report.header.change_report', [report.id]) : undefined"
      :model-value="editing ? report.id : null" :disabled="!options.length"
      :options="options" @update:model-value="$emit('select', $event)"
    >
      <template #first>
        <b-form-select-option :value="editing ? report.id : null" disabled>
          {{ placeholder }}
        </b-form-select-option>
      </template>
    </b-form-select>
    <b-button
      v-if="editing" variant="outline-secondary"
      :title="$t('report.header.remove_report', [report.id])"
      :aria-label="$t('report.header.remove_report', [report.id])"
      @click="$emit('remove')"
    >
      <i-bi-x-lg aria-hidden="true" />
    </b-button>
  </b-input-group>
</template>

<script lang="ts">
import {format} from 'date-fns/format'
import {parseISO} from 'date-fns/parseISO'

export default {
  name: 'ReportComparisonPicker',
  props: {
    report: {type: Object, required: true},
    recentReports: Array,
    selectedIds: {type: Array, required: true},
    editing: Boolean,
  },
  emits: ['select', 'remove'],
  computed: {
    placeholder() {
      if (this.editing) return format(parseISO(this.report.at_when), 'PP', {locale: this.dateLocales[this.$i18n.locale]})
      if (!this.recentReports) return this.$t('app.loading.loading')
      return this.options.length
        ? this.$t('report.report-selection.select_report')
        : this.$t('report.report-selection.no_options')
    },
    options() {
      if (!this.recentReports || this.report.urllist_id == null) return []
      const candidates = this.recentReports
        .filter(item => item.urllist_id === this.report.urllist_id && item.type === this.report.report_type
          && !this.selectedIds.includes(item.id))
        .map(item => ({item, date: parseISO(item.at_when)}))
        .sort((a, b) => b.date.getTime() - a.date.getTime())

      const groups = new Map()
      for (const {item, date} of candidates) {
        const year = date.getFullYear()
        if (!groups.has(year)) groups.set(year, {label: String(year), options: []})
        groups.get(year).options.push({value: item.id, text: `${this.humanize_date(item.at_when)} · #${item.id}`})
      }
      return [...groups.values()]
    },
  },
}
</script>
