import type { Dashboard } from './types'

export interface FlagDefinition {
  code: string
  label: string
  short: string
}

const SHORT_LABELS: Record<string, string> = {
  k1_over_100: 'K1 >100%',
  k4_over_100: 'K4 >100%',
  k6_over_100: 'K6 >100%',
  anc_drop_invalid: 'K4 > K1',
  bblr_zero: 'BBLR 0',
  asi_over_100: 'ASI >100%',
  sanitasi_zero: 'Sanitasi 0',
  sanitasi_over_100: 'Sanitasi >100%',
  sanitasi_placeholder_2025: 'Sanitasi placeholder',
  fe_low: 'Fe <20%',
  fe_over_100: 'Fe >100%',
  posyandu_invalid: 'Posyandu invalid',
  timbang_outlier: 'Denominator ekstrem',
  nakes_zero: 'Nakes 0',
}

export function flagDefinitions(dashboard: Dashboard): FlagDefinition[] {
  const labels = dashboard.quality.flagLabels
  return Object.entries(labels).map(([code, label]) => ({
    code,
    label,
    short: SHORT_LABELS[code] ?? label,
  }))
}

export function flagLabel(dashboard: Dashboard, code: string): string {
  return dashboard.quality.flagLabels[code] ?? code
}

export function flagShortLabel(code: string): string {
  return SHORT_LABELS[code] ?? code
}
