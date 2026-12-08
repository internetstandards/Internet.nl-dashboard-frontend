import { computed, watch } from 'vue'
import { QueryClient, useQuery, useQueryClient } from '@tanstack/vue-query'
import { dashboardStore } from '@/dashboardStore'
import { isListScanning } from './domainSource'

export const designQueryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: (count, error) => ![401, 403, 404].includes(error?.response?.status) && count < 1,
    },
  },
})
export const domainListsKey = (accountId) => ['design', 'accounts', accountId, 'domain-lists']

export function useDomainLists(source) {
  const dashboard = dashboardStore()
  const client = useQueryClient()
  const key = computed(() => domainListsKey(dashboard.user.account_id))
  const query = useQuery({
    queryKey: key,
    enabled: computed(() => dashboard.user.is_authenticated && dashboard.user.account_id != null),
    queryFn: ({ signal }) => source.lists({ signal }),
    refetchInterval: (query) => (query.state.data?.lists.some(isListScanning) ? 5000 : 60_000),
  })
  const refresh = () => client.invalidateQueries({ queryKey: key.value, exact: true })
  function remove(id) {
    client.setQueryData(key.value, (data) =>
      data ? { ...data, lists: data.lists.filter((list) => list.id !== id) } : data,
    )
    return refresh()
  }
  return { ...query, refresh, remove }
}

export function bindQuerySession(dashboard) {
  return watch(
    () => dashboard.user.account_id,
    (current, previous) => {
      if (previous != null && previous !== current) {
        const key = ['design', 'accounts', previous]
        designQueryClient
          .cancelQueries({ queryKey: key })
          .then(() => designQueryClient.removeQueries({ queryKey: key }))
      }
    },
  )
}
