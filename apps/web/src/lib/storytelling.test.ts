import { describe, expect, it } from 'vitest'
import dashboardJson from '../data/dashboard.json'
import type { Dashboard } from './types'
import { kpiSummary, regionSnapshot, yearRecords } from './metrics'
import {
  insight2025,
  insightCorrelation,
  insightHeatmap,
  insightMap,
  insightQuality,
  insightQuadrant,
  insightRanking,
  insightScatter,
  insightTrend,
  regionNarrative,
} from './storytelling'

const dashboard = dashboardJson as unknown as Dashboard

describe('narasi KPI dan tren', () => {
  it('KPI 2024 menghitung median, total, prioritas, dan jumlah posyandu aktif', () => {
    const kpi = kpiSummary(dashboard, 2024)
    expect(kpi.scopeCount).toBe(27)
    expect(kpi.medianPrevalence).toBeCloseTo(3.58, 2)
    expect(kpi.prevalenceDelta).toBeCloseTo(0.18, 2)
    expect(kpi.previousMedianPrevalence).toBeCloseTo(3.4, 2)
    expect(kpi.totalCount).toBe(152048)
    expect(kpi.countDeltaPct).toBeCloseTo(14.64, 1)
    expect(kpi.priorityCount).toBe(10)
    expect(kpi.posyanduAktifTotal).toBe(52226)
    expect(kpi.previousPosyanduAktifTotal).toBe(49252)
    expect(kpi.posyanduAktifDelta).toBe(2974)
    expect(kpi.validPosyanduCount).toBe(27)
  })

  it('KPI mengikuti filter tipe wilayah Kota', () => {
    const allCodes = new Set(dashboard.regions.map((region) => region.code))
    const kpi = kpiSummary(dashboard, 2024, 'kota', allCodes)
    expect(kpi.scopeCount).toBe(9)
    expect(kpi.medianPrevalence).toBeCloseTo(5.85, 2)
    expect(kpi.prevalenceDelta).toBeCloseTo(0.86, 2)
    expect(kpi.totalCount).toBe(28894)
    expect(kpi.previousTotalCount).toBe(22263)
    expect(kpi.priorityCount).toBe(2)
    expect(kpi.posyanduAktifTotal).toBe(7836)
    expect(kpi.previousPosyanduAktifTotal).toBe(7613)
    expect(kpi.posyanduAktifDelta).toBe(223)
  })

  it('KPI mengikuti filter checkbox satu wilayah dan kosong', () => {
    const single = kpiSummary(dashboard, 2024, 'all', new Set(['3278']))
    expect(single.scopeCount).toBe(1)
    expect(single.medianPrevalence).toBeCloseTo(17.08, 2)
    expect(single.totalCount).toBe(7190)
    expect(single.priorityCount).toBe(1)
    expect(single.posyanduAktifTotal).toBe(913)

    const empty = kpiSummary(dashboard, 2024, 'all', new Set())
    expect(empty.scopeCount).toBe(0)
    expect(empty.medianPrevalence).toBeNull()
    expect(empty.totalCount).toBeNull()
    expect(empty.priorityCount).toBeNull()
    expect(empty.posyanduAktifTotal).toBeNull()
  })

  it('insight tren jumlah mengikuti filter wilayah', () => {
    const allCodes = new Set(dashboard.regions.map((region) => region.code))
    const result = insightTrend(dashboard, 2024, 'count', 'kota', allCodes)
    expect(result.body).toContain('28.894')
    expect(result.body).toContain('9 wilayah terfilter')
    expect(result.body).toContain('2015–2024')
    expect(result.body).not.toContain('2025')
  })

  it('narasi tren prevalensi menyebut titik terendah 2023 dan kenaikan 2024', () => {
    const result = insightTrend(dashboard, 2024, 'prevalence')
    expect(result.body).toContain('3,58%')
    expect(result.body).toContain('3,40%')
    expect(result.body).toContain('2023')
    expect(result.tone).toBe('warning')
  })

  it('narasi tren jumlah memakai panel lengkap 2015–2024 tanpa 2014/2025', () => {
    const result = insightTrend(dashboard, 2024, 'count')
    expect(result.body).toContain('152.048')
    expect(result.body).toContain('Sepanjang 2015–2024')
    expect(result.body).toContain('336.139')
    expect(result.body).toContain('2016')
    expect(result.body).toContain('132.625')
    expect(result.body).toContain('2023')
    expect(result.body).not.toContain('2014')
    expect(result.body).not.toContain('2025')
    expect(result.body).not.toContain('terpisah')
  })
})

describe('narasi peta, peringkat, dan prioritas', () => {
  it('peta prevalensi menyebut tiga daerah tertinggi', () => {
    const records = yearRecords(dashboard, 2024)
    const result = insightMap(dashboard, 2024, 'prevalence', records)
    expect(result.body).toContain('Kota Tasikmalaya')
    expect(result.body).toContain('Kota Cirebon')
    expect(result.body).toContain('Kab. Garut')
    expect(result.body).toContain('median provinsi')
    expect(result.tone).toBe('warning')
  })

  it('peta jumlah menyebut pangsa lima daerah terbesar', () => {
    const records = yearRecords(dashboard, 2024)
    const result = insightMap(dashboard, 2024, 'count', records)
    expect(result.body).toContain('52,1%')
    expect(result.body).toContain('Kab. Garut')
    expect(result.body).toContain('152.048')
  })

  it('peta prioritas menghitung 10 daerah dan menyoroti beban Garut', () => {
    const records = yearRecords(dashboard, 2024)
    const result = insightMap(dashboard, 2024, 'priority', records)
    expect(result.body).toContain('10 dari 27')
    expect(result.body).toContain('Kab. Garut')
    expect(result.body).toContain('21.806')
    expect(result.tone).toBe('critical')
  })

  it('peta perubahan merespons tahun 2019 tanpa pembanding', () => {
    const records = yearRecords(dashboard, 2019)
    const result = insightMap(dashboard, 2019, 'change', records)
    expect(result.body.toLowerCase()).toContain('tidak ada tahun pembanding')
  })

  it('narasi peringkat & kuadran memuat nama dan angka kunci', () => {
    const records = yearRecords(dashboard, 2024)
    expect(insightRanking(dashboard, 2024, 'prevalence', records).body).toContain('Kota Tasikmalaya')
    const quad = insightQuadrant(dashboard, 2024, records)
    expect(quad.body).toContain('10 daerah')
    expect(quad.headline).toContain('10 dari 27')
  })
})

describe('narasi determinan dan kualitas', () => {
  it('scatter BBLR pooled menghasilkan rho dan p yang sama dengan kanal Python', () => {
    const records = dashboard.records.filter((record) => record.year >= 2019 && record.year <= 2024)
    const result = insightScatter(dashboard, 2024, 'bblr', records, 'pooled')
    expect(result.body).toContain('0,22')
    expect(result.body).toContain('p = 0,007')
    expect(result.body).toContain('n = 153')
    expect(result.body).toContain('bukan sebab-akibat')
  })

  it('scatter ASI eksklusif menyatakan tidak ada asosiasi berarti', () => {
    const records = dashboard.records.filter((record) => record.year >= 2019 && record.year <= 2024)
    const result = insightScatter(dashboard, 2024, 'asi', records, 'pooled')
    expect(result.body).toContain('tidak menunjukkan asosiasi berarti')
    expect(result.body).toContain('−0,04')
  })

  it('korelasi utama menyebut BBLR, BB/U, dan tenaga gizi yang melemah', () => {
    const result = insightCorrelation(dashboard, 'pooled')
    expect(result.body).toContain('BBLR')
    expect(result.body).toContain('Balita kurang gizi BB/U')
    expect(result.body).toContain('Tenaga kesehatan gizi')
    expect(result.body).toContain('2022–2024')
  })

  it('heatmap menemukan tiga daerah lemah pada ≥3 indikator', () => {
    const codes = new Set(dashboard.regions.map((region) => region.code))
    const result = insightHeatmap(dashboard, 2024, codes)
    expect(result.headline).toContain('3 daerah')
    expect(result.body).toContain('Kab. Sukabumi')
    expect(result.body).toContain('BBLR')
    expect(result.body).toContain('9 daerah')
  })

  it('insight kualitas 2024 menyebut BBLR 26/27', () => {
    const result = insightQuality(dashboard, 2024)
    expect(result.body).toContain('BBLR (26/27)')
  })

  it('insight 2025 menyebut sanitasi 100%, posyandu turun 81,6%, 26 daerah naik', () => {
    const result = insight2025(dashboard)
    expect(result.body).toContain('100,0%')
    expect(result.body).toContain('81,6%')
    expect(result.body).toContain('26 dari 27')
    expect(result.tone).toBe('critical')
  })
})

describe('profil daerah', () => {
  it('Kota Tasikmalaya 2024: prioritas dengan sanitasi sebagai kelemahan utama', () => {
    const snapshot = regionSnapshot(dashboard, '3278', 2024)
    expect(snapshot?.rank).toBe(1)
    expect(snapshot?.record.stuntingPrevalence).toBeCloseTo(17.08, 2)
    const narrative = regionNarrative(dashboard, '3278', 2024)
    expect(narrative.quadrant).toBe('priority')
    expect(narrative.gaps[0].key).toBe('sanitasi')
    expect(narrative.recommendations.join(' ')).toContain('kuadran prioritas')
  })

  it('Kota Cimahi 2024 berada di luar kuadran prioritas', () => {
    const narrative = regionNarrative(dashboard, '3277', 2024)
    expect(narrative.quadrant).not.toBe('priority')
  })
})
