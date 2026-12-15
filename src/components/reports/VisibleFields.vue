<!-- SPDX-License-Identifier: Apache-2.0 -->
<script lang="ts">
import {mapState} from 'pinia'
import {dashboardStore} from '@/dashboardStore'
import reportMixin from './report_mixin.vue'
import {visibleFields} from './reportMetrics'

export default {
  mixins: [reportMixin],
  computed: {
    ...mapState(dashboardStore, ['visible_metrics']),
  },
  methods: {
    visible_fields_from_scan_form(scanForm) {
      return visibleFields(scanForm.categories, this.visible_metrics).map(field => field.name)
    },
    visible_fields_from_categories(category) {
      return visibleFields(category.categories, this.visible_metrics).map(field => field.name)
    },
    fields_from_self(group) {
      return visibleFields([group], this.visible_metrics).map(field => field.name)
    },
  },
}
</script>
