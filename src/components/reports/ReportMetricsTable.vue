<!-- SPDX-License-Identifier: Apache-2.0 -->
<template>
  <section class="report-metrics" :class="{'group-detail': category}" aria-labelledby="metrics-title">
    <div class="d-flex align-items-center justify-content-between gap-2">
      <h2 id="metrics-title" class="m-0">{{ $t('report.report-table-virtual-list.report.title') }}</h2>
      <slot name="actions" />
    </div>
    <a class="anchor" name="report"></a>
    <AppliedTags />
    <template v-if="load_comparison_with_current">
      <p v-if="reports.length === 2" class="mb-0 pb-0">
        {{ $t('report.report-table-virtual-list.report.intro', [reports[0].id, reports[1].id]) }}
      </p>
      <DifferencesToCurrentList :report_id="reports[0].id" />
    </template>
    <div class="d-flex flex-wrap gap-2 align-items-center my-3">
      <label class="visually-hidden" for="url_filter">{{ $t('report.report-table-virtual-list.report.url_filter') }}</label>
      <b-input
        id="url_filter" v-model="query" type="search" :debounce="rows.length <= 1000 ? 75 : 150"
        :placeholder="$t('report.report-table-virtual-list.report.url_filter')"
      />
      <span class="text-secondary" role="status">{{ count }} / {{ rows.length }}</span>
    </div>
    <div class="d-flex flex-wrap align-items-center gap-2 mb-3" :class="{invisible: !category}">
      <b-button ref="back" variant="warning" size="sm" @click="zoom(null)">
        <i-bi-arrow-left aria-hidden="true" />
        {{ $t('report.report-table-virtual-list.report.zoom.buttons.remove_zoom') }}
      </b-button>
      <!-- Reserve the same space even when a translated category wraps. -->
      <div class="category-labels">
        <strong v-for="group in visibleCategories" :key="group.key" :class="{invisible: group !== category}">
          {{ group.label }}
        </strong>
      </div>
    </div>
    <span v-if="!category" class="visually-hidden">{{ $t('report.report-table-virtual-list.report.zoom.explanation') }}</span>

    <div
      id="report-table" ref="grid" class="report-grid"
      aria-labelledby="metrics-title" @scroll.capture="onScroll" @keydown.esc="hideTip"
    />
    <b-form-checkbox v-model="hideEmpty" switch class="mt-3 do-not-print" aria-controls="report-table">
      {{ $t('report.report-table-virtual-list.report.hide_empty_domains') }}
    </b-form-checkbox>
    <CollapsePanel :title="$t('report.report-table-virtual-list.icon_legend.title')" class="mt-3 do-not-print">
      <template #content>
        <b-alert variant="info" :model-value="true">
          <ReportTableLegend />
        </b-alert>
      </template>
    </CollapsePanel>
    <b-tooltip
      v-if="tip" :target="tip.target" :model-value="true" manual no-fade
      class="report-metric-tip" teleport-to="body"
    >
      <strong>{{ tip.url }}</strong>
      <div>{{ tip.label }}</div>
      <div v-if="tip.since">{{ $t('report.virtual-list-record.since') }}: {{ tip.since }}</div>
      <template v-if="tip.evidence">
        {{ $t('report.virtual-list-record.evidence') }}
        <pre>{{ tip.evidence }}</pre>
      </template>
    </b-tooltip>
  </section>
</template>

<script lang="ts">
import {markRaw} from 'vue'
import {mapState} from 'pinia'
import {Tabulator, FilterModule, FormatModule, ResizeTableModule, SortModule} from 'tabulator-tables'
import 'tabulator-tables/dist/css/tabulator.min.css'

import {dashboardStore} from '@/dashboardStore'
import CollapsePanel from '@/components/CollapsePanel.vue'
import AppliedTags from './AppliedTags.vue'
import DifferencesToCurrentList from './DifferencesToCurrentList.vue'
import ReportTableLegend from './ReportTableLegend.vue'
import reportMixin from './report_mixin.vue'
import {change, formatEvidence, hasMetricResults, metricChange, reportRows, verdict, visibleFields} from './reportMetrics'

Tabulator.registerModule([FilterModule, FormatModule, ResizeTableModule, SortModule])

function button(text: string, className: string) {
  const element = document.createElement('button')
  element.type = 'button'
  element.className = className
  element.textContent = text
  return element
}

function sortButton(cell) {
  return button(cell.getValue(), 'sort-label')
}

function createHeading(title, subtitle, summary) {
  const header = document.createElement('div')
  header.className = summary ? 'metric-heading summary' : 'metric-heading'
  const sort = button(title, 'sort-label')
  header.append(sort)
  if (subtitle) {
    const sub = document.createElement('small')
    sub.textContent = subtitle
    sort.append(sub)
  }
  return header
}

const resultAliases = {good_not_tested: 'not_tested', no_mx: 'not_applicable', untestable: 'not_testable'}

export default {
  components: {AppliedTags, CollapsePanel, DifferencesToCurrentList, ReportTableLegend},
  mixins: [reportMixin],
  props: {
    reports: {type: Array, required: true},
    load_comparison_with_current: {type: Boolean, default: true},
  },
  data() {
    return {table: null, query: '', hideEmpty: false, count: 0, selected: null, summaryLeft: 0, tip: null}
  },
  computed: {
    ...mapState(dashboardStore, ['visible_metrics']),
    rows() {
      return reportRows(this.reports)
    },
    filters() {
      const query = this.query.trim()
      return [
        ...(query ? [{field: 'url', type: 'like', value: query}] : []),
        ...(this.hideEmpty ? [{field: hasMetricResults, type: this.categories}] : []),
      ]
    },
    categories() {
      return this.scan_methods.find(method => method.name === this.reports[0].report_type)?.categories ?? []
    },
    visibleCategories() {
      return this.categories.filter(group => this.visible_metrics[group.key]?.visible)
    },
    category() {
      return this.visibleCategories.find(group => group.key === this.selected)
    },
    resultLabels() {
      const results = ['passed', 'failed', 'warning', 'info', 'error', 'error_in_test',
        'not_testable', 'not_tested', 'not_applicable', 'unreachable', 'unknown']
      return Object.fromEntries(results.map(key => [key, this.$t('report.virtual-list-record.results.' + key)]))
    },
    columns() {
      const summary = !this.category
      const fields = visibleFields(this.category?.categories ?? this.categories, this.visible_metrics)
      return [
        {
          field: 'score', title: this.$t('report.report-table-virtual-list.score'),
          width: 100, cssClass: 'score', sorter: 'number', headerSortStartingDir: 'desc',
          formatter: this.scoreCell,
        },
        {
          field: 'url', title: this.$t('report.report-table-virtual-list.domain'),
          width: 224, cssClass: 'domain', sorter: 'string',
          formatter: cell => {
            const domain = document.createElement('span')
            domain.textContent = domain.title = cell.getValue()
            return domain
          },
        },
        ...fields.map(({name, group, first}, index) => {
          const title = this.$t(`metric.${name}.title`)
          const subtitle = summary ? '' : group.label
          const divider = !summary && index > 0 && first
          const action = summary
            ? this.$t('report.report-table-virtual-list.report.zoom.buttons.zoom_in_on', [title])
            : this.$t('report.report-table-virtual-list.report.zoom.buttons.remove_zoom')
          return {
            title, field: `ratings.${name}`, width: summary ? 100 : 56,
            cssClass: divider ? 'metric group-start' : 'metric',
            sorter: (a, b) => (a?.simple_progression ?? -1) - (b?.simple_progression ?? -1),
            headerSortStartingDir: 'desc',
            titleFormatter: () => this.metricHeader(title, subtitle, summary ? group : null, action),
            formatter: cell => this.metricCell(cell, name, title, summary, action),
          }
        }),
      ]
    },
  },
  mounted() {
    this.mobile = window.matchMedia('(max-width: 700px)')
    this.mobile.addEventListener('change', this.measureHeader)
    const table = new Tabulator(this.$refs.grid, {
      data: this.rows, index: 'url', columns: this.columns,
      columnDefaults: {titleFormatter: sortButton, vertAlign: 'middle'},
      initialSort: [{column: 'url', dir: 'asc'}], columnHeaderSortMulti: false,
      layout: 'fitData', rowHeight: 40, height: 'clamp(420px, 76dvh, 1050px)',
      placeholder: this.$t('report.report-table-virtual-list.report.empty_report'),
    })
    table.on('tableBuilt', () => {
      if (!this.$refs.grid) return table.destroy()
      this.table = markRaw(table)
      this.measureHeader()
      if (document.fonts?.status === 'loading') document.fonts.ready.then(this.measureHeader)
    })
    table.on('renderComplete', () => {
      this.hideTip()
      this.count = table.getDataCount('active')
    })
  },
  beforeUnmount() {
    this.mobile.removeEventListener('change', this.measureHeader)
    this.table?.destroy()
    this.table = null
  },
  watch: {
    visibleCategories: 'measureHeader',
    rows(rows) {
      this.table?.setData(rows)
    },
    filters(filters) {
      this.table?.setFilter(filters)
    },
    columns(columns) {
      if (!this.table) return
      const [sort] = this.table.getSorters()
      this.table.setColumns(columns)
      if (columns.some(column => column.field === sort?.field)) {
        this.table.setSort(sort.field, sort.dir)
      } else {
        this.table.setSort('url', 'asc')
      }
      this.updateHeaderOverhang()
    },
  },
  methods: {
    onScroll(event) {
      this.hideTip()
      // Tabulator syncs body to header. Also support swiping the headings
      // and tabbing to an offscreen sort button.
      if (event.target.classList.contains('tabulator-header-contents')) {
        this.$refs.grid.querySelector('.tabulator-tableholder').scrollLeft = event.target.scrollLeft
      }
    },
    zoom(key, row = null) {
      const previous = this.selected
      const body = this.$refs.grid.querySelector('.tabulator-tableholder')
      const top = body.scrollTop
      const [sort] = this.table.getSorters()
      if (key) this.summaryLeft = body.scrollLeft
      this.hideTip()
      this.selected = key
      this.$nextTick(() => {
        // Only reposition the domain if changing columns changed the sort order.
        if (sort?.field === this.table.getSorters()[0]?.field) body.scrollTop = top
        else row?.scrollTo('center', false)
        body.scrollLeft = key ? 0 : this.summaryLeft
        const target = key ? this.$refs.back.$el : this.$refs.grid.querySelector(`[data-zoom="${previous}"]`)
        target?.focus({preventScroll: true})
      })
    },
    metricHeader(title, subtitle, group, action) {
      const header = createHeading(title, subtitle, !!group)
      if (group) {
        const zoom = button(this.$t('report.report-table-virtual-list.report.zoom.buttons.zoom'), 'btn btn-sm btn-warning')
        zoom.dataset.zoom = group.key
        zoom.setAttribute('aria-label', action)
        zoom.onclick = event => {
          event.stopPropagation()
          this.zoom(group.key)
        }
        header.append(zoom)
      }
      return header
    },
    measureHeader() {
      if (!this.table) return
      // Measure every available view together, only when the report, fonts
      // or responsive layout change. Include the space below summary labels.
      const grid = this.$refs.grid
      const sample = document.createElement('div')
      sample.className = 'heading-measurements'
      for (const category of this.visibleCategories) {
        sample.append(createHeading(category.label, '', true))
        for (const {name, group} of visibleFields(category.categories, this.visible_metrics)) {
          sample.append(createHeading(this.$t(`metric.${name}.title`), group.label, false))
        }
      }
      grid.append(sample)
      const heights = [...sample.children].map(heading =>
        heading.getBoundingClientRect().bottom - heading.firstElementChild.getBoundingClientRect().top)
      sample.remove()
      grid.style.setProperty('--heading-height', Math.ceil(Math.max(0, ...heights) + 12) + 'px')
      this.updateHeaderOverhang()
    },
    updateHeaderOverhang() {
      if (!this.table) return
      const grid = this.$refs.grid
      // Transforms don't reserve space. Measure the rotated labels together
      // and include their overhang in both the header and body scroll ranges.
      const labels = [...grid.querySelectorAll('.metric-heading .sort-label')]
      const bounds = labels.map(label => label.getBoundingClientRect())
      const end = labels.at(-1)?.parentElement.getBoundingClientRect().right ?? 0
      const overhang = Math.max(0, ...bounds.map(rect => rect.right - end))
      grid.style.setProperty('--heading-space', Math.ceil(overhang + 8) + 'px')
      this.table.redraw()
    },
    scoreCell(cell) {
      const {url, score, ratings, previous} = cell.getData()
      const rating = ratings?.internet_nl_score
      const hasScore = score != null && score !== 'error'
      const link = hasScore ? rating?.internet_nl_url : null
      const element = document.createElement(link && /^https?:\/\//i.test(link) ? 'a' : 'span')
      element.textContent = hasScore ? `${score}%` : '—'
      let label = ratings ? element.textContent : this.$t('report.virtual-list-record.not_eligeble_for_scanning')
      if (score === 'error') label = this.resultLabels.error
      if (element instanceof HTMLAnchorElement) {
        element.href = link
        element.target = '_blank'
        element.rel = 'noopener noreferrer'
        label += ' · ' + this.$t('report.virtual-list-record.link_to_report', {url}).replace('%' + url, url)
      }
      const delta = change(score, previous?.internet_nl_score?.internet_nl_score)
      this.decorate(element, url, label, rating, delta)
      return element
    },
    metricCell(cell, name, title, summary, action) {
      const rating = cell.getValue()
      const result = verdict(rating, name, summary)
      if (!result) return ''

      const {url, previous} = cell.getData()
      const delta = metricChange(rating, previous?.[name], name, summary)
      const element = button('', 'metric-result')
      element.setAttribute('aria-description', action)
      element.onclick = () => this.zoom(summary ? name : null, cell.getRow())
      const icon = document.createElement('span')
      icon.className = 'result-icon'
      icon.dataset.result = result
      element.append(icon)
      const status = this.resultLabels[resultAliases[result] ?? result] ?? this.resultLabels.unknown
      this.decorate(element, url, `${title} · ${status}`, rating, delta)
      return element
    },
    decorate(element, url, label, rating, delta) {
      if (delta) {
        const marker = document.createElement('img')
        marker.src = `/static_frontend/images/report_comparison_${delta}.png`
        marker.alt = this.$t('report.virtual-list-record.results.comparison.' + delta)
        element.append(marker)
        label += ' · ' + marker.alt
      }
      element.setAttribute('aria-label', label)
      // One shared tooltip. Date formatting and evidence parsing only run on demand.
      element.onpointerenter = element.onfocus = () => {
        this.tip = {
          target: element, url, label,
          since: rating?.since && this.humanize_date_unix_timestamp(rating.since),
          evidence: formatEvidence(rating?.evidence),
        }
      }
      element.onpointerleave = event => {
        if (event.pointerType !== 'touch') this.hideTip()
      }
      element.onblur = this.hideTip
    },
    hideTip() {
      this.tip = null
    },
  },
}
</script>

<style lang="scss">
.report-metrics {
  .category-labels {
    display: grid;
    align-items: center;
    strong { grid-area: 1 / 1; }
  }
  --metric-cursor: zoom-in;
  &.group-detail { --metric-cursor: zoom-out; }
  #url_filter { max-width: min(100%, 20rem); }
  .faq-test, .faq-subtest, .result-icon {
    display: inline-block;
    width: 20px;
    height: 20px;
    background: center / contain no-repeat;
    vertical-align: middle;
  }

  $images: '/static_frontend/images/vendor/internet_nl';
  .category_passed, [data-result="passed"] { background-image: url('#{$images}/icon-circle-check.svg'); }
  .category_failed, [data-result="failed"] { background-image: url('#{$images}/icon-circle-error.svg'); }
  .category_warning, [data-result="warning"] { background-image: url('#{$images}/icon-circle-warning.svg'); }
  .category_error, [data-result="error"] { background-image: url('#{$images}/probe-error.svg'); }
  .info, [data-result="info"] { background-image: url('#{$images}/icon-info.svg'); }
  .not_tested, [data-result="not_tested"], [data-result="not_applicable"], [data-result="no_mx"] { background-image: url('#{$images}/icon-not-tested.svg'); }
  .error_in_test, [data-result="error_in_test"], [data-result="not_testable"],
  [data-result="unreachable"], [data-result="untestable"] { background-image: url('#{$images}/icon-not-tested-bolt.svg'); }
  [data-result="unknown"], [data-result="good_not_tested"] { background-image: url('#{$images}/icon-not-tested-question-mark.svg'); }
  .passed, &.group-detail [data-result="passed"] { background-image: url('#{$images}/li-shield-ok.svg'); }
  .failed, &.group-detail [data-result="failed"] { background-image: url('#{$images}/icon-error.svg'); }
  .warning, &.group-detail [data-result="warning"] { background-image: url('#{$images}/icon-warning.svg'); }
}

.report-grid.tabulator {
  --line: #dce3e6;
  --accent: #006c80;
  --score-width: 100px;
  background: white;
  border: 0;
  font: inherit;
  font-size: 0.9375rem;
  .tabulator-header {
    background: white;
    color: var(--accent);
    border-color: var(--line);
    .tabulator-header-contents {
      overflow-x: auto;
      scrollbar-width: none;
    }
    .tabulator-col {
      justify-content: flex-end;
      min-height: var(--heading-height);
      background: white;
      border: 0;
      .tabulator-col-content { padding: 0; }
      .tabulator-col-content .tabulator-col-title { overflow: visible; padding: 0; }
      .tabulator-col-content .tabulator-col-sorter { display: none; }
      &.metric, &.metric.tabulator-sortable:hover {
        overflow: visible;
        background: transparent;
        pointer-events: none;
      }
    }
  }

  .tabulator-headers, .tabulator-table { padding-right: var(--heading-space, 0); }
  .sort-label, .metric-result {
    border: 0;
    padding: 0;
    background: transparent;
    color: inherit;
    font: inherit;
    &:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
  }
  .sort-label {
    text-align: left;
    padding: 8px;
    font-weight: bold;
    &::before { content: '↕'; margin-right: 5px; color: #647780; }
    &:hover { text-decoration: underline; }
  }
  [aria-sort="ascending"] .sort-label::before { content: '↑'; color: var(--accent); }
  [aria-sort="descending"] .sort-label::before { content: '↓'; color: var(--accent); }
  .heading-measurements {
    position: absolute;
    visibility: hidden;
    white-space: nowrap;
    .metric-heading { height: 0; }
  }
  .metric-heading {
    position: relative;
    height: var(--heading-height, 220px);
    .sort-label {
      position: absolute;
      bottom: 0;
      left: 50%;
      width: max-content;
      max-width: 320px;
      white-space: normal;
      overflow-wrap: anywhere;
      padding: 4px;
      font-size: 14px;
      line-height: 1.2;
      transform-origin: bottom left;
      transform: translateX(12px) rotate(-45deg);
      pointer-events: auto;
    }
    small {
      display: block;
      font-size: 12px;
      font-weight: normal;
      padding-left: 16px;
      color: #53636b;
    }
    &.summary {
      .sort-label {
        bottom: 44px;
        max-width: 220px;
      }
    }
    .btn {
      position: absolute;
      bottom: 6px;
      left: 50%;
      transform: translateX(-50%);
      pointer-events: auto;
    }
  }

  .tabulator-row {
    // Tabulator measures the row before assigning the fixed cell heights.
    height: 40px;
    &.tabulator-row-even { background: #f3f6f7; }
    &:hover { background: #e2f3f6; }
    .tabulator-cell {
      padding: 0;
      border-right: 1px solid var(--line);
      &.group-start { border-left: 2px solid #96aeb5; }
    }
    .score > * {
      display: flex;
      width: 100%;
      height: 100%;
      align-items: center;
      justify-content: center;
      gap: 4px;
      font-variant-numeric: tabular-nums;
    }
    .score a::before {
      content: '';
      width: 16px;
      height: 16px;
      background: url('/static_frontend/images/vendor/internet_nl/favicon.png') center / contain;
    }
    .domain span {
      overflow: hidden;
      text-overflow: ellipsis;
      padding: 0 8px;
    }
    .metric-result {
      width: 100%;
      height: 100%;
      cursor: var(--metric-cursor);
      &:hover { background: #c4e7ed; }
      img { margin-left: 3px; }
    }
  }
  .tabulator-header .tabulator-col, .tabulator-row .tabulator-cell {
    &.score, &.domain {
      position: sticky;
      left: 0;
      z-index: 2;
      background: inherit;
    }
    &.domain { left: var(--score-width); }
  }
  .tabulator-header .tabulator-col.score, .tabulator-header .tabulator-col.domain { background: white; }
  .tabulator-placeholder { white-space: normal; }

  @media (max-width: 700px) {
    .metric-heading .sort-label {
      max-width: 260px;
      transform: translateX(20px) rotate(-72deg);
    }
    .metric-heading.summary .sort-label { max-width: 164px; }
    .tabulator-header .tabulator-col, .tabulator-row .tabulator-cell {
      &.score { position: relative; width: 86px !important; }
      &.domain { left: 0; width: 128px !important; }
    }
  }
}

.report-metric-tip .tooltip-inner {
  max-width: min(90vw, 26rem);
  max-height: 50vh;
  overflow: auto;
  text-align: left;
  overflow-wrap: anywhere;
  pre { margin: 0; white-space: pre-wrap; color: inherit; }
}
</style>
