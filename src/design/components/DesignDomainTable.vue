<script setup>
import { computed, inject, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { errorMessage } from '../preferences'
import { useUrlQuery } from '../urlState'
import {
  isDomainDeleteConfirmationSuppressed,
  suppressDomainDeleteConfirmationForOneHour,
} from '@/components/domains/domain/deleteConfirmation'
const props = defineProps({
  list: { type: Object, required: true },
  domains: { type: Array, required: true },
  loading: Boolean,
})
const emit = defineEmits(['changed'])
const { t } = useI18n()
const source = inject('designDomainSource')
const notify = inject('designNotify')
const search = useUrlQuery(`domain_${props.list.id}`)
const selectedTags = useUrlQuery(`tags_${props.list.id}`, [])
const page = useUrlQuery(`domain_page_${props.list.id}`, 1)
const selected = ref([])
const tag = ref('')
const busy = ref(false)
const error = ref('')
const edit = ref(null)
const domainName = ref('')
const editError = ref('')
const deleting = ref(null)
const skipConfirmation = ref(false)
const headers = computed(() => [
  { title: t('Domain'), key: 'url' },
  { title: t('Eligible for'), key: 'eligibility', sortable: false },
  { title: t('Tags'), key: 'tags', sortable: false },
  { title: t('Actions'), key: 'actions', sortable: false, align: 'end' },
])
const tags = computed(() => [...new Set(props.domains.flatMap((item) => item.tags))].sort())
const filtered = computed(() => {
  const needle = (search.value || '').trim().toLowerCase()
  return props.domains.filter(
    (item) =>
      (!needle || item.url.toLowerCase().includes(needle)) &&
      (!selectedTags.value.length || selectedTags.value.some((value) => item.tags.includes(value))),
  )
})
const selectionKey = computed(() => props.list.id)
watch(tags, (options) => {
  selectedTags.value = selectedTags.value.filter((value) => options.includes(value))
})
watch(
  () => props.domains,
  (domains) => {
    selected.value = selected.value.filter((id) => domains.some((item) => item.id === id))
  },
)
async function updateTags(remove = false, ids = selected.value, value = tag.value) {
  const normalized = String(value || '')
    .trim()
    .toLowerCase()
  if (!normalized || !ids.length || busy.value) return
  busy.value = true
  error.value = ''
  try {
    await source.tags(props.list.id, [...ids], normalized, remove)
    notify(t(remove ? 'Tag removed.' : 'Tag added.'))
    tag.value = ''
  } catch (failure) {
    error.value = errorMessage(failure)
  } finally {
    busy.value = false
    emit('changed')
  }
}
function requestDelete(ids) {
  deleting.value = [...ids]
  skipConfirmation.value = false
  if (isDomainDeleteConfirmationSuppressed(selectionKey.value)) removeDomains()
}
async function removeDomains() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  const ids = [...deleting.value]
  try {
    await source.deleteDomains(props.list.id, ids)
    if (skipConfirmation.value) suppressDomainDeleteConfirmationForOneHour(selectionKey.value)
    selected.value = selected.value.filter((id) => !ids.includes(id))
    deleting.value = null
    notify(
      t(
        ids.length === 1
          ? '{count} domain removed from the list.'
          : '{count} domains removed from the list.',
        { count: ids.length },
      ),
    )
  } catch (failure) {
    error.value = errorMessage(failure)
    deleting.value = null
  } finally {
    busy.value = false
    emit('changed')
  }
}
async function saveDomain() {
  if (!domainName.value.trim() || busy.value) return
  busy.value = true
  editError.value = ''
  try {
    await source.renameDomain(props.list.id, edit.value.id, domainName.value.trim())
    edit.value = null
    notify(t('Domain updated.'))
    emit('changed')
  } catch (failure) {
    editError.value = errorMessage(failure)
  } finally {
    busy.value = false
  }
}
function editDomain(item) {
  edit.value = item
  domainName.value = item.url
  editError.value = ''
}
</script>
<template>
  <div>
    <div class="design-domain-toolbar">
      <v-text-field
        v-model="search"
        :label="t('Search domains')"
        prepend-inner-icon="$search"
        clearable
        hide-details
        density="compact"
        class="design-domain-filter"
      />
      <v-autocomplete
        v-model="selectedTags"
        :items="tags"
        :label="t('Filter by tags')"
        prepend-inner-icon="$tag"
        multiple
        chips
        closable-chips
        clearable
        density="compact"
        hide-details="auto"
        :hint="selectedTags.length > 1 ? t('Matches any selected tag') : ''"
        :persistent-hint="selectedTags.length > 1"
        :no-data-text="t(tags.length ? 'No tags found' : 'No tags in this list')"
        :menu-props="{ attach: '#design-content', closeOnContentClick: false, maxHeight: 320 }"
        class="design-tag-filter"
      >
        <template #chip="{ props: chipProps, item }"
          ><v-chip v-bind="chipProps" :close-label="t('Remove filter {tag}', { tag: item })">{{
            item
          }}</v-chip></template
        >
      </v-autocomplete>
      <span class="design-muted design-small design-domain-count" role="status">{{
        t('{visible} of {total} domains', { visible: filtered.length, total: domains.length })
      }}</span>
    </div>
    <v-alert v-if="error" type="error" variant="tonal" role="alert" class="design-section">{{
      error
    }}</v-alert>
    <div
      v-if="selected.length"
      class="design-bulk-actions"
      :aria-label="t('Selected domain actions')"
    >
      <strong>{{ t('{count} selected', { count: selected.length }) }}</strong>
      <v-combobox
        v-model="tag"
        :items="tags"
        :label="t('Tag for selected domains')"
        maxlength="160"
        density="compact"
        hide-details
        clearable
        :disabled="busy"
      />
      <v-btn
        variant="outlined"
        prepend-icon="$plus"
        :disabled="!tag || busy"
        @click="updateTags()"
        >{{ t('Add tag') }}</v-btn
      >
      <v-btn
        variant="text"
        prepend-icon="$minus"
        :disabled="!tag || busy"
        @click="updateTags(true)"
        >{{ t('Remove tag') }}</v-btn
      >
      <v-btn
        variant="text"
        color="error"
        prepend-icon="$trash"
        :disabled="busy"
        @click="requestDelete(selected)"
        >{{ t('Delete selected') }}</v-btn
      >
      <v-btn variant="text" :disabled="busy" @click="selected = []">{{
        t('Clear selection')
      }}</v-btn>
    </div>
    <v-data-table
      v-model="selected"
      v-model:page="page"
      :headers="headers"
      :items="filtered"
      item-value="id"
      show-select
      :items-per-page="10"
      :items-per-page-options="[10, 25, 50, 100]"
      :loading="loading || busy"
      :mobile-breakpoint="600"
      density="comfortable"
      class="design-table"
      :aria-label="t('Domains in {name}', { name: list.name })"
      :sort-by="[{ key: 'url', order: 'asc' }]"
    >
      <template #item.url="{ item }"
        ><span class="design-domain-cell">{{ item.url }}</span></template
      >
      <template #item.eligibility="{ item }">
        <div class="design-status-icons">
          <span
            v-if="list.scan_type !== 'mail'"
            role="img"
            :aria-label="
              t(
                item.has_web_endpoint
                  ? 'Eligible for website scans'
                  : 'Not eligible for website scans',
              )
            "
            :title="t(item.has_web_endpoint ? 'Website available' : 'No website found')"
          >
            <v-icon
              :icon="item.has_web_endpoint ? '$webCheck' : '$noWeb'"
              :color="item.has_web_endpoint ? 'success' : undefined"
              size="23"
            />
          </span>
          <span
            v-if="list.scan_type !== 'web'"
            role="img"
            :aria-label="
              t(
                item.has_mail_endpoint
                  ? 'Eligible for email scans'
                  : 'Not eligible for email scans',
              )
            "
            :title="t(item.has_mail_endpoint ? 'Email available' : 'No email found')"
          >
            <v-icon
              :icon="item.has_mail_endpoint ? '$email' : '$noEmail'"
              :color="item.has_mail_endpoint ? 'success' : undefined"
              size="23"
            />
          </span>
        </div>
      </template>
      <template #item.tags="{ item }"
        ><div class="design-tags">
          <v-chip
            v-for="value in item.tags"
            :key="value"
            size="small"
            closable
            :close-label="t('Remove tag {tag} from {domain}', { tag: value, domain: item.url })"
            :disabled="busy"
            @click:close="updateTags(true, [item.id], value)"
            >{{ value }}</v-chip
          >
          <span v-if="!item.tags.length" class="design-small design-muted">{{ t('No tags') }}</span>
        </div></template
      >
      <template #item.actions="{ item }"
        ><div class="design-actions" style="justify-content: flex-end; flex-wrap: nowrap">
          <v-btn
            icon="$edit"
            variant="text"
            size="small"
            :aria-label="t('Edit domain {domain}', { domain: item.url })"
            :disabled="busy"
            @click="editDomain(item)"
          />
          <v-btn
            icon="$trash"
            variant="text"
            size="small"
            :aria-label="t('Delete domain {domain}', { domain: item.url })"
            :disabled="busy"
            @click="requestDelete([item.id])"
          /></div
      ></template>
      <template #no-data
        ><p class="design-section">
          {{
            t(
              search || selectedTags.length
                ? 'No domains match your filters.'
                : 'No domains have been added yet.',
            )
          }}
        </p></template
      >
    </v-data-table>

    <v-dialog
      :model-value="!!edit"
      :persistent="busy"
      max-width="560"
      aria-labelledby="design-edit-domain-title"
      @update:model-value="!$event && (edit = null)"
    >
      <v-card
        ><v-card-title tag="h2" id="design-edit-domain-title">{{ t('Edit domain') }}</v-card-title
        ><v-card-text>
          <p class="design-muted">
            {{ t('Update the domain name in this list. Changing a domain resets its tags.') }}
          </p>
          <form id="design-edit-domain-form" @submit.prevent="saveDomain">
            <v-text-field
              v-model="domainName"
              :label="t('Domain name')"
              autofocus
              :disabled="busy"
              :error-messages="editError"
            />
          </form> </v-card-text
        ><v-card-actions
          ><v-btn variant="text" :disabled="busy" @click="edit = null">{{ t('Cancel') }}</v-btn
          ><v-btn
            color="primary"
            variant="flat"
            type="submit"
            form="design-edit-domain-form"
            :disabled="!domainName.trim()"
            :loading="busy"
            >{{ t('Save domain') }}</v-btn
          ></v-card-actions
        ></v-card
      >
    </v-dialog>
    <v-dialog
      :model-value="!!deleting"
      :persistent="busy"
      max-width="560"
      aria-labelledby="design-delete-domains-title"
      @update:model-value="!$event && (deleting = null)"
    >
      <v-card
        ><v-card-title tag="h2" id="design-delete-domains-title">{{
          t(deleting?.length === 1 ? 'Remove domain?' : 'Remove {count} domains?', {
            count: deleting?.length || 0,
          })
        }}</v-card-title
        ><v-card-text>
          <p>
            {{
              t('Remove {count} domains from {name}? Previously generated reports are retained.', {
                count: deleting?.length || 0,
                name: list.name,
              })
            }}
          </p>
          <v-checkbox
            v-model="skipConfirmation"
            :label="t('Skip domain deletion confirmations for this list for one hour')"
            hide-details
            :disabled="busy"
          /> </v-card-text
        ><v-card-actions
          ><v-btn variant="text" :disabled="busy" @click="deleting = null">{{ t('Cancel') }}</v-btn
          ><v-btn color="error" variant="flat" :loading="busy" @click="removeDomains">{{
            t('Remove domains')
          }}</v-btn></v-card-actions
        ></v-card
      >
    </v-dialog>
  </div>
</template>
