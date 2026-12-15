<!-- SPDX-License-Identifier: Apache-2.0 -->
<template>
  <table class="chart-data-table" :class="{wide: headers.length > 2}">
    <caption v-if="caption" :class="{'visually-hidden': !showCaption}">{{ caption }}</caption>
    <thead>
      <tr>
        <th v-for="(header, i) in headers" :key="i" scope="col">{{ header }}</th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="([label, ...values], index) in rows" :key="index">
        <th scope="row">{{ label }}</th>
        <td v-for="(value, i) in values" :key="i">
          <span v-if="headers.length > 2" class="mobile-label" aria-hidden="true">{{ headers[i + 1] }}</span>
          {{ value ?? '—' }}
        </td>
      </tr>
    </tbody>
  </table>
</template>

<script setup lang="ts">
defineProps<{
  caption?: string
  showCaption?: boolean
  headers: string[]
  rows: (string | number | null)[][]
}>()
</script>

<style scoped>
.chart-data-table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  color: #23384d;
  font-size: 0.875rem;
  font-variant-numeric: tabular-nums;
}
caption {
  caption-side: top;
  padding: 0.5rem 0.75rem;
  color: #154273;
  font-weight: 600;
  overflow-wrap: anywhere;
}
th, td {
  padding: 0.6rem 0.75rem;
  font-size: inherit;
  word-break: normal;
  text-align: right;
  vertical-align: middle;
  background: #fff;
  border-bottom: 1px solid #dfe7ef;
}
td {
  white-space: nowrap;
}
th:first-child {
  text-align: left;
  position: sticky;
  left: 0;
  white-space: pre-line;
  min-width: min(10rem, 38cqw);
  max-width: 20rem;
  overflow-wrap: anywhere;
}
thead th {
  white-space: nowrap;
  position: sticky;
  top: 0;
  z-index: 1;
  background: #154273;
  color: white;
}
thead th:first-child {
  z-index: 2;
}
tbody th {
  font-family: inherit;
  font-weight: 500;
}
tbody tr:nth-child(even) > * {
  background: #f2f6fa;
}
tbody tr:hover > * {
  background: #e1f3fc;
}
.mobile-label {
  display: none;
}
@container (width < 700px) {
  .wide thead {
    position: absolute;
    clip-path: inset(50%);
    width: 1px;
    height: 1px;
    overflow: hidden;
  }
  .wide tbody, .wide tr, .wide th[scope="row"] {
    display: block;
  }
  .wide th[scope="row"] {
    max-width: none;
    background: #154273;
    color: #fff;
    font-weight: 600;
    position: sticky;
    top: 0;
  }
  .wide td {
    display: flex;
    justify-content: space-between;
    padding-block: 0.35rem;
  }
  .mobile-label {
    display: block;
    white-space: normal;
    text-align: left;
    margin-right: 0.75rem;
  }
  .wide td:nth-child(odd) {
    background: #f2f6fa;
  }
  .wide td:nth-child(even) {
    background: #fff;
  }
}
@container (width < 320px) {
  caption {
    font-size: 0.8125rem;
    line-height: 1.25;
    padding: 0.375rem 0.5rem;
  }
  th, td {
    font-size: 0.75rem;
    padding: 0.225rem 0.3rem;
  }
}
</style>
