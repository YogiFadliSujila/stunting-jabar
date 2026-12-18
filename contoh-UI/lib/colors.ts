export const WHO_BANDS = [
  { label: '<10%', color: '#9fb69a', min: -Infinity, max: 10 },
  { label: '10–20%', color: '#e3c88e', min: 10, max: 20 },
  { label: '20–30%', color: '#d48257', min: 20, max: 30 },
  { label: '≥30%', color: '#8f2430', min: 30, max: Infinity },
]

export const RISK_RAMP = ['#eee6d6', '#e6cb94', '#d99a62', '#b84a2f', '#8f2430']
export const RATIO_RAMP = ['#8f2430', '#d48257', '#e3c88e', '#9fb69a']
export const GAP_RAMP = ['#eee6d6', '#e3c88e', '#d48257', '#8f2430']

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

export function colorForValue(value: number, min: number, max: number, stops: string[]): string {
  if (!Number.isFinite(value) || max <= min) return stops[0]
  return interpolateRamp(stops, (value - min) / (max - min))
}

export function whoColor(value: number): string {
  const band = WHO_BANDS.find((entry) => value >= entry.min && value < entry.max)
  return band?.color ?? WHO_BANDS[WHO_BANDS.length - 1].color
}
