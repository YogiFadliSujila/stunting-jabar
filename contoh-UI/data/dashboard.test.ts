import { describe, expect, it } from 'vitest'
import dashboardJson from './dashboard.json'
import { filterRecords } from '../lib/metrics'
import type { Dashboard } from '../lib/types'

const dashboard = dashboardJson as unknown as Dashboard

describe('integritas dashboard', () => {
  it('memuat 27 wilayah dengan 18 kabupaten dan 9 kota', () => {
    expect(dashboard.regions).toHaveLength(27)
    expect(dashboard.regions.filter((region) => region.type === 'kabupaten')).toHaveLength(18)
    expect(dashboard.regions.filter((region) => region.type === 'kota')).toHaveLength(9)
  })

  it('tidak memiliki duplikat kode-tahun', () => {
    const keys = dashboard.records.map((record) => `${record.code}|${record.year}`)
    expect(new Set(keys).size).toBe(keys.length)
    expect(dashboard.records).toHaveLength(27 * 12)
  })

  it('tidak tersedia prevalensi survei pada 2020', () => {
    expect(dashboard.records.filter((record) => record.year === 2020 && record.surveyPrevalence !== null)).toHaveLength(0)
  })

  it('memiliki 27 nilai survei pada 2023 dan 17 wilayah di atas 20%', () => {
    const records = dashboard.records.filter(
      (record) => record.year === 2023 && record.surveyPrevalence !== null,
    )
    expect(records).toHaveLength(27)
    expect(records.filter((record) => (record.surveyPrevalence ?? 0) >= 20)).toHaveLength(17)
  })

  it('menghitung rasio pencatatan Jabar 2023 sekitar 21%', () => {
    const province = dashboard.province.find((row) => row.year === 2023)
    expect(province?.recordingRatio).toBeGreaterThan(0.2)
    expect(province?.recordingRatio).toBeLessThan(0.22)
  })

  it('memfilter wilayah berdasarkan pilihan eksplisit', () => {
    expect(filterRecords(dashboard, 2023, 'all', new Set(['3201']))).toHaveLength(1)
    expect(filterRecords(dashboard, 2023, 'all', new Set())).toHaveLength(0)
    const allCodes = new Set(dashboard.regions.map((region) => region.code))
    expect(filterRecords(dashboard, 2023, 'all', allCodes)).toHaveLength(27)
  })

  it('menandai denominator ekstrem dan nilai yang tidak valid', () => {
    const flags = new Set(dashboard.quality.flags.map((flag) => flag.code))
    expect(flags.has('timbang_outlier')).toBe(true)
    expect(flags.has('posyandu_invalid')).toBe(true)
    expect(flags.has('anc_drop_invalid')).toBe(true)
  })
})
