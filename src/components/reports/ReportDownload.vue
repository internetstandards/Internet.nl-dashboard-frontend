<!-- SPDX-License-Identifier: Apache-2.0 -->
<template>
  <div class="d-flex align-items-center gap-3 small" role="group" :aria-label="title">
    <i-bi-download aria-hidden="true" :title="title" />
    <a
      v-for="format in ['xlsx', 'ods', 'csv']" :key="format"
      :href="make_downloadlink(report.id, format)"
      :title="$t('report.download.' + format)"
      :aria-label="`${title} ${$t('report.download.' + format)}`"
    >{{ format.toUpperCase() }}</a>
  </div>
</template>

<script lang="ts">
export default {
  props: {
    report: {type: Object, required: true}
  },
  computed: {
    title() {
      return this.$t('report.download.title', [this.report.id, this.report.urllist_name])
    },
  },
  methods: {
    make_downloadlink(report_id, filetype) {
      return `${import.meta.env.VITE_VUE_APP_DJANGO_PATH}/api/v1/reports/${report_id}/spreadsheets/${filetype}`
    },
  }
}
</script>
