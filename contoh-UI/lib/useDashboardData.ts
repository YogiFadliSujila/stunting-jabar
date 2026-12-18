import { useCallback, useEffect, useRef, useState } from 'react'
import {
  fallbackDashboard,
  fetchRemoteDashboard,
  subscribeToDashboard,
  type RealtimeStatus,
} from './dashboardSource'
import { isSupabaseConfigured } from './supabase'
import type { Dashboard } from './types'

export type DashboardPhase = 'idle' | 'connecting' | 'live' | 'refreshing' | 'error'
export type DashboardRealtime = 'off' | 'connecting' | 'subscribed' | 'error'

export interface DashboardSourceState {
  provider: 'local' | 'supabase'
  phase: DashboardPhase
  realtime: DashboardRealtime
  lastSyncedAt: string | null
  error: string | null
}

const initialSource: DashboardSourceState = {
  provider: 'local',
  phase: isSupabaseConfigured ? 'connecting' : 'idle',
  realtime: isSupabaseConfigured ? 'connecting' : 'off',
  lastSyncedAt: null,
  error: null,
}

function realtimeFromStatus(status: RealtimeStatus): DashboardRealtime {
  if (status === 'SUBSCRIBED') return 'subscribed'
  if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') return 'error'
  if (status === 'CLOSED') return 'off'
  return 'connecting'
}

export function useDashboardData() {
  const [dashboard, setDashboard] = useState<Dashboard>(fallbackDashboard)
  const [source, setSource] = useState<DashboardSourceState>(initialSource)
  const mountedRef = useRef(false)
  const inFlightRef = useRef(false)
  const queuedRef = useRef(false)
  const requestIdRef = useRef(0)
  const liveRef = useRef(false)

  const refresh = useCallback(async () => {
    if (!isSupabaseConfigured) return
    if (inFlightRef.current) {
      queuedRef.current = true
      return
    }

    inFlightRef.current = true
    const requestId = ++requestIdRef.current
    setSource((previous) => ({
      ...previous,
      phase: liveRef.current ? 'refreshing' : 'connecting',
      error: null,
    }))

    try {
      const next = await fetchRemoteDashboard()
      if (!mountedRef.current || requestId !== requestIdRef.current) return
      liveRef.current = true
      setDashboard(next)
      setSource((previous) => ({
        ...previous,
        provider: 'supabase',
        phase: 'live',
        lastSyncedAt: new Date().toISOString(),
        error: null,
      }))
    } catch (error) {
      if (!mountedRef.current || requestId !== requestIdRef.current) return
      const message = error instanceof Error ? error.message : 'Gagal mengambil data Supabase'
      setSource((previous) => ({
        ...previous,
        phase: liveRef.current ? 'live' : 'error',
        error: message,
      }))
    } finally {
      if (requestId === requestIdRef.current) {
        inFlightRef.current = false
        if (queuedRef.current) {
          queuedRef.current = false
          void refresh()
        }
      }
    }
  }, [])

  useEffect(() => {
    mountedRef.current = true

    if (!isSupabaseConfigured) {
      setSource((previous) => ({
        ...previous,
        provider: 'local',
        phase: 'idle',
        realtime: 'off',
      }))
      return () => {
        mountedRef.current = false
      }
    }

    const unsubscribe = subscribeToDashboard(
      () => {
        void refresh()
      },
      (status) => {
        if (!mountedRef.current) return
        setSource((previous) => ({
          ...previous,
          realtime: realtimeFromStatus(status),
        }))
      },
    )

    void refresh()

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') void refresh()
    }
    const handleOnline = () => {
      void refresh()
    }

    document.addEventListener('visibilitychange', handleVisibility)
    window.addEventListener('online', handleOnline)

    return () => {
      mountedRef.current = false
      inFlightRef.current = false
      unsubscribe()
      document.removeEventListener('visibilitychange', handleVisibility)
      window.removeEventListener('online', handleOnline)
    }
  }, [refresh])

  return { dashboard, source, refresh }
}
