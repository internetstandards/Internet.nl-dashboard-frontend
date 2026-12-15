<!-- SPDX-License-Identifier: Apache-2.0 -->
<template>
  <div>
    <h2>
        📊 <span v-if="show_application_links">#{{ reports[0].id }} - </span>{{ reports[0].urllist_name }}
    </h2>
    <applied-tags/>
    <donut class="me-3 float-start" :data="{'score': reports[0].average_internet_nl_score, 'rest': 100-reports[0].average_internet_nl_score}" :axis="['score', 'rest']" :tooltip="false" :datalabels="false" :height='100' :width='100' :elements="['donut']" />
    <span>{{ $t("report.header.type_of_scan_performed") }}:
      <scan-type-icon :type="reports[0].report_type" />

      {{ reports[0].report_type }}<br>
      {{ $t("report.header.number_of_domains") }}: {{reports[0].total_urls }}<br>
      {{ $t("report.header.data_from") }} {{ humanize_date(reports[0].at_when) }}<br>
        <template v-if="show_application_links">
      📘 <router-link :to="{ name: 'domains', query: {open: String(reports[0].urllist_id)}, hash: `#${reports[0].urllist_id}` }">
        {{reports[0].urllist_name }}
        </router-link><br>
             </template>
    </span><br>

    <template v-if="reports.length > 1">
      <div v-for="report in reports"  class="pl-1" :key="report.id">
        <!-- Skip the first report -->
        <template v-if="report.id !== reports[0].id">
          <h3>{{ $t("report.header.compared_to") }}: <span v-if="show_application_links">#{{ report.id }} - </span>{{ report.urllist_name }}</h3>
          <span>
            {{ $t("report.header.number_of_domains") }}: {{ report.total_urls }}<br>
            {{ $t("report.header.data_from") }}: {{ humanize_date(report.at_when) }}<br>
              <template v-if="show_application_links">
            📘 <router-link :to="{ name: 'domains', query: {open: String(report.urllist_id)}, hash: `#${report.urllist_id}` }">
            {{report.urllist_name }}</router-link><br>
                  </template>
          </span>
        </template>
      </div>
    </template>

    <template v-if="reports.length > 2">
      <p class="pt-2">⚠️ {{ $t("report.header.only_graphs") }}</p>
    </template>

  </div>
</template>
<script lang="ts">

import ScanTypeIcon from "@/components/ScanTypeIcon.vue";
import Donut from "@/components/charts/donut.vue";
import AppliedTags from "@/components/reports/AppliedTags.vue";
export default {
  components: {AppliedTags, Donut, ScanTypeIcon},
  props: {
    reports: {type: Array, required: true},
      show_application_links: {type: Boolean, default: true, required:false}
  },
}
</script>
