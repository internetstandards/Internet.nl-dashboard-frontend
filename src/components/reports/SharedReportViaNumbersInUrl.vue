<!-- SPDX-License-Identifier: Apache-2.0 -->
<template>
  <shared-report :requested_report_ids="requested_report_ids" v-if="requested_report_ids"/>
</template>
<script lang="ts">

import SharedReport from "@/components/reports/SharedReport.vue";
export default {
  components: {SharedReport},
  data() {
    return {
      requested_report_ids: [],
    }
  },
  mounted() {
    this.syncReportIds(this.$route)
  },
  watch: {
    $route: 'syncReportIds',
  },
  methods: {
    syncReportIds(route) {
      if (route.name !== 'shared_report') return
      const {report, compare_with} = route.params
      if (this.requested_report_ids[0] !== report || this.requested_report_ids[1] !== compare_with) {
        this.requested_report_ids = [report, compare_with].filter(Boolean)
      }
    },
  },
}
</script>
