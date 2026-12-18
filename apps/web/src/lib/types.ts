export type AreaType = 'kabupaten' | 'kota'
export type MapMode = 'prevalence' | 'count' | 'priority' | 'change'
export type InsightTone = 'neutral' | 'positive' | 'warning' | 'critical'
export type TrendTab = 'prevalence' | 'count'
export type ScatterMode = 'pooled' | 'year'
export type CorrelationSpec = 'pooled' | 'recent' | 'raw'

export type FieldKey =
  | 'stuntingPrevalence'
  | 'stuntingCount'
  | 'underweightBBU'
  | 'bblr'
  | 'asi'
  | 'imd'
  | 'sanitasi'
  | 'diarrheaCases'
  | 'posyanduActiveRatio'
  | 'posyanduAktif'
  | 'nakesGizi'

export type DeterminantKey =
  | 'bblr'
  | 'underweightBBU'
  | 'asi'
  | 'imd'
  | 'sanitasi'
  | 'posyanduActiveRatio'
  | 'diarrheaCases'
  | 'nakesGizi'

export interface Region {
  code: string
  name: string
  shortName: string
  type: AreaType
  centroid?: [number, number]
}

export interface StuntingRecord {
  code: string
  year: number
  stuntingPrevalence: number | null
  stuntingCount: number | null
  underweightBBU: number | null
  bblr: number | null
  asi: number | null
  imd: number | null
  sanitasi: number | null
  diarrheaCases: number | null
  posyanduActiveRatio: number | null
  posyanduAktif: number | null
  nakesGizi: number | null
  flags: string[]
}

export interface ProvinceYear {
  year: number
  medianPrevalence: number | null
  meanPrevalence: number | null
  q1Prevalence: number | null
  q3Prevalence: number | null
  totalCount: number | null
  underweightBBU: number | null
  bblr: number | null
  asi: number | null
  imd: number | null
  sanitasi: number | null
  diarrheaCases: number | null
  posyanduActiveRatio: number | null
  posyanduAktif: number | null
  nakesGizi: number | null
  regionCount: number
  coverage: Record<string, number>
}

export interface CorrelationEntry {
  key: DeterminantKey
  n: number
  rho: number
  pValue: number
  significant: boolean
}

export interface Correlations {
  pooled: CorrelationEntry[]
  recent: CorrelationEntry[]
  raw: CorrelationEntry[]
  byYear: Record<string, CorrelationEntry[]>
  lag: CorrelationEntry[]
}

export interface DatasetReport {
  id: string
  label: string
  institution: string
  role: string
  file: string
  years: [number, number]
  rows: number
  regionsPerYear: Record<string, number>
  missingValues: number
  duplicates: number
}

export interface FlagReport {
  code: string
  label: string
  count: number
  years: Record<string, number>
  examples: string[]
}

export interface YearCoverage {
  key: string
  label: string
  years: number[]
  regionCoverage: Record<string, number>
}

export interface YearNote {
  year: number
  title: string
  body: string
}

export interface Year2025Row {
  id: string
  label: string
  aggregation: string
  value2024: number | null
  nValid2024: number | null
  value2025Analysis: number | null
  nValid2025: number | null
  value2025Raw: number | null
  nRaw2025: number | null
  change: number | null
  changePct: number | null
  status: string
  note: string | null
}

export interface QualityReport {
  datasets: DatasetReport[]
  flags: FlagReport[]
  flagLabels: Record<string, string>
  yearCoverage: YearCoverage[]
  yearNotes: YearNote[]
  caveats: string[]
  year2025: Year2025Row[]
}

export interface Identity {
  course: string
  group: string
  members: string[]
  lecturer: string
}

export interface DashboardMeta {
  generatedAt: string
  province: string
  regionCount: number
  years: number[]
  selectableYears: number[]
  defaultYear: number
  defaultDeterminant: DeterminantKey
  identity: Identity
  sourceNotes: string[]
}

export interface Dashboard {
  meta: DashboardMeta
  regions: Region[]
  records: StuntingRecord[]
  province: ProvinceYear[]
  quality: QualityReport
  correlations: Correlations
}

export interface GeoProperties {
  code: string
  name: string
  shortName: string
  type: AreaType
}

export interface GeoFeature {
  type: 'Feature'
  properties: GeoProperties
  geometry: {
    type: 'Polygon' | 'MultiPolygon'
    coordinates: number[][][] | number[][][][]
  }
}

export interface GeoCollection {
  type: 'FeatureCollection'
  features: GeoFeature[]
}

export interface Insight {
  headline: string
  body: string
  tone: InsightTone
}

export interface RegionSnapshot {
  region: Region
  record: StuntingRecord
  previous: StuntingRecord | null
  province: ProvinceYear | null
  rank: number | null
  total: number
  flags: string[]
  sparkValues: Array<number | null>
  sparkCounts: Array<number | null>
}
