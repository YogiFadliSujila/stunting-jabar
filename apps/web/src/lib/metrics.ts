import type {
  AreaType,
  Dashboard,
  DeterminantKey,
  FieldKey,
  InsightTone,
  ProvinceYear,
  Region,
  RegionSnapshot,
  ScatterMode,
  StuntingRecord,
} from './types'
import { median, quantile, sortedNumeric, sum } from './stats'
import { fmtCompact, fmtNumber, fmtPct, fmtRatio } from './format'

export interface FieldMeta {
  key: FieldKey
  label: string
  shortLabel: string
  kind: 'percent' | 'count' | 'ratio'
  higherIsBetter: boolean
  determinant: boolean
  abbr?: string
  longLabel?: string
  note?: string
}

/** Glossary singkatan yang dipakai di beberapa chart dan tabel. */
export const GLOSSARY = [
  { abbr: 'BBLR', long: 'Berat Badan Lahir Rendah' },
  { abbr: 'IMD', long: 'Inisiasi Menyusu Dini' },
  { abbr: 'BB/U', long: 'Berat Badan menurut Umur' },
] as const

export const GLOSSARY_TEXT = GLOSSARY.map((item) => `${item.abbr} = ${item.long}`).join(' · ')

export const FIELD_META: Record<FieldKey, FieldMeta> = {
  stuntingPrevalence: {
    key: 'stuntingPrevalence',
    label: 'Prevalensi stunting',
    shortLabel: 'Prevalensi',
    kind: 'percent',
    higherIsBetter: false,
    determinant: false,
  },
  stuntingCount: {
    key: 'stuntingCount',
    label: 'Jumlah balita stunting',
    shortLabel: 'Jumlah',
    kind: 'count',
    higherIsBetter: false,
    determinant: false,
  },
  underweightBBU: {
    key: 'underweightBBU',
    label: 'Balita kurang gizi BB/U',
    shortLabel: 'BB/U',
    abbr: 'BB/U',
    longLabel: 'Balita kurang gizi BB/U — Berat Badan menurut Umur',
    kind: 'count',
    higherIsBetter: false,
    determinant: true,
    note: 'Jumlah absolut; dipengaruhi ukuran wilayah. BB/U = Berat Badan menurut Umur.',
  },
  bblr: {
    key: 'bblr',
    label: 'BBLR',
    shortLabel: 'BBLR',
    abbr: 'BBLR',
    longLabel: 'BBLR — Berat Badan Lahir Rendah',
    kind: 'percent',
    higherIsBetter: false,
    determinant: true,
  },
  asi: {
    key: 'asi',
    label: 'ASI eksklusif',
    shortLabel: 'ASI',
    kind: 'percent',
    higherIsBetter: true,
    determinant: true,
  },
  imd: {
    key: 'imd',
    label: 'IMD',
    shortLabel: 'IMD',
    abbr: 'IMD',
    longLabel: 'IMD — Inisiasi Menyusu Dini',
    kind: 'percent',
    higherIsBetter: true,
    determinant: true,
  },
  sanitasi: {
    key: 'sanitasi',
    label: 'Sanitasi layak',
    shortLabel: 'Sanitasi',
    kind: 'percent',
    higherIsBetter: true,
    determinant: true,
  },
  diarrheaCases: {
    key: 'diarrheaCases',
    label: 'Kasus diare balita',
    shortLabel: 'Diare',
    kind: 'count',
    higherIsBetter: false,
    determinant: true,
    note: 'Jumlah kasus dilayani (absolut); dipengaruhi ukuran dan akses layanan.',
  },
  posyanduActiveRatio: {
    key: 'posyanduActiveRatio',
    label: 'Rasio posyandu aktif',
    shortLabel: 'Posyandu',
    kind: 'ratio',
    higherIsBetter: true,
    determinant: true,
  },
  posyanduAktif: {
    key: 'posyanduAktif',
    label: 'Jumlah posyandu aktif',
    shortLabel: 'Posyandu aktif',
    kind: 'count',
    higherIsBetter: true,
    determinant: false,
    note: 'Jumlah absolut posyandu aktif; nilai yang di-flag dikeluarkan.',
  },
  nakesGizi: {
    key: 'nakesGizi',
    label: 'Tenaga kesehatan gizi',
    shortLabel: 'Tenaga gizi',
    kind: 'count',
    higherIsBetter: true,
    determinant: true,
    note: 'Jumlah absolut; dipengaruhi ukuran wilayah.',
  },
}

export const DETERMINANT_KEYS: DeterminantKey[] = [
  'bblr',
  'underweightBBU',
  'asi',
  'imd',
  'sanitasi',
  'posyanduActiveRatio',
  'diarrheaCases',
  'nakesGizi',
]

export const DETERMINANT_GROUPS: Array<{ label: string; keys: DeterminantKey[] }> = [
  { label: 'Gizi & kesehatan ibu–anak', keys: ['bblr', 'underweightBBU'] },
  { label: 'Perlindungan & lingkungan', keys: ['asi', 'imd', 'sanitasi', 'posyanduActiveRatio'] },
  { label: 'Beban penyakit & layanan', keys: ['diarrheaCases', 'nakesGizi'] },
]

/** Indikator untuk heatmap profil determinan (persentase/rasio, arah jelas). */
export const HEATMAP_KEYS: FieldKey[] = ['bblr', 'asi', 'imd', 'sanitasi', 'posyanduActiveRatio']

export function fieldLabel(field: FieldKey): string {
  return FIELD_META[field].label
}

export function fieldShortLabel(field: FieldKey): string {
  return FIELD_META[field].shortLabel
}

/** Nama panjang untuk dropdown/tooltip; mengembalikan label biasa bila tidak ada singkatan. */
export function fieldLabelLong(field: FieldKey): string {
  return FIELD_META[field].longLabel ?? FIELD_META[field].label
}

/** Format selisih absolut jumlah dengan satuan, mis. "+2.974 unit". */
export function formatSignedUnits(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  const sign = value > 0 ? '+' : value < 0 ? '−' : ''
  return `${sign}${fmtNumber(Math.abs(value), 0)} unit`
}

export function formatFieldValue(field: FieldKey, value: number | null | undefined, compact = false): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  const meta = FIELD_META[field]
  if (meta.kind === 'percent') return fmtPct(value, 1)
  if (meta.kind === 'ratio') return fmtRatio(value, 1)
  return compact ? fmtCompact(value) : fmtNumber(value, 0)
}

export function formatFieldAxis(field: FieldKey, value: number): string {
  const meta = FIELD_META[field]
  if (meta.kind === 'percent') return `${fmtNumber(value, 0)}%`
  if (meta.kind === 'ratio') return `${fmtNumber(value * 100, 0)}%`
  return fmtCompact(value)
}

export function formatSignedPp(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  const sign = value > 0 ? '+' : value < 0 ? '−' : ''
  return `${sign}${fmtNumber(Math.abs(value), digits)} poin`
}

export function formatSignedPct(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  const sign = value > 0 ? '+' : value < 0 ? '−' : ''
  return `${sign}${fmtNumber(Math.abs(value), digits)}%`
}

export function toneForDelta(delta: number | null, higherIsBetter: boolean): InsightTone {
  if (delta === null || Math.abs(delta) < 0.0001) return 'neutral'
  const improving = higherIsBetter ? delta > 0 : delta < 0
  return improving ? 'positive' : 'warning'
}

// ---------------------------------------------------------------------------
// Akses data
// ---------------------------------------------------------------------------
export function availableYears(dashboard: Dashboard): number[] {
  return dashboard.meta.selectableYears
}

export function yearRecords(dashboard: Dashboard, year: number): StuntingRecord[] {
  return dashboard.records.filter((record) => record.year === year)
}

export function findRecordIn(records: StuntingRecord[], code: string, year: number): StuntingRecord | null {
  return records.find((record) => record.code === code && record.year === year) ?? null
}

export function findRecord(dashboard: Dashboard, code: string, year: number): StuntingRecord | null {
  return findRecordIn(dashboard.records, code, year)
}

export function previousSelectableYear(dashboard: Dashboard, year: number): number | null {
  const earlier = dashboard.meta.selectableYears.filter((value) => value < year)
  return earlier.length ? earlier[earlier.length - 1] : null
}

export function previousRecord(dashboard: Dashboard, code: string, year: number): StuntingRecord | null {
  const prevYear = previousSelectableYear(dashboard, year)
  return prevYear === null ? null : findRecord(dashboard, code, prevYear)
}

export function filterRecords(
  dashboard: Dashboard,
  year: number,
  areaType: 'all' | AreaType,
  selectedCodes: Set<string>,
): StuntingRecord[] {
  const regions = new Map(dashboard.regions.map((region) => [region.code, region]))
  return yearRecords(dashboard, year).filter((record) => {
    const region = regions.get(record.code)
    if (!region) return false
    if (!selectedCodes.has(record.code)) return false
    if (areaType !== 'all' && region.type !== areaType) return false
    return true
  })
}

export function scatterRecords(
  dashboard: Dashboard,
  year: number,
  areaType: 'all' | AreaType,
  selectedCodes: Set<string>,
  mode: ScatterMode,
): StuntingRecord[] {
  const regions = new Map(dashboard.regions.map((region) => [region.code, region]))
  const years = mode === 'year' ? [year] : dashboard.meta.selectableYears
  return dashboard.records.filter((record) => {
    if (!years.includes(record.year)) return false
    const region = regions.get(record.code)
    if (!region) return false
    if (!selectedCodes.has(record.code)) return false
    if (areaType !== 'all' && region.type !== areaType) return false
    return true
  })
}

export function getProvinceYear(dashboard: Dashboard, year: number): ProvinceYear | null {
  return dashboard.province.find((row) => row.year === year) ?? null
}

export function previousProvinceYear(dashboard: Dashboard, year: number): ProvinceYear | null {
  const prev = previousSelectableYear(dashboard, year)
  return prev === null ? null : getProvinceYear(dashboard, prev)
}

export function regionMap(dashboard: Dashboard): Map<string, Region> {
  return new Map(dashboard.regions.map((region) => [region.code, region]))
}

export function regionName(dashboard: Dashboard, code: string): string {
  return dashboard.regions.find((region) => region.code === code)?.shortName ?? code
}

export function provinceValue(province: ProvinceYear | null, key: FieldKey): number | null {
  if (!province) return null
  return (province[key as keyof ProvinceYear] as number | null) ?? null
}

// ---------------------------------------------------------------------------
// Kuadran & prioritas
// ---------------------------------------------------------------------------
export interface Thresholds {
  medianPrevalence: number | null
  medianCount: number | null
  nPrevalence: number
  nCount: number
}

export type QuadrantKey = 'priority' | 'prevalence' | 'burden' | 'lower'

export const QUADRANTS: Record<QuadrantKey, { label: string; description: string; color: string }> = {
  priority: {
    label: 'Prioritas',
    description: 'Prevalensi dan beban absolut sama-sama di atas median',
    color: '#8f2430',
  },
  prevalence: {
    label: 'Prevalensi tinggi',
    description: 'Prevalensi di atas median, beban lebih rendah',
    color: '#d48257',
  },
  burden: {
    label: 'Beban tinggi',
    description: 'Beban di atas median, prevalensi lebih rendah',
    color: '#b4731f',
  },
  lower: {
    label: 'Lebih rendah',
    description: 'Prevalensi dan beban di bawah median',
    color: '#77836b',
  },
}

export function thresholdsFor(records: StuntingRecord[]): Thresholds {
  const prev = records.map((record) => record.stuntingPrevalence)
  const counts = records.map((record) => record.stuntingCount)
  return {
    medianPrevalence: median(prev),
    medianCount: median(counts),
    nPrevalence: sortedNumeric(prev).length,
    nCount: sortedNumeric(counts).length,
  }
}

export function quadrantForValues(
  prevalence: number | null,
  count: number | null,
  thresholds: Thresholds,
): QuadrantKey | null {
  if (prevalence === null || count === null || thresholds.medianPrevalence === null || thresholds.medianCount === null) {
    return null
  }
  const highPrev = prevalence > thresholds.medianPrevalence
  const highCount = count > thresholds.medianCount
  if (highPrev && highCount) return 'priority'
  if (highPrev) return 'prevalence'
  if (highCount) return 'burden'
  return 'lower'
}

export function quadrantForRecord(record: StuntingRecord, thresholds: Thresholds): QuadrantKey | null {
  return quadrantForValues(record.stuntingPrevalence, record.stuntingCount, thresholds)
}

export function priorityRegions(records: StuntingRecord[]): StuntingRecord[] {
  const th = thresholdsFor(records)
  return records.filter((record) => quadrantForRecord(record, th) === 'priority')
}

// ---------------------------------------------------------------------------
// Ringkasan KPI
// ---------------------------------------------------------------------------
export interface KpiSummary {
  year: number
  previousYear: number | null
  /** Jumlah wilayah pada filter aktif (bukan jumlah nilai valid). */
  scopeCount: number
  previousScopeCount: number
  medianPrevalence: number | null
  previousMedianPrevalence: number | null
  prevalenceDelta: number | null
  totalCount: number | null
  countDeltaPct: number | null
  previousTotalCount: number | null
  priorityCount: number | null
  previousPriorityCount: number | null
  posyanduAktifTotal: number | null
  previousPosyanduAktifTotal: number | null
  posyanduAktifDelta: number | null
  validPrevalenceCount: number
  validCountCount: number
  validPosyanduCount: number
}

/**
 * Ringkasan KPI untuk tahun terpilih dengan filter tipe wilayah + checkbox wilayah.
 * - KPI 1–2: median/total dari wilayah terfilter; delta vs tahun sebelumnya pada wilayah yang sama.
 * - KPI 3: jumlah wilayah terfilter yang berada di kuadran prioritas provinsi (ambang median 27 kab/kota).
 * - KPI 4: total posyandu aktif wilayah terfilter; delta absolut (unit) vs tahun sebelumnya.
 */
export function kpiSummary(
  dashboard: Dashboard,
  year: number,
  areaType: 'all' | AreaType = 'all',
  selectedCodes?: Set<string>,
): KpiSummary {
  const codes = selectedCodes ?? new Set(dashboard.regions.map((region) => region.code))
  const records = filterRecords(dashboard, year, areaType, codes)
  const prevYear = previousSelectableYear(dashboard, year)
  const prevRecords = prevYear === null ? [] : filterRecords(dashboard, prevYear, areaType, codes)
  const allRecords = yearRecords(dashboard, year)
  const prevAllRecords = prevYear === null ? [] : yearRecords(dashboard, prevYear)
  const thresholds = thresholdsFor(allRecords)
  const prevThresholds = thresholdsFor(prevAllRecords)

  const prevalence = sortedNumeric(records.map((record) => record.stuntingPrevalence))
  const prevPrevalence = sortedNumeric(prevRecords.map((record) => record.stuntingPrevalence))
  const counts = sortedNumeric(records.map((record) => record.stuntingCount))
  const prevCounts = sortedNumeric(prevRecords.map((record) => record.stuntingCount))
  const posyandu = sortedNumeric(records.map((record) => record.posyanduAktif))
  const prevPosyandu = sortedNumeric(prevRecords.map((record) => record.posyanduAktif))

  const totalCount = counts.length ? sum(counts) : null
  const prevTotalCount = prevCounts.length ? sum(prevCounts) : null
  const medPrev = median(prevalence)
  const prevMedPrev = median(prevPrevalence)
  const posyanduTotal = posyandu.length ? sum(posyandu) : null
  const prevPosyanduTotal = prevPosyandu.length ? sum(prevPosyandu) : null

  const priorityCount =
    records.length && records.some((record) => record.stuntingPrevalence !== null && record.stuntingCount !== null)
      ? records.filter((record) => quadrantForRecord(record, thresholds) === 'priority').length
      : null
  const previousPriorityCount =
    prevRecords.length && prevRecords.some((record) => record.stuntingPrevalence !== null && record.stuntingCount !== null)
      ? prevRecords.filter((record) => quadrantForRecord(record, prevThresholds) === 'priority').length
      : null

  return {
    year,
    previousYear: prevYear,
    scopeCount: records.length,
    previousScopeCount: prevRecords.length,
    medianPrevalence: medPrev,
    previousMedianPrevalence: prevMedPrev,
    prevalenceDelta: medPrev !== null && prevMedPrev !== null ? medPrev - prevMedPrev : null,
    totalCount,
    previousTotalCount: prevTotalCount,
    countDeltaPct:
      totalCount !== null && prevTotalCount !== null && prevTotalCount > 0
        ? ((totalCount - prevTotalCount) / prevTotalCount) * 100
        : null,
    priorityCount,
    previousPriorityCount: previousPriorityCount,
    posyanduAktifTotal: posyanduTotal,
    previousPosyanduAktifTotal: prevPosyanduTotal,
    posyanduAktifDelta:
      posyanduTotal !== null && prevPosyanduTotal !== null ? posyanduTotal - prevPosyanduTotal : null,
    validPrevalenceCount: prevalence.length,
    validCountCount: counts.length,
    validPosyanduCount: posyandu.length,
  }
}

// ---------------------------------------------------------------------------
// Profil wilayah
// ---------------------------------------------------------------------------
export function regionSnapshot(dashboard: Dashboard, code: string, year: number): RegionSnapshot | null {
  const region = dashboard.regions.find((item) => item.code === code)
  const record = findRecord(dashboard, code, year)
  if (!region || !record) return null
  const records = yearRecords(dashboard, year).filter((item) => item.stuntingPrevalence !== null)
  const sorted = [...records].sort((a, b) => (b.stuntingPrevalence ?? -Infinity) - (a.stuntingPrevalence ?? -Infinity))
  const idx = sorted.findIndex((item) => item.code === code)
  return {
    region,
    record,
    previous: previousRecord(dashboard, code, year),
    province: getProvinceYear(dashboard, year),
    rank: idx >= 0 ? idx + 1 : null,
    total: sorted.length,
    flags: record.flags,
    sparkValues: dashboard.meta.selectableYears.map((y) => findRecord(dashboard, code, y)?.stuntingPrevalence ?? null),
    sparkCounts: dashboard.meta.selectableYears.map((y) => findRecord(dashboard, code, y)?.stuntingCount ?? null),
  }
}

/** Z-score arah-terkoreksi: positif = kondisi lebih buruk dari rata-rata wilayah. */
export function directionAdjustedZ(records: StuntingRecord[], key: FieldKey): Map<string, number> {
  const meta = FIELD_META[key]
  const pairs = records
    .map((record) => ({ code: record.code, value: record[key] }))
    .filter((item): item is { code: string; value: number } => item.value !== null && Number.isFinite(item.value))
  const n = pairs.length
  const result = new Map<string, number>()
  if (n < 3) return result
  const avg = pairs.reduce((total, item) => total + item.value, 0) / n
  const variance = pairs.reduce((total, item) => total + (item.value - avg) ** 2, 0) / n
  const sd = Math.sqrt(variance)
  if (sd === 0) return result
  for (const item of pairs) {
    const raw = (item.value - avg) / sd
    result.set(item.code, meta.higherIsBetter ? -raw : raw)
  }
  return result
}

export function provinceMedianFor(records: StuntingRecord[], key: FieldKey): number | null {
  return median(records.map((record) => record[key]))
}

export function ranking2024(records: StuntingRecord[], query: 'top' | 'bottom', count = 5): StuntingRecord[] {
  const valid = records.filter((record) => record.stuntingPrevalence !== null)
  const sorted = [...valid].sort((a, b) => (b.stuntingPrevalence ?? 0) - (a.stuntingPrevalence ?? 0))
  return query === 'top' ? sorted.slice(0, count) : sorted.slice(-count).reverse()
}
