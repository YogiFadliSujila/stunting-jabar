import fallbackDashboard from '../data/dashboard.json'
import type { Dashboard } from './types'

export type DataProvider = 'api' | 'local'
export type DashboardPhase = 'idle' | 'refreshing' | 'live' | 'error'

export interface DashboardSourceState {
  provider: DataProvider
  phase: DashboardPhase
  lastSyncedAt: string | null
  loadId: string | null
  error: string | null
}

export interface DashboardPayload {
  dashboard: Dashboard
  source: DashboardSourceState
}

export const fallbackData = fallbackDashboard as unknown as Dashboard

export const localSource: DashboardSourceState = {
  provider: 'local',
  phase: 'idle',
  lastSyncedAt: null,
  loadId: null,
  error: null,
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

/** Validasi longgar payload agar fallback lokal/pengembangan tetap aman. */
export function validateDashboard(value: unknown): Dashboard {
  const raw = typeof value === 'string' ? JSON.parse(value) : value
  if (!isRecord(raw)) throw new Error('Payload dashboard bukan object')
  // Dukung envelope API { data, meta: { load_id, updated_at } } maupun payload langsung.
  const data = isRecord(raw.data) && isRecord(raw.data.meta) ? (raw.data as Record<string, unknown>) : raw
  const { meta, regions, records, province, quality, correlations } = data
  if (!isRecord(meta)) throw new Error('Payload dashboard tidak memiliki meta')
  if (!Array.isArray(regions) || regions.length !== 27) throw new Error('Payload regions harus 27 kab/kota')
  if (!Array.isArray(records) || records.length === 0) throw new Error('Payload dashboard tidak memiliki records')
  if (!Array.isArray(province) || province.length === 0) throw new Error('Payload dashboard tidak memiliki province')
  if (!isRecord(quality)) throw new Error('Payload dashboard tidak memiliki quality')
  if (!isRecord(correlations)) throw new Error('Payload dashboard tidak memiliki correlations')
  if (!Array.isArray(meta.selectableYears) || typeof meta.defaultYear !== 'number') {
    throw new Error('meta.selectableYears/defaultYear tidak valid')
  }
  return data as unknown as Dashboard
}

function extractEnvelopeMeta(value: unknown): { loadId: string | null; updatedAt: string | null } {
  if (!isRecord(value)) return { loadId: null, updatedAt: null }
  const meta = isRecord(value.meta) ? value.meta : null
  if (!meta) return { loadId: null, updatedAt: null }
  const loadId = typeof meta.load_id === 'string' ? meta.load_id : typeof meta.loadId === 'string' ? meta.loadId : null
  const updatedAt =
    typeof meta.updated_at === 'string' ? meta.updated_at : typeof meta.updatedAt === 'string' ? meta.updatedAt : null
  return { loadId, updatedAt }
}

async function fetchJsonWithTimeout(url: string, timeoutMs: number): Promise<unknown> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
      cache: 'no-store',
    })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    return await response.json()
  } finally {
    window.clearTimeout(timer)
  }
}

async function fetchLocalSnapshot(fallbackError?: unknown): Promise<DashboardPayload> {
  try {
    const url = `${import.meta.env.BASE_URL}data/dashboard.json`
    const raw = await fetchJsonWithTimeout(url, 6000)
    const dashboard = validateDashboard(raw)
    return {
      dashboard,
      source: {
        provider: 'local',
        phase: 'idle',
        lastSyncedAt: new Date().toISOString(),
        loadId: null,
        error: null,
      },
    }
  } catch (localError) {
    const message = fallbackError instanceof Error ? fallbackError.message : 'API tidak tersedia'
    return {
      dashboard: fallbackData,
      source: {
        provider: 'local',
        phase: 'error',
        lastSyncedAt: null,
        loadId: null,
        error: `API: ${message}; snapshot lokal: ${localError instanceof Error ? localError.message : 'gagal dimuat'}`,
      },
    }
  }
}

/**
 * Produksi: coba API Python di /api/v1/dashboard (rewrite Vercel), lalu fallback
 * ke snapshot JSON publik bila API gagal.
 * Pengembangan: default langsung snapshot lokal (tanpa request API yang gagal);
 * set VITE_USE_API=true saat menjalankan `npm run dev` bersama uvicorn :8000.
 */
export async function fetchDashboard(): Promise<DashboardPayload> {
  const tryApi = import.meta.env.PROD || import.meta.env.VITE_USE_API === 'true'
  if (!tryApi) return fetchLocalSnapshot()

  try {
    const raw = await fetchJsonWithTimeout('/api/v1/dashboard', 6000)
    const envelope = extractEnvelopeMeta(raw)
    const dashboard = validateDashboard(raw)
    return {
      dashboard,
      source: {
        provider: 'api',
        phase: 'live',
        lastSyncedAt: envelope.updatedAt ?? new Date().toISOString(),
        loadId: envelope.loadId,
        error: null,
      },
    }
  } catch (apiError) {
    return fetchLocalSnapshot(apiError)
  }
}
