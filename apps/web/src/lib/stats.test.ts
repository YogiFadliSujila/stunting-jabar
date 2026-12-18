import { describe, expect, it } from 'vitest'
import { correlationPValue, median, quantile, spearman } from './stats'
import dashboardJson from '../data/dashboard.json'
import type { Dashboard } from './types'

const dashboard = dashboardJson as unknown as Dashboard

describe('statistik dasar', () => {
  it('menghitung median dan kuantil dengan data kosong', () => {
    expect(median([1, 2, 3, 4])).toBe(2.5)
    expect(quantile([1, 2, 3, 4], 0.25)).toBeCloseTo(1.75)
    expect(median([null, undefined])).toBeNull()
  })

  it('p-value korelasi mendekati nilai scipy', () => {
    // rho = 0.216475, n = 153 -> p dua sisi ~ 0.007196
    const p = correlationPValue(0.216475, 153)
    expect(p).toBeGreaterThan(0.006)
    expect(p).toBeLessThan(0.0085)
  })

  it('Spearman BBLR vs prevalensi stunting 2019-2024 sama dengan hasil Python', () => {
    const rows = dashboard.records.filter(
      (record) => record.year >= 2019 && record.year <= 2024 && record.bblr !== null && record.stuntingPrevalence !== null,
    )
    const result = spearman(
      rows.map((record) => record.bblr),
      rows.map((record) => record.stuntingPrevalence),
    )
    expect(result.n).toBe(153)
    expect(result.rho).toBeCloseTo(0.2165, 3)
    expect(result.p).toBeCloseTo(0.0072, 3)
  })

  it('korelasi BBLR 2022-2024 menguat sesuai analisis EDA', () => {
    const rows = dashboard.records.filter(
      (record) => record.year >= 2022 && record.year <= 2024 && record.bblr !== null && record.stuntingPrevalence !== null,
    )
    const result = spearman(
      rows.map((record) => record.bblr),
      rows.map((record) => record.stuntingPrevalence),
    )
    expect(result.n).toBe(73)
    expect(result.rho).toBeCloseTo(0.3484, 3)
    expect(result.p).toBeCloseTo(0.0025, 3)
  })
})
