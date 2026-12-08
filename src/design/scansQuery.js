import { computed } from 'vue'
import { useAccountQuery } from './workspaceQueries'
import { scanPresentation } from './scanPresentation'

export function useScans() {
  const query = useAccountQuery('scans', '/api/v1/scans', {
    refetchInterval: (query) =>
      query.state.data?.some((scan) => scanPresentation(scan).active) ? 5000 : 30000,
  })
  const runningCount = computed(
    () =>
      (query.data.value || []).filter((scan) => {
        const state = scanPresentation(scan)
        return state.active && !state.error
      }).length,
  )
  return { ...query, runningCount }
}
