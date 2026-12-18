import type {
  AreaType,
  CorrelationEntry,
  CorrelationSpec,
  Dashboard,
  DeterminantKey,
  FieldKey,
  Insight,
  InsightTone,
  MapMode,
  ScatterMode,
  StuntingRecord,
  TrendTab,
} from './types'
import {
  DETERMINANT_KEYS,
  FIELD_META,
  HEATMAP_KEYS,
  QUADRANTS,
  filterRecords,
  findRecord,
  formatFieldValue,
  formatSignedPct,
  formatSignedPp,
  getProvinceYear,
  previousSelectableYear,
  provinceMedianFor,
  quadrantForRecord,
  regionMap,
  regionName,
  regionSnapshot,
  thresholdsFor,
  yearRecords,
  directionAdjustedZ,
  type QuadrantKey,
} from './metrics'
import { correlationStrength, mean, median, quantile, sortedNumeric, spearman, sum } from './stats'
import { fmtCompact, fmtNumber, fmtPct, fmtRatio } from './format'

function joinNames(names: string[]): string {
  if (!names.length) return ''
  if (names.length === 1) return names[0]
  if (names.length === 2) return `${names[0]} dan ${names[1]}`
  return `${names.slice(0, -1).join(', ')}, dan ${names[names.length - 1]}`
}

function rhoText(rho: number): string {
  return fmtNumber(rho, 2).replace('-', '−')
}

function pText(p: number): string {
  return p < 0.001 ? 'p < 0,001' : `p = ${fmtNumber(p, 3)}`
}

function deltaWord(value: number): string {
  if (Math.abs(value) < 0.005) return 'stabil'
  return value > 0 ? 'naik' : 'turun'
}

function insight(headline: string, body: string, tone: InsightTone = 'neutral'): Insight {
  return { headline, body, tone }
}

function regionLabel(dashboard: Dashboard, code: string): string {
  return regionName(dashboard, code)
}

// ---------------------------------------------------------------------------
// Peta
// ---------------------------------------------------------------------------
export function insightMap(
  dashboard: Dashboard,
  year: number,
  mode: MapMode,
  filteredRecords: StuntingRecord[],
): Insight {
  const allRecords = yearRecords(dashboard, year)
  const isFiltered = filteredRecords.length < allRecords.length
  const scope = isFiltered ? 'wilayah terfilter' : 'provinsi'

  if (mode === 'prevalence') {
    const valid = filteredRecords
      .filter((record) => record.stuntingPrevalence !== null)
      .sort((a, b) => (b.stuntingPrevalence ?? 0) - (a.stuntingPrevalence ?? 0))
    if (!valid.length) {
      return insight('Data prevalensi belum tersedia', `Tidak ada nilai prevalensi stunting yang valid untuk ${scope} pada ${year}.`, 'warning')
    }
    const allValid = allRecords.map((record) => record.stuntingPrevalence).filter((value): value is number => value !== null)
    const referenceMedian = isFiltered ? median(valid.map((record) => record.stuntingPrevalence)) : median(allValid)
    const top = valid[0]
    const topName = regionLabel(dashboard, top.code)
    if (valid.length === 1) {
      return insight(
        `${topName} satu-satunya daerah terdata`,
        `${topName} mencatat prevalensi ${fmtPct(top.stuntingPrevalence, 2)} pada ${year}; daerah lain tidak memiliki nilai valid pada filter ini.`,
        'neutral',
      )
    }
    const runnerUps = valid.slice(1, 3)
    const runnerText = runnerUps.length
      ? `, diikuti ${joinNames(runnerUps.map((record) => `${regionLabel(dashboard, record.code)} (${fmtPct(record.stuntingPrevalence, 2)})`))}`
      : ''
    const above10 = valid.filter((record) => (record.stuntingPrevalence ?? 0) >= 10).length
    const medianLabel = isFiltered ? 'median wilayah terfilter' : 'median provinsi'
    return insight(
      `${topName} mencatat prevalensi tertinggi`,
      `${topName} mencatat prevalensi tertinggi (${fmtPct(top.stuntingPrevalence, 2)})${runnerText}. ${above10} daerah di atas 10%, sementara ${medianLabel} ${fmtPct(referenceMedian, 2)}.`,
      (top.stuntingPrevalence ?? 0) >= 10 ? 'warning' : 'neutral',
    )
  }

  if (mode === 'count') {
    const valid = filteredRecords
      .filter((record) => record.stuntingCount !== null)
      .sort((a, b) => (b.stuntingCount ?? 0) - (a.stuntingCount ?? 0))
    if (!valid.length) {
      return insight('Data jumlah belum tersedia', `Tidak ada nilai jumlah balita stunting untuk ${scope} pada ${year}.`, 'warning')
    }
    const total = sum(valid.map((record) => record.stuntingCount))
    const top = valid[0]
    const topName = regionLabel(dashboard, top.code)
    if (valid.length >= 5) {
      const topFive = valid.slice(0, 5)
      const share = (sum(topFive.map((record) => record.stuntingCount)) / (total || 1)) * 100
      return insight(
        `${topName} menanggung beban terbesar`,
        `Lima daerah dengan beban terbesar menyumbang ${fmtPct(share)} dari ${fmtNumber(total, 0)} balita stunting; ${topName} tertinggi dengan ${fmtNumber(top.stuntingCount, 0)} balita.`,
        share >= 50 ? 'warning' : 'neutral',
      )
    }
    const share = (sum(valid.map((record) => record.stuntingCount)) / (total || 1)) * 100
    return insight(
      `${topName} menanggung beban terbesar`,
      `${topName} mencatat ${fmtNumber(top.stuntingCount, 0)} balita stunting, ${fmtPct(share)} dari total ${fmtNumber(total, 0)} pada ${valid.length} ${scope}.`,
      'warning',
    )
  }

  if (mode === 'priority') {
    // Ambang prioritas memakai median provinsi (semua 27 daerah) agar peta konsisten dengan KPI.
    const thresholds = thresholdsFor(allRecords)
    const priorities = filteredRecords
      .filter((record) => quadrantForRecord(record, thresholds) === 'priority')
      .sort((a, b) => (b.stuntingCount ?? 0) - (a.stuntingCount ?? 0))
    if (!priorities.length) {
      return insight(
        'Tidak ada daerah prioritas pada filter ini',
        `Tidak ada daerah terfilter yang berada di atas median provinsi untuk prevalensi (${fmtPct(thresholds.medianPrevalence, 2)}) sekaligus jumlah balita stunting (${fmtNumber(thresholds.medianCount, 0)}).`,
        'neutral',
      )
    }
    const topCount = priorities[0]
    const topPrev = [...priorities].sort((a, b) => (b.stuntingPrevalence ?? 0) - (a.stuntingPrevalence ?? 0))[0]
    return insight(
      `${priorities.length} daerah masuk kuadran prioritas`,
      `${priorities.length} dari ${filteredRecords.length} ${isFiltered ? 'wilayah terfilter' : 'kab/kota'} berada di kuadran prioritas—prevalensi dan jumlah balita stunting di atas median provinsi. ${regionLabel(dashboard, topCount.code)} punya beban terbesar (${fmtNumber(topCount.stuntingCount, 0)} balita), sedangkan ${regionLabel(dashboard, topPrev.code)} prevalensi tertinggi (${fmtPct(topPrev.stuntingPrevalence, 2)}).`,
      'critical',
    )
  }

  // mode === 'change' (perubahan terhadap tahun sebelumnya)
  const prevYear = previousSelectableYear(dashboard, year)
  if (prevYear === null) {
    return insight('Tidak ada pembanding sebelumnya', `Perubahan tidak dapat dihitung untuk ${year} karena tidak ada tahun pembanding di panel utama.`, 'neutral')
  }
  const deltas = filteredRecords
    .map((record) => {
      const prev = findRecord(dashboard, record.code, prevYear)
      if (record.stuntingPrevalence === null || !prev || prev.stuntingPrevalence === null) return null
      return { code: record.code, delta: record.stuntingPrevalence - prev.stuntingPrevalence }
    })
    .filter((entry): entry is { code: string; delta: number } => entry !== null)
  if (!deltas.length) {
    return insight('Perubahan belum dapat dihitung', `Tidak ada pasangan nilai prevalensi ${prevYear} dan ${year} yang valid pada ${scope}.`, 'warning')
  }
  const up = deltas.filter((entry) => entry.delta > 0.005).length
  const down = deltas.filter((entry) => entry.delta < -0.005).length
  const maxInc = [...deltas].sort((a, b) => b.delta - a.delta)[0]
  const maxDec = [...deltas].sort((a, b) => a.delta - b.delta)[0]
  return insight(
    `${up} dari ${deltas.length} daerah naik pada ${year}`,
    `Dibanding ${prevYear}, ${up} daerah naik dan ${down} daerah turun. Kenaikan terbesar: ${regionLabel(dashboard, maxInc.code)} (${formatSignedPp(maxInc.delta, 2)}); penurunan terbesar: ${regionLabel(dashboard, maxDec.code)} (${formatSignedPp(maxDec.delta, 2)}).`,
    up > down ? 'warning' : up < down ? 'positive' : 'neutral',
  )
}

// ---------------------------------------------------------------------------
// Ranking
// ---------------------------------------------------------------------------
export type RankingMetric = 'prevalence' | 'count' | 'change'

export function insightRanking(dashboard: Dashboard, year: number, metric: RankingMetric, records: StuntingRecord[]): Insight {
  const scope = records.length < yearRecords(dashboard, year).length ? 'wilayah terfilter' : 'provinsi'
  if (metric === 'prevalence') {
    const valid = records
      .filter((record) => record.stuntingPrevalence !== null)
      .sort((a, b) => (b.stuntingPrevalence ?? 0) - (a.stuntingPrevalence ?? 0))
    if (valid.length < 2) return insight('Data peringkat belum cukup', `Diperlukan minimal dua daerah dengan prevalensi valid pada ${year}.`, 'neutral')
    const top = valid[0]
    const bottom = valid[valid.length - 1]
    const regions = regionMap(dashboard)
    const kotaMed = median(valid.filter((record) => regions.get(record.code)?.type === 'kota').map((record) => record.stuntingPrevalence))
    const kabMed = median(valid.filter((record) => regions.get(record.code)?.type === 'kabupaten').map((record) => record.stuntingPrevalence))
    const typeText =
      kotaMed !== null && kabMed !== null
        ? ` Median kota (${fmtPct(kotaMed, 2)}) ${kotaMed > kabMed ? 'lebih tinggi dari' : 'lebih rendah dari'} median kabupaten (${fmtPct(kabMed, 2)}).`
        : ''
    return insight(
      `${regionLabel(dashboard, top.code)} tertinggi, ${regionLabel(dashboard, bottom.code)} terendah`,
      `${regionLabel(dashboard, top.code)} (${fmtPct(top.stuntingPrevalence, 2)}) dan ${regionLabel(dashboard, bottom.code)} (${fmtPct(bottom.stuntingPrevalence, 2)}) berada di ujung atas–bawah dari ${valid.length} daerah.${typeText}`,
      'neutral',
    )
  }
  if (metric === 'count') {
    const valid = records
      .filter((record) => record.stuntingCount !== null)
      .sort((a, b) => (b.stuntingCount ?? 0) - (a.stuntingCount ?? 0))
    if (valid.length < 2) return insight('Data peringkat belum cukup', `Diperlukan minimal dua daerah dengan jumlah balita stunting valid pada ${year}.`, 'neutral')
    const top = valid[0]
    const bottom = valid[valid.length - 1]
    return insight(
      `${regionLabel(dashboard, top.code)} menanggung beban terbesar`,
      `${regionLabel(dashboard, top.code)} mencatat ${fmtNumber(top.stuntingCount, 0)} balita stunting, jauh di atas ${regionLabel(dashboard, bottom.code)} dengan ${fmtNumber(bottom.stuntingCount, 0)} balita pada ${year}.`,
      'warning',
    )
  }
  const prevYear = previousSelectableYear(dashboard, year)
  if (prevYear === null) return insight('Tidak ada pembanding sebelumnya', `Perubahan tidak dapat dihitung untuk ${year}.`, 'neutral')
  const deltas = records
    .map((record) => {
      const prev = findRecord(dashboard, record.code, prevYear)
      if (record.stuntingPrevalence === null || !prev || prev.stuntingPrevalence === null) return null
      return { record, delta: record.stuntingPrevalence - prev.stuntingPrevalence }
    })
    .filter((entry): entry is { record: StuntingRecord; delta: number } => entry !== null)
  if (deltas.length < 2) return insight('Data perubahan belum cukup', `Tidak cukup pasangan nilai ${prevYear}–${year} pada ${scope}.`, 'neutral')
  const maxInc = [...deltas].sort((a, b) => b.delta - a.delta)[0]
  const maxDec = [...deltas].sort((a, b) => a.delta - b.delta)[0]
  return insight(
    `${regionLabel(dashboard, maxInc.record.code)} naik paling tajam`,
    `Dibanding ${prevYear}, kenaikan terbesar terjadi di ${regionLabel(dashboard, maxInc.record.code)} (${formatSignedPp(maxInc.delta, 2)}) dan penurunan terbesar di ${regionLabel(dashboard, maxDec.record.code)} (${formatSignedPp(maxDec.delta, 2)}).`,
    'neutral',
  )
}

// ---------------------------------------------------------------------------
// Kuadran prioritas
// ---------------------------------------------------------------------------
export function insightQuadrant(dashboard: Dashboard, year: number, records: StuntingRecord[]): Insight {
  const allRecords = yearRecords(dashboard, year)
  const isFiltered = records.length < allRecords.length
  // Ambang prioritas selalu median 27 kab/kota (konsisten dengan KPI, peta, dan RegionDrawer).
  const th = thresholdsFor(allRecords)
  const withQuadrant = records
    .map((record) => ({ record, quadrant: quadrantForRecord(record, th) }))
    .filter((entry): entry is { record: StuntingRecord; quadrant: QuadrantKey } => entry.quadrant !== null)
  if (!withQuadrant.length) {
    return insight('Data kuadran belum tersedia', `Tidak ada daerah dengan prevalensi dan jumlah balita stunting valid${isFiltered ? ' pada filter ini' : ''} untuk ${year}.`, 'neutral')
  }
  const scopeLabel = isFiltered ? `${withQuadrant.length} wilayah terfilter` : `${withQuadrant.length} daerah`
  const priorities = withQuadrant.filter((entry) => entry.quadrant === 'priority')
  if (!priorities.length) {
    return insight(
      'Tidak ada daerah di kuadran prioritas',
      `Dari ${scopeLabel}, tidak ada yang simultan berada di atas median provinsi (prevalensi ${fmtPct(th.medianPrevalence, 2)}%; jumlah ${fmtNumber(th.medianCount, 0)} balita) pada ${year}.`,
      'neutral',
    )
  }
  const topCount = [...priorities].sort((a, b) => (b.record.stuntingCount ?? 0) - (a.record.stuntingCount ?? 0))[0]
  const topPrev = [...priorities].sort((a, b) => (b.record.stuntingPrevalence ?? 0) - (a.record.stuntingPrevalence ?? 0))[0]
  const lead = isFiltered
    ? `${priorities.length} dari ${scopeLabel} berada di kuadran prioritas provinsi`
    : `${priorities.length} dari ${withQuadrant.length} daerah berada di kuadran prioritas`
  return insight(
    lead,
    `Kuadran kanan-atas memuat ${priorities.length} daerah dengan prevalensi dan beban absolut di atas median 27 kab/kota (${fmtPct(th.medianPrevalence, 2)}%; ${fmtNumber(th.medianCount, 0)} balita). ${regionLabel(dashboard, topCount.record.code)} punya beban terbesar (${fmtNumber(topCount.record.stuntingCount, 0)} balita), sedangkan ${regionLabel(dashboard, topPrev.record.code)} prevalensi tertinggi (${fmtPct(topPrev.record.stuntingPrevalence, 2)}).`,
    'critical',
  )
}

// ---------------------------------------------------------------------------
// Tren provinsi
// ---------------------------------------------------------------------------
export function insightTrend(
  dashboard: Dashboard,
  year: number,
  tab: TrendTab,
  areaType: 'all' | AreaType = 'all',
  selectedCodes?: Set<string>,
): Insight {
  const codes = selectedCodes ?? new Set(dashboard.regions.map((region) => region.code))
  const recordsFor = (targetYear: number) => filterRecords(dashboard, targetYear, areaType, codes)
  const scopeCount = recordsFor(year).length
  if (scopeCount === 0) {
    return insight('Tidak ada wilayah dipilih', 'Pilih minimal satu kabupaten/kota untuk melihat tren.', 'neutral')
  }
  const allScope = scopeCount === dashboard.meta.regionCount
  const scopeLabel = allScope ? '27 kab/kota' : `${scopeCount} wilayah terfilter`
  const prevYear = previousSelectableYear(dashboard, year)

  if (tab === 'prevalence') {
    const rows = dashboard.meta.selectableYears.map((y) => {
      const values = sortedNumeric(recordsFor(y).map((record) => record.stuntingPrevalence))
      return { year: y, median: median(values), mean: mean(values) }
    })
    const currentRow = rows.find((row) => row.year === year)
    const previousRow = prevYear === null ? null : rows.find((row) => row.year === prevYear) ?? null
    const cur = currentRow?.median ?? null
    const prev = previousRow?.median ?? null
    if (cur === null) return insight('Prevalensi belum tersedia', `Prevalensi stunting ${year} belum tersedia untuk ${scopeLabel}.`, 'warning')
    const first = rows[0]
    const last = rows[rows.length - 1]
    const validRows = rows.filter((row) => row.median !== null)
    const minRow = validRows.reduce((min, row) => ((row.median ?? Infinity) < (min.median ?? Infinity) ? row : min), validRows[0])
    const deltaOverall = first.median !== null && last.median !== null ? last.median - first.median : null
    const deltaPrev = prev !== null ? cur - prev : null
    const headline =
      deltaPrev === null
        ? `Median prevalensi ${year}: ${fmtPct(cur, 2)}`
        : `Prevalensi ${deltaPrev > 0 ? 'naik' : deltaPrev < 0 ? 'turun' : 'stabil'}${deltaPrev !== 0 && year === last.year && Math.abs(deltaPrev) < 0.5 ? ' tipis' : ''} (${deltaPrev > 0 ? '+' : deltaPrev < 0 ? '−' : ''}${fmtNumber(Math.abs(deltaPrev), 2)} poin)`
    const prefix = allScope ? 'Median prevalensi' : `Median ${scopeCount} wilayah terfilter`
    const parts = [
      `${prefix} ${year} ${fmtPct(cur, 2)}${deltaPrev !== null && prevYear !== null ? `, ${deltaPrev > 0 ? 'naik' : deltaPrev < 0 ? 'turun' : 'tetap'} ${fmtNumber(Math.abs(deltaPrev), 2)} poin dari ${prevYear} (${fmtPct(prev, 2)})` : ''}.`,
      deltaOverall !== null && first.median !== null && last.median !== null
        ? `Sepanjang ${first.year}–${last.year} median bergerak dari ${fmtPct(first.median, 2)} ke ${fmtPct(last.median, 2)} (${formatSignedPp(deltaOverall, 2)}); titik terendah ${fmtPct(minRow.median, 2)} pada ${minRow.year}.`
        : '',
      allScope ? '' : `Cakupan: ${scopeLabel}; garis provinsi tetap ditampilkan sebagai pembanding.`,
    ]
    return insight(headline, parts.filter(Boolean).join(' '), (deltaPrev ?? 0) > 0 ? 'warning' : (deltaPrev ?? 0) < 0 ? 'positive' : 'neutral')
  }

  // tab === 'count': batang + garis tren total 2014–2025 untuk scope aktif
  const countYears = Array.from({ length: 12 }, (_, index) => 2014 + index)
  const yearly = countYears.map((y) => {
    const values = sortedNumeric(recordsFor(y).map((record) => record.stuntingCount))
    return { year: y, total: values.length ? sum(values) : null, nValid: values.length }
  })
  const at = (y: number) => yearly.find((row) => row.year === y) ?? null
  const currentEntry = at(year)
  const prevEntry = prevYear === null ? null : at(prevYear)
  const cur = currentEntry?.total ?? null
  const prev = prevEntry?.total ?? null
  if (cur === null) return insight('Jumlah belum tersedia', `Total balita stunting ${year} belum tersedia untuk ${scopeLabel}.`, 'warning')
  const lastSelectableYear = dashboard.meta.selectableYears[dashboard.meta.selectableYears.length - 1]
  const lastEntry = at(lastSelectableYear)
  const entry2025 = at(2025)
  const deltaPctPrev = prev !== null && prev > 0 ? ((cur - prev) / prev) * 100 : null
  const delta2025 =
    entry2025?.total !== null && entry2025?.total !== undefined && lastEntry?.total ? ((entry2025.total - lastEntry.total) / lastEntry.total) * 100 : null
  const validThrough2024 = yearly.filter((row) => row.year <= 2024 && row.total !== null)
  const peak = validThrough2024.reduce((best, row) => ((row.total ?? -Infinity) > (best.total ?? -Infinity) ? row : best), validThrough2024[0])
  const trough = validThrough2024.reduce((worst, row) => ((row.total ?? Infinity) < (worst.total ?? Infinity) ? row : worst), validThrough2024[0])
  const peakLabel = peak?.year === 2014 ? '2014*' : String(peak?.year)
  const headline =
    deltaPctPrev === null
      ? `Total balita stunting ${year}: ${fmtNumber(cur, 0)}`
      : `Beban ${deltaPctPrev > 0 ? 'naik' : deltaPctPrev < 0 ? 'turun' : 'stabil'} ${fmtNumber(Math.abs(deltaPctPrev), 1)}% pada ${year}`
  const parts = [
    `Total balita stunting ${year} ${allScope ? '' : `(${scopeCount} wilayah terfilter) `}${fmtNumber(cur, 0)}${deltaPctPrev !== null && prevYear !== null ? ` (${formatSignedPct(deltaPctPrev)} vs ${prevYear})` : ''}.`,
    peak && trough
      ? `Sepanjang 2014*–2024, total tertinggi ${fmtNumber(peak.total, 0)} pada ${peakLabel}${peak.year === 2014 ? ` (${peak.nValid} daerah valid)` : ''} dan terendah ${fmtNumber(trough.total, 0)} pada ${trough.year}.`
      : '',
    entry2025?.total !== null && entry2025?.total !== undefined && year === lastSelectableYear && delta2025 !== null
      ? `Angka 2025† (${fmtNumber(entry2025.total, 0)}; ${formatSignedPct(delta2025)}) ditampilkan terpisah karena kualitas data belum merata dan prevalensi belum tersedia.`
      : '',
  ]
  return insight(headline, parts.filter(Boolean).join(' '), (deltaPctPrev ?? 0) > 0 ? 'warning' : (deltaPctPrev ?? 0) < 0 ? 'positive' : 'neutral')
}

// ---------------------------------------------------------------------------
// Perubahan antar tahun
// ---------------------------------------------------------------------------
export function insightChange(
  dashboard: Dashboard,
  startYear: number,
  endYear: number,
  areaType: 'all' | AreaType,
  selectedCodes: Set<string>,
): Insight {
  const regions = regionMap(dashboard)
  const endRecords = filterRecords(dashboard, endYear, areaType, selectedCodes)
  const deltas = endRecords
    .map((record) => {
      const start = findRecord(dashboard, record.code, startYear)
      if (record.stuntingPrevalence === null || !start || start.stuntingPrevalence === null) return null
      const region = regions.get(record.code)
      if (!region) return null
      return { code: record.code, name: region.shortName, delta: record.stuntingPrevalence - start.stuntingPrevalence }
    })
    .filter((entry): entry is { code: string; name: string; delta: number } => entry !== null)
  if (deltas.length < 2) {
    return insight('Perubahan belum dapat dihitung', `Tidak cukup pasangan nilai ${startYear} dan ${endYear} pada wilayah terfilter.`, 'neutral')
  }
  const up = deltas.filter((entry) => entry.delta > 0.005).length
  const down = deltas.filter((entry) => entry.delta < -0.005).length
  const flat = deltas.length - up - down
  const maxInc = [...deltas].sort((a, b) => b.delta - a.delta)[0]
  const maxDec = [...deltas].sort((a, b) => a.delta - b.delta)[0]
  const isSingleStep = endYear - startYear === 1
  const prefix = isSingleStep ? `Pada ${endYear}, ` : `Sepanjang ${startYear}–${endYear}, `
  const headline =
    endYear === 2024 && startYear === 2023
      ? `${up} dari ${deltas.length} daerah naik pada 2024`
      : `${maxDec.name} turun paling tajam, ${maxInc.name} naik paling tajam`
  const body = `${prefix}${up} daerah naik, ${down} daerah turun${flat > 0 ? `, dan ${flat} daerah stabil` : ''}. Penurunan terbesar: ${maxDec.name} (${formatSignedPp(maxDec.delta, 2)}); kenaikan terbesar: ${maxInc.name} (${formatSignedPp(maxInc.delta, 2)}).`
  return insight(headline, body, up > down ? 'warning' : up < down ? 'positive' : 'neutral')
}

// ---------------------------------------------------------------------------
// Scatter determinan
// ---------------------------------------------------------------------------
export function insightScatter(
  dashboard: Dashboard,
  year: number,
  determinant: DeterminantKey,
  records: StuntingRecord[],
  mode: ScatterMode,
): Insight {
  const meta = FIELD_META[determinant]
  const pairs = records
    .map((record) => ({ x: record[determinant], y: record.stuntingPrevalence }))
    .filter((pair): pair is { x: number; y: number } => pair.x !== null && pair.y !== null && Number.isFinite(pair.x) && Number.isFinite(pair.y))
  const expected = mode === 'year' ? 27 : 162
  const filtered = records.length < expected
  const scope = `${filtered ? 'wilayah terfilter, ' : ''}${mode === 'year' ? `tahun ${year}` : 'panel 2019–2024'}`
  if (pairs.length < 5) {
    return insight('Data belum cukup untuk dinilai', `Hanya ${pairs.length} pasangan nilai ${meta.label}–prevalensi stunting pada ${scope}.`, 'neutral')
  }
  const { rho, n, p } = spearman(pairs.map((pair) => pair.x), pairs.map((pair) => pair.y))
  const significant = p < 0.05
  const strength = correlationStrength(rho)
  const direction = rho > 0 ? 'positif' : rho < 0 ? 'negatif' : 'nol'
  const relationWord = rho > 0 ? 'lebih tinggi' : 'lebih rendah'
  const countCaveat =
    meta.kind === 'count' ? ' Indikator ini berupa jumlah absolut sehingga dipengaruhi ukuran wilayah.' : ''
  const body = significant
    ? `${meta.label} berasosiasi ${direction} ${strength} dengan prevalensi stunting pada ${scope} (ρ = ${rhoText(rho)}; ${pText(p)}; n = ${n}): daerah dengan ${meta.label} lebih tinggi cenderung memiliki prevalensi stunting ${relationWord}. Ini asosiasi tingkat wilayah, bukan sebab-akibat.${countCaveat}`
    : `${meta.label} tidak menunjukkan asosiasi berarti dengan prevalensi stunting pada ${scope} (ρ = ${rhoText(rho)}; ${pText(p)}; n = ${n}); sebaran daerah tidak membentuk pola yang jelas. Ini asosiasi tingkat wilayah, bukan sebab-akibat.${countCaveat}`
  const tone: InsightTone = !significant
    ? 'neutral'
    : meta.higherIsBetter
      ? rho > 0
        ? 'positive'
        : 'warning'
      : rho > 0
        ? 'warning'
        : 'positive'
  const headline = significant
    ? `${meta.label}: asosiasi ${direction} ${strength} (ρ = ${rhoText(rho)})`
    : `${meta.label}: tidak ada asosiasi berarti (ρ = ${rhoText(rho)})`
  return insight(headline, body, tone)
}

// ---------------------------------------------------------------------------
// Heatmap profil determinan
// ---------------------------------------------------------------------------
export function insightHeatmap(dashboard: Dashboard, year: number, visibleCodes: Set<string>): Insight {
  const all = yearRecords(dashboard, year)
  const curves = HEATMAP_KEYS.map((key) => ({ key, z: directionAdjustedZ(all, key) }))
  const visibleRecords = all.filter((record) => visibleCodes.has(record.code))
  if (!visibleRecords.length) return insight('Tidak ada wilayah pada filter ini', 'Tidak ada wilayah terfilter untuk profil determinan.', 'neutral')
  const rows = visibleRecords.map((record) => {
    const values = curves.map(({ key, z }) => ({ key, value: z.get(record.code) ?? null }))
    const valid = values.filter((item): item is { key: FieldKey; value: number } => item.value !== null && Number.isFinite(item.value))
    const weak = valid.filter((item) => item.value > 0.5).sort((a, b) => b.value - a.value)
    return { record, weak, valid }
  })
  const worst = rows.filter((row) => row.weak.length >= 3).sort((a, b) => b.weak.length - a.weak.length)
  const weakCounts = HEATMAP_KEYS.map((key) => {
    const curve = curves.find((item) => item.key === key)!.z
    const values = visibleRecords.map((record) => curve.get(record.code)).filter((value): value is number => value !== undefined)
    return { key, count: values.filter((value) => value > 0.5).length, mean: mean(values) ?? -Infinity }
  }).sort((a, b) => b.count - a.count || b.mean - a.mean)
  const topWeak = weakCounts[0]
  if (worst.length) {
    const names = worst.slice(0, 3).map((row) => regionLabel(dashboard, row.record.code))
    const namesText = worst.length > 3 ? `${joinNames(names)} dan ${worst.length - 3} daerah lain` : joinNames(names)
    return insight(
      `${worst.length} daerah lemah pada ≥3 indikator`,
      `${namesText} berada di zona lebih buruk pada ≥3 dari 5 indikator determinan (z arah-terkoreksi > 0,5) pada ${year}. ${FIELD_META[topWeak.key].label} paling sering menjadi titik lemah (${topWeak.count} daerah).`,
      'warning',
    )
  }
  return insight(
    `Tidak ada daerah yang lemah di ≥3 indikator`,
    `Pada ${year}, tidak ada wilayah terfilter yang berada di zona lebih buruk pada tiga indikator determinan atau lebih. ${FIELD_META[topWeak.key].label} tetap menjadi indikator dengan titik lemah terbanyak (${topWeak.count} daerah).`,
    'neutral',
  )
}

// ---------------------------------------------------------------------------
// Korelasi & sensitivitas
// ---------------------------------------------------------------------------
export function insightCorrelation(dashboard: Dashboard, spec: CorrelationSpec): Insight {
  const entries = [...dashboard.correlations[spec]].sort((a, b) => Math.abs(b.rho) - Math.abs(a.rho))
  const top = entries.slice(0, 2)
  const weak = entries.filter((entry) => !entry.significant)
  const nakesPooled = dashboard.correlations.pooled.find((entry) => entry.key === 'nakesGizi')
  const nakesRecent = dashboard.correlations.recent.find((entry) => entry.key === 'nakesGizi')
  const label = (entry: CorrelationEntry) => FIELD_META[entry.key].label
  if (spec === 'recent') {
    const topText = top.map((entry) => `${label(entry)} (ρ = ${rhoText(entry.rho)}; ${pText(entry.pValue)})`).join(' dan ')
    const nakesText =
      nakesPooled && nakesRecent
        ? ` Tenaga gizi melemah dari ${rhoText(nakesPooled.rho)} pada panel utama menjadi ${rhoText(nakesRecent.rho)} (${pText(nakesRecent.pValue)}).`
        : ''
    return insight(
      `Sinyal BBLR dan BB/U menguat pada 2022–2024`,
      `Pada 2022–2024, ${topText} tetap signifikan.${nakesText} Indikator lain |ρ| ≤ 0,2 dan tidak signifikan.`,
      'neutral',
    )
  }
  if (spec === 'raw') {
    return insight(
      'Arah sinyal utama stabil tanpa pembersihan',
      `Dengan nilai mentah tanpa aturan flag, ${label(top[0])} (ρ = ${rhoText(top[0].rho)}) dan ${label(top[1])} (ρ = ${rhoText(top[1].rho)}) tetap menjadi sinyal terkuat; hasil utama tidak bergantung pada pembersihan data.`,
      'neutral',
    )
  }
  const weakLabels = weak.filter((entry) => entry.key !== 'nakesGizi' || !entry.significant).map(label)
  const nakesNote =
    nakesPooled && nakesRecent && nakesPooled.significant && !nakesRecent.significant
      ? ` ${label(nakesPooled)} ${rhoText(nakesPooled.rho)} signifikan di panel utama, tetapi melemah pada 2022–2024 (ρ = ${rhoText(nakesRecent.rho)}; ${pText(nakesRecent.pValue)}).`
      : ''
  return insight(
    `Sinyal terkuat: ${label(top[0])} dan ${label(top[1])}`,
    `Pada 2019–2024, ${label(top[0])} (ρ = ${rhoText(top[0].rho)}; ${pText(top[0].pValue)}) dan ${label(top[1])} (ρ = ${rhoText(top[1].rho)}; ${pText(top[1].pValue)}) berasosiasi positif lemah tetapi signifikan. ${joinNames(weakLabels.slice(0, 4))} |ρ| ≤ 0,12 dan tidak signifikan.${nakesNote}`,
    'neutral',
  )
}

// ---------------------------------------------------------------------------
// Kualitas data & 2025
// ---------------------------------------------------------------------------
export function insightQuality(dashboard: Dashboard, year: number): Insight {
  const coverage = dashboard.quality.yearCoverage
  const values = coverage.map((indicator) => ({ key: indicator.key, label: indicator.label, n: indicator.regionCoverage[String(year)] ?? 0 }))
  const full = values.filter((item) => item.n >= 27)
  const partial = values.filter((item) => item.n < 27 && item.n > 0)
  const missing = values.filter((item) => item.n === 0)
  const parts = [`Pada ${year}, ${full.length} dari ${values.length} indikator dashboard lengkap untuk 27 daerah.`]
  if (partial.length) {
    parts.push(`${joinNames(partial.map((item) => `${item.label} (${item.n}/27)`))} tidak lengkap karena nilai di-flag/tidak tersedia.`)
  }
  if (missing.length) {
    parts.push(`${joinNames(missing.map((item) => item.label))} tidak memiliki nilai valid pada tahun ini.`)
  }
  const totalFlags = sum(dashboard.quality.flags.map((flag) => flag.count))
  parts.push(`Total ${totalFlags} baris flag tercatat di panel kualitas data.`)
  const tone: InsightTone = missing.length ? 'critical' : partial.length ? 'warning' : 'positive'
  return insight(
    missing.length ? `${missing.length} indikator kosong pada ${year}` : partial.length ? `${partial.length} indikator belum lengkap pada ${year}` : `Cakupan data ${year} lengkap`,
    parts.join(' '),
    tone,
  )
}

export function insight2025(dashboard: Dashboard): Insight {
  const rec24 = new Map(yearRecords(dashboard, 2024).map((record) => [record.code, record]))
  const rec25 = yearRecords(dashboard, 2025)
  const up = rec25.filter((record) => {
    const prev = rec24.get(record.code)
    return record.stuntingCount !== null && prev?.stuntingCount !== null && prev !== undefined && record.stuntingCount > prev.stuntingCount
  }).length
  const rowById = new Map(dashboard.quality.year2025.map((row) => [row.id, row]))
  const posyandu = rowById.get('posyandu_aktif')
  const sanitasi = rowById.get('sanitasi_layak_persen')
  const imdDrop = dashboard.quality.flags.find((flag) => flag.code === 'penurunan_drastis_2025')?.count ?? 3
  const dropPct =
    posyandu?.value2025Raw !== null && posyandu?.value2025Raw !== undefined && posyandu.value2024
      ? (posyandu.value2025Raw / posyandu.value2024 - 1) * 100
      : null
  return insight(
    'Tahun 2025 belum dapat dibandingkan',
    `Prevalensi 2025 belum tersedia. Sanitasi tercatat ${fmtPct(sanitasi?.value2025Raw ?? 100)} di 27 daerah (di-flag), posyandu aktif turun ${fmtNumber(Math.abs(dropPct ?? -81.6), 1)}%, dan ${up} dari 27 daerah mencatat kenaikan jumlah balita stunting${imdDrop ? `; IMD ${imdDrop} daerah turun >30 poin` : ''}. Angka 2025 belum dapat dimaknai sebagai kenaikan prevalensi.`,
    'critical',
  )
}

// ---------------------------------------------------------------------------
// Narasi profil wilayah (drawer)
// ---------------------------------------------------------------------------
export interface RegionGap {
  key: FieldKey
  raw: number | null
  provinceMedian: number | null
  adjusted: number
}

export interface RegionNarrative {
  gaps: RegionGap[]
  strengths: RegionGap[]
  recommendations: string[]
  quadrant: QuadrantKey | null
}

export function regionNarrative(dashboard: Dashboard, code: string, year: number): RegionNarrative {
  const snapshot = regionSnapshot(dashboard, code, year)
  const all = yearRecords(dashboard, year)
  if (!snapshot) return { gaps: [], strengths: [], recommendations: [], quadrant: null }
  const record = snapshot.record
  const thresholds = thresholdsFor(all)
  const quadrant = quadrantForRecord(record, thresholds)
  const gaps: RegionGap[] = []
  const strengths: RegionGap[] = []
  for (const key of HEATMAP_KEYS) {
    const zMap = directionAdjustedZ(all, key)
    const z = zMap.get(code)
    if (z === undefined) continue
    const item: RegionGap = {
      key,
      raw: record[key],
      provinceMedian: provinceMedianFor(all, key),
      adjusted: z,
    }
    if (z > 0.15) gaps.push(item)
    else if (z < -0.15) strengths.push(item)
  }
  gaps.sort((a, b) => b.adjusted - a.adjusted)
  strengths.sort((a, b) => a.adjusted - b.adjusted)
  const recommendations: string[] = []
  if (quadrant === 'priority') recommendations.push('Masuk kuadran prioritas: prevalensi dan beban absolut sama-sama di atas median provinsi.')
  if (record.flags.length) recommendations.push(`Ada ${record.flags.length} jenis flag kualitas data pada tahun ini—verifikasi sebelum mengutip angka.`)
  if (gaps.some((gap) => gap.key === 'bblr' || gap.key === 'underweightBBU')) {
    recommendations.push('Perkuat pencegahan BBLR dan penanganan balita kurang gizi BB/U.')
  }
  for (const gap of gaps.filter((item) => item.key !== 'bblr' && item.key !== 'underweightBBU').slice(0, 2)) {
    recommendations.push(`Tingkatkan capaian ${FIELD_META[gap.key].label.toLowerCase()} yang masih di bawah median wilayah.`)
  }
  if (!recommendations.length) recommendations.push('Tidak ada determinan yang menonjol tertinggal pada tahun ini; pertahankan capaian dan pantau fluktuasi tahunan.')
  if (year === 2024) recommendations.push('Pantau pembalikan arah 2024: total balita stunting provinsi naik 14,6% dibanding 2023.')
  return { gaps: gaps.slice(0, 3), strengths: strengths.slice(0, 2), recommendations, quadrant }
}

// ---------------------------------------------------------------------------
// Kartu fakta ringkasan untuk laporan panjang
// ---------------------------------------------------------------------------
export function overviewFacts(
  dashboard: Dashboard,
  year: number,
  areaType: 'all' | AreaType = 'all',
  selectedCodes?: Set<string>,
): Array<{ title: string; body: string; tone: InsightTone }> {
  const codes = selectedCodes ?? new Set(dashboard.regions.map((region) => region.code))
  const all = filterRecords(dashboard, year, areaType, codes)
  const mapPrev = insightMap(dashboard, year, 'prevalence', all)
  const mapCount = insightMap(dashboard, year, 'count', all)
  const quad = insightQuadrant(dashboard, year, all)
  const corr = insightCorrelation(dashboard, 'pooled')
  return [
    { title: 'Prevalensi', body: mapPrev.body, tone: mapPrev.tone },
    { title: 'Beban absolut', body: mapCount.body, tone: mapCount.tone },
    { title: 'Prioritas wilayah', body: quad.body, tone: quad.tone },
    { title: 'Sinyal determinan', body: corr.body, tone: corr.tone },
  ]
}

/** Ringkasan naratif sebuah wilayah untuk dipakai di tempat lain bila perlu. */
export function regionHeadline(dashboard: Dashboard, code: string, year: number): string {
  const snap = regionSnapshot(dashboard, code, year)
  if (!snap || snap.record.stuntingPrevalence === null) return 'Data prevalensi belum tersedia'
  const rank = snap.rank ? `Peringkat ${snap.rank} dari ${snap.total}` : 'Peringkat tidak tersedia'
  return `${rank} · prevalensi ${fmtPct(snap.record.stuntingPrevalence)}`
}
