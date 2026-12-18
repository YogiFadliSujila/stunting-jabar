export interface ColorBand {
  label: string
  color: string
  min: number
  max: number
}

/** Kelas warna prevalensi stunting (skala tetap 0–22%, data panel 2019–2024). */
export const PREVALENCE_BANDS: ColorBand[] = [
  { label: '<3%', color: '#9fb69a', min: -Infinity, max: 3 },
  { label: '3–6%', color: '#e3c88e', min: 3, max: 6 },
  { label: '6–10%', color: '#dfa05e', min: 6, max: 10 },
  { label: '10–15%', color: '#c9583d', min: 10, max: 15 },
  { label: '≥15%', color: '#8f2430', min: 15, max: Infinity },
]

/** Skala kontinu untuk mode jumlah kasus. */
export const RISK_RAMP = ['#eef0e4', '#d6dfbd', '#e3c88e', '#dfa05e', '#c9583d', '#8f2430']
/** Skala divergen untuk perubahan: turun (membaik) → naik (memburuk). */
export const CHANGE_RAMP = ['#0f6b66', '#5fa9a1', '#bcd9d4', '#f4efe2', '#efc2a8', '#d48257', '#b84a2f', '#8f2430']
/** Skala divergen korelasi: negatif (teal) ↔ positif (coral). */
export const CORR_RAMP = ['#0f6b66', '#7cb3ac', '#e8efe9', '#f3d7c7', '#d48257', '#b84a2f']
export const GAP_RAMP = ['#eee6d6', '#e3c88e', '#d48257', '#8f2430']

export const JENIS_COLORS = {
  kabupaten: '#2b6cb0',
  kota: '#dd6b20',
} as const

export const TONE_HEX = {
  positive: '#0f6b66',
  warning: '#b4731f',
  critical: '#b84a2f',
  neutral: '#40504d',
  grey: '#e8e0d3',
} as const

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '')
  const value = clean.length === 3 ? clean.split('').map((char) => char + char).join('') : clean
  const number = Number.parseInt(value, 16)
  return [(number >> 16) & 255, (number >> 8) & 255, number & 255]
}

function rgbToHex(rgb: [number, number, number]): string {
  return `#${rgb.map((channel) => Math.round(channel).toString(16).padStart(2, '0')).join('')}`
}

export function mixHex(from: string, to: string, t: number): string {
  const a = hexToRgb(from)
  const b = hexToRgb(to)
  const ratio = clamp(t, 0, 1)
  return rgbToHex([
    a[0] + (b[0] - a[0]) * ratio,
    a[1] + (b[1] - a[1]) * ratio,
    a[2] + (b[2] - a[2]) * ratio,
  ])
}

export function interpolateRamp(stops: string[], t: number): string {
  const ratio = clamp(t, 0, 1)
  if (stops.length === 1) return stops[0]
  const scaled = ratio * (stops.length - 1)
  const index = Math.min(Math.floor(scaled), stops.length - 2)
  return mixHex(stops[index], stops[index + 1], scaled - index)
}

export function colorForValue(value: number, min: number, max: number, stops: string[], centerZero = false): string {
  if (!Number.isFinite(value) || max <= min) return stops[0]
  if (centerZero) {
    const limit = Math.max(Math.abs(min), Math.abs(max), 0.0001)
    return interpolateRamp(stops, (value + limit) / (2 * limit))
  }
  return interpolateRamp(stops, (value - min) / (max - min))
}

export function prevalenceBand(value: number | null): ColorBand | null {
  if (value === null || !Number.isFinite(value)) return null
  return PREVALENCE_BANDS.find((entry) => value >= entry.min && value < entry.max) ?? PREVALENCE_BANDS[PREVALENCE_BANDS.length - 1]
}

export function prevalenceColor(value: number | null): string {
  return prevalenceBand(value)?.color ?? TONE_HEX.grey
}

export function changeColor(value: number | null, limit = 10): string {
  if (value === null || !Number.isFinite(value)) return TONE_HEX.grey
  const t = clamp((value + limit) / (2 * limit), 0, 1)
  return interpolateRamp(CHANGE_RAMP, t)
}
