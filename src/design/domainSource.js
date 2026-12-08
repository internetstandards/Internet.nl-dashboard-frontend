import http from '@/httpclient'
import { ref } from 'vue'

export const isDomainBatch = (value) => value?.id != null && typeof value.status === 'string'

export const frequencies = [
  { title: 'Manual scans only', value: 'disabled' },
  { title: 'Twice a month', value: 'twice per month' },
  { title: 'Every month', value: 'every 1st day of the month' },
  { title: 'Every quarter', value: 'at the start of every quarter' },
  { title: 'Every six months', value: 'every half year' },
]
export const scanTypes = [
  { title: 'Website', value: 'web' },
  { title: 'Email', value: 'mail' },
  { title: 'Website & email', value: 'all' },
]
export const scanTypeLabel = (type) => scanTypes.find((item) => item.value === type)?.title || type
export const frequencyLabel = (value) =>
  frequencies.find((item) => item.value === value)?.title || value
export const newList = () => ({
  id: -1,
  name: '',
  scan_type: 'web',
  enable_scans: true,
  automated_scan_frequency: 'disabled',
  scheduled_next_scan: null,
  automatically_share_new_reports: false,
  default_public_share_code_for_new_reports: '',
  enable_report_sharing_page: false,
})

export function isListScanning(list) {
  const state = String(list.last_scan_state || '').toLowerCase()
  return (
    !!state &&
    list.last_scan_finished !== true &&
    !['finished', 'cancelled'].includes(state) &&
    !state.startsWith('error') &&
    !state.endsWith('_error')
  )
}

export function createDomainSource() {
  const supportsBatchImports = ref(null)
  let probe
  async function batches(listId = null) {
    if (supportsBatchImports.value === false) return []
    try {
      const response = await http.get('/api/v1/urllists/domain-batches', {
        params: { urllistId: listId || undefined, pendingOnly: listId ? true : undefined },
      })
      supportsBatchImports.value = true
      return response.data
    } catch (error) {
      if (![404, 405].includes(error.response?.status)) throw error
      supportsBatchImports.value = false
      return []
    }
  }
  return {
    supportsBatchImports,
    batches,
    async ensureBatchSupport() {
      if (supportsBatchImports.value != null) return supportsBatchImports.value
      if (!probe)
        probe = batches()
          .then(() => supportsBatchImports.value)
          .finally(() => {
            probe = null
          })
      return probe
    },
    async lists({ signal } = {}) {
      return (await http.get('/api/v1/urllists', { signal })).data
    },
    async saveList(list, creating = false) {
      return (
        await http[creating ? 'post' : 'put'](
          creating ? '/api/v1/urllists' : `/api/v1/urllists/${list.id}`,
          list,
        )
      ).data
    },
    async deleteList(id) {
      return http.delete(`/api/v1/urllists/${id}`)
    },
    async domains(id) {
      return (await http.get(`/api/v1/urllists/${id}/urls`)).data.urls
    },
    async renameDomain(listId, id, value) {
      return http.put(`/api/v1/urllists/${listId}/urls/${id}`, { new_url_string: value })
    },
    async deleteDomains(listId, ids) {
      for (const id of ids) await http.delete(`/api/v1/urllists/${listId}/urls/${id}`)
    },
    async tags(listId, ids, tag, remove = false) {
      if (!remove) return http.post(`/api/v1/urllists/${listId}/urls/tags`, { url_ids: ids, tag })
      for (const id of ids)
        await http.delete(`/api/v1/urllists/${listId}/urls/${id}/tags/${encodeURIComponent(tag)}`)
    },
    async addDomains(listId, text) {
      return (await http.post(`/api/v1/urllists/${listId}/urls`, { raw_urls: text })).data
    },
    async upload(listId, file, progress) {
      const payload = new FormData()
      payload.append('file', file)
      return (
        await http.post(
          listId
            ? `/api/v1/urllists/${listId}/spreadsheets`
            : '/api/v1/urllists/import-spreadsheets',
          payload,
          {
            onUploadProgress: (event) =>
              progress?.(event.total ? Math.round((100 * event.loaded) / event.total) : 0),
          },
        )
      ).data
    },
    async batch(id) {
      return (await http.get(`/api/v1/urllists/domain-batches/${id}`)).data
    },
    async rejections(id) {
      return (await http.get(`/api/v1/urllists/domain-batches/${id}/rejections`)).data
    },
    async batchAction(id, operation, payload = {}) {
      return operation === 'cancel'
        ? http.delete(`/api/v1/urllists/domain-batches/${id}`)
        : (await http.post(`/api/v1/urllists/domain-batches/${id}/${operation}`, payload)).data
    },
    async suggestions(id, name, period = 120) {
      return (
        await http.get(`/api/v1/urllists/${id}/url-suggestions`, {
          params: { domain: name, period },
        })
      ).data
    },
    async discoverWww(id) {
      return (await http.post(`/api/v1/urllists/${id}/www-subdomain-discovery`)).data
    },
    async scan(id) {
      return (await http.post(`/api/v1/urllists/${id}/scans`)).data
    },
    async scanStatus(id) {
      return (await http.get(`/api/v1/urllists/${id}/scans`)).data
    },
    async download(id, name) {
      return {
        blob: (
          await http.post(`/api/v1/urllists/${id}/spreadsheets/xlsx`, {}, { responseType: 'blob' })
        ).data,
        filename: `${name}.xlsx`,
      }
    },
  }
}
