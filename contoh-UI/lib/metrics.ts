import type {
  AreaType,
  Dashboard,
  DeterminantKey,
  Lens,
  MetricKey,
  ProvinceYear,
  Region,
  StuntingRecord,
  ThresholdMode,
} from './types'

export interface MetricDefinition {
  key: MetricKey
  label: string
  shortLabel: string
  unit: '%' | 'orang' | 'per 1.000' | 'per 10.000' | 'pp' | 'rasio'
  group: 'hasil' | 'ibu' | 'bayi' | 'lingkungan' | 'layanan' | 'data'
  higherIsBetter: boolean
  domain: [number, number]
  decimals: number
  description: string
}

export const METRICS: Record<MetricKey, MetricDefinition> = {
  surveyPrevalence: {
    key: 'surveyPrevalence',
    label: 'Prevalensi survei (SSGI/SKI)',
    shortLabel: 'Prevalensi survei',
    unit: '%',
    group: 'hasil',
    higherIsBetter: false,
    domain: [0, 35],
    decimals: 1,
    description: 'Persentase balita stunting dari survei populasi Kemenkes.',
  },
  programPrevalence: {
    key: 'programPrevalence',
    label: 'Prevalensi program (e-PPGBM)',
    shortLabel: 'Prevalensi program',
    unit: '%',
    group: 'hasil',
    higherIsBetter: false,
    domain: [0, 15],
    decimals: 1,
    description: 'Persentase balita stunting dari pencatatan program Dinas Kesehatan.',
  },
  recordedCount: {
    key: 'recordedCount',
    label: 'Balita stunting terdata',
    shortLabel: 'Beban terdata',
    unit: 'orang',
    group: 'hasil',
    higherIsBetter: false,
    domain: [0, 100000],
    decimals: 0,
    description: 'Jumlah balita stunting yang tercatat by name by address (e-PPGBM).',
  },
  estimatedBurden: {
    key: 'estimatedBurden',
    label: 'Estimasi beban',
    shortLabel: 'Estimasi beban',
    unit: 'orang',
    group: 'hasil',
    higherIsBetter: false,
    domain: [0, 100000],
    decimals: 0,
    description: 'Prevalensi survei dikalikan balita ditimbang. Estimasi, bukan angka resmi.',
  },
  programEstimatedBurden: {
    key: 'programEstimatedBurden',
    label: 'Estimasi beban program',
    shortLabel: 'Estimasi program',
    unit: 'orang',
    group: 'hasil',
    higherIsBetter: false,
    domain: [0, 100000],
    decimals: 0,
    description: 'Prevalensi program dikalikan balita ditimbang.',
  },
  recordingRatio: {
    key: 'recordingRatio',
    label: 'Rasio terdata / estimasi',
    shortLabel: 'Rasio pencatatan',
    unit: 'rasio',
    group: 'data',
    higherIsBetter: true,
    domain: [0, 1],
    decimals: 0,
    description: 'Kasus terdata dibagi estimasi beban survei. Indikatif, bukan cakupan resmi.',
  },
  surveyProgramGap: {
    key: 'surveyProgramGap',
    label: 'Selisih survei–program',
    shortLabel: 'Selisih sumber',
    unit: 'pp',
    group: 'data',
    higherIsBetter: false,
    domain: [0, 35],
    decimals: 1,
    description: 'Prevalensi survei dikurangi prevalensi program pada wilayah dan tahun yang sama.',
  },
  fe3Coverage: {
    key: 'fe3Coverage',
    label: 'Cakupan tablet Fe3',
    shortLabel: 'Tablet Fe3',
    unit: '%',
    group: 'ibu',
    higherIsBetter: true,
    domain: [0, 120],
    decimals: 1,
    description: 'Ibu hamil mendapat tablet Fe3 dibagi jumlah ibu hamil.',
  },
  k1: {
    key: 'k1',
    label: 'Cakupan kunjungan K1',
    shortLabel: 'K1',
    unit: '%',
    group: 'ibu',
    higherIsBetter: true,
    domain: [0, 150],
    decimals: 1,
    description: 'Persentase ibu hamil dengan kunjungan pertama.',
  },
  k4: {
    key: 'k4',
    label: 'Cakupan kunjungan K4',
    shortLabel: 'K4',
    unit: '%',
    group: 'ibu',
    higherIsBetter: true,
    domain: [0, 150],
    decimals: 1,
    description: 'Persentase ibu hamil dengan kunjungan keempat.',
  },
  k6: {
    key: 'k6',
    label: 'Cakupan kunjungan K6',
    shortLabel: 'K6',
    unit: '%',
    group: 'ibu',
    higherIsBetter: true,
    domain: [0, 150],
    decimals: 1,
    description: 'Persentase ibu hamil dengan kunjungan keenam.',
  },
  ancDrop14: {
    key: 'ancDrop14',
    label: 'Drop-out K1 ke K4',
    shortLabel: 'Drop-out K1→K4',
    unit: 'pp',
    group: 'ibu',
    higherIsBetter: false,
    domain: [0, 20],
    decimals: 1,
    description: 'Selisih cakupan K1 dan K4. Hanya dihitung jika K4 tidak melebihi K1.',
  },
  bblr: {
    key: 'bblr',
    label: 'Bayi berat badan lahir rendah',
    shortLabel: 'BBLR',
    unit: '%',
    group: 'bayi',
    higherIsBetter: false,
    domain: [0, 10],
    decimals: 1,
    description: 'Persentase bayi dengan berat badan lahir rendah.',
  },
  asi: {
    key: 'asi',
    label: 'ASI eksklusif',
    shortLabel: 'ASI eksklusif',
    unit: '%',
    group: 'bayi',
    higherIsBetter: true,
    domain: [0, 100],
    decimals: 1,
    description: 'Persentase bayi usia di bawah enam bulan yang mendapat ASI eksklusif.',
  },
  sanitasi: {
    key: 'sanitasi',
    label: 'Akses sanitasi layak',
    shortLabel: 'Sanitasi',
    unit: '%',
    group: 'lingkungan',
    higherIsBetter: true,
    domain: [0, 100],
    decimals: 1,
    description: 'Persentase keluarga dengan akses sanitasi layak.',
  },
  diarrheaPer1000: {
    key: 'diarrheaPer1000',
    label: 'Diare per 1.000 balita',
    shortLabel: 'Diare',
    unit: 'per 1.000',
    group: 'lingkungan',
    higherIsBetter: false,
    domain: [0, 300],
    decimals: 1,
    description: 'Kasus diare yang dilayani per 1.000 balita ditimbang. Bukan insiden sebenarnya.',
  },
  posyanduActivePct: {
    key: 'posyanduActivePct',
    label: 'Posyandu aktif',
    shortLabel: 'Posyandu aktif',
    unit: '%',
    group: 'layanan',
    higherIsBetter: true,
    domain: [0, 100],
    decimals: 1,
    description: 'Posyandu aktif dibagi total posyandu.',
  },
  bidanPer1000: {
    key: 'bidanPer1000',
    label: 'Bidan per 1.000 ibu hamil',
    shortLabel: 'Bidan',
    unit: 'per 1.000',
    group: 'layanan',
    higherIsBetter: true,
    domain: [0, 80],
    decimals: 1,
    description: 'Jumlah tenaga kebidanan per 1.000 ibu hamil.',
  },
  nakesPer10k: {
    key: 'nakesPer10k',
    label: 'Nakes gizi per 10.000 balita',
    shortLabel: 'Nakes gizi',
    unit: 'per 10.000',
    group: 'layanan',
    higherIsBetter: true,
    domain: [0, 40],
    decimals: 1,
    description: 'Jumlah tenaga kesehatan gizi per 10.000 balita ditimbang.',
  },
}

export const DETERMINANT_GROUPS: Array<{ label: string; keys: DeterminantKey[] }> = [
  { label: 'Ibu hamil', keys: ['fe3Coverage', 'k1', 'k4', 'k6', 'ancDrop14'] },
  { label: 'Bayi dan menyusui', keys: ['bblr', 'asi'] },
  { label: 'Lingkungan dan infeksi', keys: ['sanitasi', 'diarrheaPer1000'] },
  { label: 'Kapasitas layanan', keys: ['posyanduActivePct', 'bidanPer1000', 'nakesPer10k'] },
]

export const DETERMINANT_KEYS: DeterminantKey[] = DETERMINANT_GROUPS.flatMap((group) => group.keys)

export function metricValue(record: StuntingRecord, key: MetricKey): number | null {
  return record[key]
}

export function provinceValue(province: ProvinceYear, key: MetricKey): number | null {
  return province[key]
}

export function lensPrevalence(record: StuntingRecord, lens: Lens): number | null {
  return lens === 'survey' ? record.surveyPrevalence : record.programPrevalence
}

export function provinceLensPrevalence(province: ProvinceYear, lens: Lens): number | null {
  return lens === 'survey' ? province.surveyPrevalence : province.programPrevalence
}

export function lensBurden(record: StuntingRecord, lens: Lens): number | null {
  return lens === 'survey' ? record.estimatedBurden : record.recordedCount
}

export function provinceLensBurden(province: ProvinceYear, lens: Lens): number | null {
  return lens === 'survey' ? province.estimatedBurden : province.recordedCount
}

export function lensLabel(lens: Lens): string {
  return lens === 'survey' ? 'Survei (SSGI/SKI)' : 'Program (e-PPGBM)'
}

export function getProvinceYear(dashboard: Dashboard, year: number): ProvinceYear | undefined {
  return dashboard.province.find((row) => row.year === year)
}

export function getRegion(dashboard: Dashboard, code: string): Region | undefined {
  return dashboard.regions.find((region) => region.code === code)
}

export function getRecord(dashboard: Dashboard, code: string, year: number): StuntingRecord | undefined {
  return dashboard.records.find((record) => record.code === code && record.year === year)
}

export function yearRecords(dashboard: Dashboard, year: number): StuntingRecord[] {
  return dashboard.records.filter((record) => record.year === year)
}

export function filterRecords(
  dashboard: Dashboard,
  year: number,
  areaType: 'all' | AreaType,
  selectedCodes: Set<string>,
): StuntingRecord[] {
  const regionMap = new Map(dashboard.regions.map((region) => [region.code, region]))
  return yearRecords(dashboard, year).filter((record) => {
    const region = regionMap.get(record.code)
    if (!region) return false
    if (areaType !== 'all' && region.type !== areaType) return false
    if (!selectedCodes.has(record.code)) return false
    return true
  })
}

export function availableYears(dashboard: Dashboard, lens: Lens): number[] {
  const years = dashboard.meta.selectableYears
  return years.filter((year) => {
    const province = getProvinceYear(dashboard, year)
    if (!province) return false
    return lens === 'survey' ? province.surveyPrevalence !== null : province.programPrevalence !== null
  })
}

export function thresholdValue(mode: ThresholdMode, province: ProvinceYear, lens: Lens): number {
  switch (mode) {
    case 'who20':
      return 20
    case 'who10':
      return 10
    case 'national14':
      return 14
    case 'province':
      return provinceLensPrevalence(province, lens) ?? 0
  }
}

export function thresholdLabel(mode: ThresholdMode): string {
  switch (mode) {
    case 'who20':
      return 'WHO tinggi (≥20%)'
    case 'who10':
      return 'Bukan rendah (≥10%)'
    case 'national14':
      return 'Target nasional (≥14%)'
    case 'province':
      return 'Di atas rata-rata Jabar'
  }
}

export function countAbove(records: StuntingRecord[], lens: Lens, threshold: number): number {
  return records.filter((record) => {
    const value = lensPrevalence(record, lens)
    return value !== null && value >= threshold
  }).length
}

export function rankBy(
  records: StuntingRecord[],
  key: MetricKey,
  direction: 'asc' | 'desc' = 'desc',
): Array<{ record: StuntingRecord; value: number; rank: number }> {
  const rows = records
    .map((record) => ({ record, value: metricValue(record, key) }))
    .filter((row): row is { record: StuntingRecord; value: number } => row.value !== null)
    .sort((a, b) => (direction === 'desc' ? b.value - a.value : a.value - b.value))
  return rows.map((row, index) => ({ ...row, rank: index + 1 }))
}

export function mean(values: number[]): number | null {
  if (!values.length) return null
  return values.reduce((a, b) => a + b, 0) / values.length
}

export function median(values: number[]): number | null {
  if (!values.length) return null
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

export function quantile(values: number[], q: number): number | null {
  if (!values.length) return null
  const sorted = [...values].sort((a, b) => a - b)
  const position = (sorted.length - 1) * q
  const base = Math.floor(position)
  const rest = position - base
  const next = sorted[base + 1]
  return next === undefined ? sorted[base] : sorted[base] + rest * (next - sorted[base])
}

export function stdev(values: number[]): number | null {
  if (values.length < 2) return null
  const avg = mean(values)
  if (avg === null) return null
  const variance = values.reduce((acc, value) => acc + (value - avg) ** 2, 0) / (values.length - 1)
  return Math.sqrt(variance)
}

export function robustZ(values: Array<number | null>): Array<number | null> {
  const finite = values.filter((value): value is number => value !== null && Number.isFinite(value))
  if (finite.length < 3) return values.map(() => null)
  const center = median(finite)
  if (center === null) return values.map(() => null)
  const deviations = finite.map((value) => Math.abs(value - center))
  const mad = median(deviations) ?? 0
  const scale = mad > 0 ? 1.4826 * mad : (stdev(finite) ?? 0)
  if (!scale || !Number.isFinite(scale)) return values.map(() => null)
  return values.map((value) =>
    value === null || !Number.isFinite(value) ? null : Math.max(-4, Math.min(4, (value - center) / scale)),
  )
}

export function directionAdjustedZ(value: number | null, higherIsBetter: boolean): number | null {
  if (value === null) return null
  return higherIsBetter ? -value : value
}

export function rankValues(values: number[]): number[] {
  const order = values.map((value, index) => ({ value, index })).sort((a, b) => a.value - b.value)
  const ranks = new Array(values.length).fill(0)
  let i = 0
  while (i < order.length) {
    let j = i
    while (j + 1 < order.length && order[j + 1].value === order[i].value) j += 1
    const average = (i + j) / 2 + 1
    for (let k = i; k <= j; k += 1) ranks[order[k].index] = average
    i = j + 1
  }
  return ranks
}

export function spearman(xs: Array<number | null>, ys: Array<number | null>): { rho: number; n: number } {
  const pairs = xs
    .map((x, index) => ({ x, y: ys[index] }))
    .filter((pair): pair is { x: number; y: number } => pair.x !== null && pair.y !== null)
  if (pairs.length < 5) return { rho: 0, n: pairs.length }
  const rx = rankValues(pairs.map((pair) => pair.x))
  const ry = rankValues(pairs.map((pair) => pair.y))
  const mx = mean(rx) ?? 0
  const my = mean(ry) ?? 0
  let numerator = 0
  let denomX = 0
  let denomY = 0
  for (let i = 0; i < rx.length; i += 1) {
    numerator += (rx[i] - mx) * (ry[i] - my)
    denomX += (rx[i] - mx) ** 2
    denomY += (ry[i] - my) ** 2
  }
  const denom = Math.sqrt(denomX * denomY)
  return { rho: denom > 0 ? numerator / denom : 0, n: pairs.length }
}

export interface RegressionResult {
  slope: number
  intercept: number
  r2: number
}

export function linearRegression(points: Array<{ x: number; y: number }>): RegressionResult | null {
  if (points.length < 3) return null
  const mx = mean(points.map((point) => point.x))
  const my = mean(points.map((point) => point.y))
  if (mx === null || my === null) return null
  let sxx = 0
  let sxy = 0
  let syy = 0
  for (const point of points) {
    sxx += (point.x - mx) ** 2
    sxy += (point.x - mx) * (point.y - my)
    syy += (point.y - my) ** 2
  }
  if (sxx === 0) return null
  const slope = sxy / sxx
  const intercept = my - slope * mx
  return { slope, intercept, r2: syy > 0 ? (sxy * sxy) / (sxx * syy) : 0 }
}

export function topResiduals<T extends { x: number; y: number; label: string }>(
  points: T[],
  regression: RegressionResult,
  count = 4,
): T[] {
  return [...points]
    .map((point) => ({ point, residual: point.y - (regression.slope * point.x + regression.intercept) }))
    .sort((a, b) => b.residual - a.residual)
    .slice(0, count)
    .map((entry) => entry.point)
}

export interface HeatmapCell {
  code: string
  key: DeterminantKey
  raw: number | null
  z: number | null
  adjusted: number | null
  flag: boolean
}

export function buildHeatmap(records: StuntingRecord[], keys: DeterminantKey[]): HeatmapCell[] {
  const cells: HeatmapCell[] = []
  for (const record of records) {
    for (const key of keys) {
      const raw = record[key]
      cells.push({
        code: record.code,
        key,
        raw,
        z: null,
        adjusted: null,
        flag: record.flags.length > 0,
      })
    }
  }

  for (const key of keys) {
    const column = cells.filter((cell) => cell.key === key).map((cell) => cell.raw)
    const zs = robustZ(column)
    const higherIsBetter = METRICS[key].higherIsBetter
    column.forEach((_, index) => {
      const z = zs[index]
      const cell = cells.find((entry) => entry.key === key && entry.code === records[index].code)
      if (cell) {
        cell.z = z
        cell.adjusted = directionAdjustedZ(z, higherIsBetter)
      }
    })
  }

  return cells
}

export function getHeatmapCell(cells: HeatmapCell[], code: string, key: DeterminantKey): HeatmapCell | undefined {
  return cells.find((cell) => cell.code === code && cell.key === key)
}

export function topGaps(
  record: StuntingRecord,
  allRecords: StuntingRecord[],
  keys: DeterminantKey[],
  count = 3,
): Array<{ key: DeterminantKey; raw: number | null; z: number | null; adjusted: number | null }> {
  const cells = buildHeatmap(allRecords, keys)
  return keys
    .map((key) => {
      const cell = getHeatmapCell(cells, record.code, key)
      return { key, raw: cell?.raw ?? null, z: cell?.z ?? null, adjusted: cell?.adjusted ?? null }
    })
    .filter((entry) => entry.raw !== null && entry.adjusted !== null)
    .sort((a, b) => (b.adjusted ?? 0) - (a.adjusted ?? 0))
    .slice(0, count)
}

export function regionSnapshot(
  dashboard: Dashboard,
  code: string,
  year: number,
  lens: Lens,
): {
  region: Region
  record: StuntingRecord
  province: ProvinceYear
  rank: number
  total: number
} | null {
  const region = getRegion(dashboard, code)
  const record = getRecord(dashboard, code, year)
  const province = getProvinceYear(dashboard, year)
  if (!region || !record || !province) return null
  const all = yearRecords(dashboard, year)
  const ranked = all
    .filter((entry) => lensPrevalence(entry, lens) !== null)
    .sort((a, b) => (lensPrevalence(b, lens) ?? 0) - (lensPrevalence(a, lens) ?? 0))
  const rank = ranked.findIndex((entry) => entry.code === code) + 1
  return {
    region,
    record,
    province,
    rank: rank || 0,
    total: ranked.length,
  }
}

export function formatMetric(value: number | null, key: MetricKey): string {
  if (value === null) return '—'
  const definition = METRICS[key]
  switch (definition.unit) {
    case '%':
      return `${new Intl.NumberFormat('id-ID', {
        minimumFractionDigits: definition.decimals,
        maximumFractionDigits: definition.decimals,
      }).format(value)}%`
    case 'orang':
      return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(value)
    case 'per 1.000':
      return `${new Intl.NumberFormat('id-ID', {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      }).format(value)} / 1.000`
    case 'per 10.000':
      return `${new Intl.NumberFormat('id-ID', {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      }).format(value)} / 10.000`
    case 'pp':
      return `${new Intl.NumberFormat('id-ID', {
        minimumFractionDigits: definition.decimals,
        maximumFractionDigits: definition.decimals,
      }).format(value)} pp`
    case 'rasio':
      return `${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(value * 100)}%`
  }
}
