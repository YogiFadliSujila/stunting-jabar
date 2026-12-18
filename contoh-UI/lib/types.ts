export type AreaType = 'kabupaten' | 'kota'
export type Lens = 'survey' | 'program'
export type MapMode = 'prevalence' | 'recorded' | 'estimated' | 'ratio' | 'gap'

export type MetricKey =
  | 'surveyPrevalence'
  | 'programPrevalence'
  | 'recordedCount'
  | 'estimatedBurden'
  | 'programEstimatedBurden'
  | 'recordingRatio'
  | 'surveyProgramGap'
  | 'fe3Coverage'
  | 'ancDrop14'
  | 'k1'
  | 'k4'
  | 'k6'
  | 'bblr'
  | 'asi'
  | 'sanitasi'
  | 'diarrheaPer1000'
  | 'posyanduActivePct'
  | 'bidanPer1000'
  | 'nakesPer10k'

export type DeterminantKey =
  | 'fe3Coverage'
  | 'k1'
  | 'k4'
  | 'k6'
  | 'ancDrop14'
  | 'bblr'
  | 'asi'
  | 'sanitasi'
  | 'diarrheaPer1000'
  | 'posyanduActivePct'
  | 'bidanPer1000'
  | 'nakesPer10k'

export type ThresholdMode = 'who20' | 'who10' | 'national14' | 'province'

export interface Region {
  code: string
  name: string
  shortName: string
  type: AreaType
}

export interface RecordInputs {
  fe1: number | null
  fe3: number | null
  posyanduActive: number | null
  posyanduTotal: number | null
  diarrheaCases: number | null
  midwives: number | null
  nutritionStaff: number | null
}

export interface StuntingRecord {
  code: string
  year: number
  surveyPrevalence: number | null
  programPrevalence: number | null
  recordedCount: number | null
  estimatedBurden: number | null
  programEstimatedBurden: number | null
  recordingRatio: number | null
  surveyProgramGap: number | null
  balitaDitimbang: number | null
  analysisWeight: number | null
  weightImputed: boolean
  bumil: number | null
  births: number | null
  fe3Coverage: number | null
  fe1Coverage: number | null
  ancDrop14: number | null
  k1: number | null
  k4: number | null
  k6: number | null
  bblr: number | null
  asi: number | null
  sanitasi: number | null
  diarrheaPer1000: number | null
  posyanduActivePct: number | null
  bidanPer1000: number | null
  nakesPer10k: number | null
  inputs: RecordInputs
  flags: string[]
}

export interface CoverageCounts {
  surveyPrevalence: number
  programPrevalence: number
  recordedCount: number
  estimatedBurden: number
  fe3Coverage: number
  k1: number
  k4: number
  k6: number
  bblr: number
  asi: number
  sanitasi: number
  diarrheaPer1000: number
  posyanduActivePct: number
  bidanPer1000: number
  nakesPer10k: number
}

export interface ProvinceYear {
  year: number
  surveyPrevalence: number | null
  programPrevalence: number | null
  recordedCount: number | null
  estimatedBurden: number | null
  programEstimatedBurden: number | null
  recordingRatio: number | null
  surveyProgramGap: number | null
  fe3Coverage: number | null
  k1: number | null
  k4: number | null
  k6: number | null
  ancDrop14: number | null
  bblr: number | null
  asi: number | null
  sanitasi: number | null
  diarrheaPer1000: number | null
  posyanduActivePct: number | null
  bidanPer1000: number | null
  nakesPer10k: number | null
  regionCount: number
  coverage: CoverageCounts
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

export interface QualityReport {
  datasets: DatasetReport[]
  flags: FlagReport[]
  flagLabels: Record<string, string>
  yearCoverage: YearCoverage[]
  yearNotes: YearNote[]
  caveats: string[]
}

export interface DashboardMeta {
  generatedAt: string
  province: string
  regionCount: number
  years: number[]
  selectableYears: number[]
  surveyYears: number[]
  analysisYears: number[]
  defaultYear: number
  defaultLens: Lens
  defaultDeterminant: DeterminantKey
  thresholds: {
    whoLow: number
    whoHigh: number
    whoVeryHigh: number
    nationalTarget: number
  }
  sourceNotes: string[]
}

export interface Dashboard {
  meta: DashboardMeta
  regions: Region[]
  records: StuntingRecord[]
  province: ProvinceYear[]
  quality: QualityReport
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

export interface RegionSnapshot {
  region: Region
  record: StuntingRecord
  province: ProvinceYear
  rank: number
  total: number
  flags: string[]
}
