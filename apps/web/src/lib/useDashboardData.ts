import { useQuery } from '@tanstack/react-query'
import { fetchDashboard, fallbackData, localSource, type DashboardPayload, type DashboardSourceState } from './dashboardSource'

const INITIAL_PAYLOAD: DashboardPayload = {
  dashboard: fallbackData,
  source: localSource,
}

export function useDashboardData(): {
  dashboard: DashboardPayload['dashboard']
  source: DashboardSourceState
  isFetching: boolean
  refresh: () => void
} {
  const query = useQuery({
    queryKey: ['dashboard'],
    queryFn: fetchDashboard,
    initialData: INITIAL_PAYLOAD,
    // Anggap snapshot bundel langsung basi agar API selalu dicek di latar belakang.
    initialDataUpdatedAt: 0,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    refetchOnWindowFocus: false,
    retry: 0,
  })
  const payload = query.data ?? INITIAL_PAYLOAD
  return {
    dashboard: payload.dashboard,
    source: {
      ...payload.source,
      phase: query.isFetching ? 'refreshing' : payload.source.phase,
    },
    isFetching: query.isFetching,
    refresh: () => {
      void query.refetch()
    },
  }
}
