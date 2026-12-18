import dashboardJson from '../data/dashboard.json'
import type { Dashboard } from './types'
import { isSupabaseConfigured, supabase } from './supabase'

export const fallbackDashboard = dashboardJson as unknown as Dashboard

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

/**
 * Supabase RPC mengembalikan JSON yang sudah mengikuti tipe Dashboard.
 * Validasi ini menjaga agar fallback lokal dipakai jika payload rusak.
 */
export function validateDashboard(value: unknown): Dashboard {
  const data = typeof value === 'string' ? JSON.parse(value) : value
  if (!isRecord(data)) throw new Error('Payload dashboard bukan object')

  const { meta, regions, records, province, quality } = data
  if (!isRecord(meta)) throw new Error('Payload dashboard tidak memiliki meta')
  if (!Array.isArray(regions) || regions.length === 0) throw new Error('Payload dashboard tidak memiliki regions')
  if (!Array.isArray(records) || records.length === 0) throw new Error('Payload dashboard tidak memiliki records')
  if (!Array.isArray(province) || province.length === 0) throw new Error('Payload dashboard tidak memiliki province')
  if (!isRecord(quality)) throw new Error('Payload dashboard tidak memiliki quality')

  if (!Array.isArray(meta.years) || meta.years.length === 0) throw new Error('meta.years tidak valid')
  if (!Array.isArray(meta.selectableYears)) throw new Error('meta.selectableYears tidak valid')
  if (typeof meta.defaultYear !== 'number') throw new Error('meta.defaultYear tidak valid')
  if (typeof meta.regionCount !== 'number') throw new Error('meta.regionCount tidak valid')

  const regionCodes = new Set<string>()
  for (const region of regions) {
    if (!isRecord(region) || typeof region.code !== 'string' || typeof region.name !== 'string') {
      throw new Error('Format region tidak valid')
    }
    if (regionCodes.has(region.code)) throw new Error(`Region duplikat: ${region.code}`)
    regionCodes.add(region.code)
  }

  if (meta.regionCount !== regions.length) {
    throw new Error(`meta.regionCount (${meta.regionCount}) tidak sama dengan jumlah regions (${regions.length})`)
  }

  const recordKeys = new Set<string>()
  for (const record of records) {
    if (!isRecord(record) || typeof record.code !== 'string' || typeof record.year !== 'number') {
      throw new Error('Format record tidak valid')
    }
    if (!regionCodes.has(record.code)) throw new Error(`Record memakai region tidak dikenal: ${record.code}`)
    const key = `${record.code}|${record.year}`
    if (recordKeys.has(key)) throw new Error(`Record duplikat: ${key}`)
    recordKeys.add(key)
  }

  if (!Array.isArray(quality.datasets) || !Array.isArray(quality.flags) || !Array.isArray(quality.yearNotes)) {
    throw new Error('Format quality report tidak valid')
  }

  return data as unknown as Dashboard
}

export async function fetchRemoteDashboard(): Promise<Dashboard> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase belum dikonfigurasi')
  }
  const { data, error } = await supabase.rpc('get_dashboard')
  if (error) throw new Error(error.message)
  return validateDashboard(data)
}

export type RealtimeStatus = 'SUBSCRIBED' | 'CHANNEL_ERROR' | 'TIMED_OUT' | 'CLOSED'

export function subscribeToDashboard(
  onPublished: () => void,
  onStatus?: (status: RealtimeStatus) => void,
): () => void {
  const client = supabase
  if (!isSupabaseConfigured || !client) return () => {}

  const channel = client
    .channel(`dashboard-live-${Date.now()}-${Math.random().toString(36).slice(2)}`)
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'data_events' },
      () => onPublished(),
    )
    .subscribe((status) => onStatus?.(status as RealtimeStatus))

  return () => {
    void client.removeChannel(channel)
  }
}
