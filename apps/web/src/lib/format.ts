const formatterCache = new Map<number, Intl.NumberFormat>()

function numberFormatterFor(digits: number): Intl.NumberFormat {
  const d = Math.min(6, Math.max(0, Math.trunc(digits)))
  let formatter = formatterCache.get(d)
  if (!formatter) {
    formatter = new Intl.NumberFormat('id-ID', {
      minimumFractionDigits: d,
      maximumFractionDigits: d,
    })
    formatterCache.set(d, formatter)
  }
  return formatter
}

export function fmtNumber(value: number | null | undefined, digits = 0): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  return numberFormatterFor(digits).format(value)
}

export function fmtCompact(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  const abs = Math.abs(value)
  if (abs >= 1_000_000) {
    const n = value / 1_000_000
    return `${fmtNumber(n, 1).replace(',0', '')} jt`
  }
  if (abs >= 1_000) {
    return `${fmtNumber(Math.round(value / 1_000), 0)} rb`
  }
  return fmtNumber(value, 0)
}

export function fmtPct(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  return `${fmtNumber(value, digits)}%`
}

export function fmtPctPoint(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  return `${fmtNumber(value, digits)} pp`
}

export function fmtDelta(value: number | null | undefined, digits = 1, suffix = ' pp'): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  const sign = value > 0 ? '+' : value < 0 ? '−' : ''
  return `${sign}${fmtNumber(Math.abs(value), digits)}${suffix}`
}

export function fmtRatio(value: number | null | undefined, digits = 0): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  return `${fmtNumber(value * 100, digits)}%`
}

export function fmtSignedRatio(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  const sign = value > 0 ? '+' : value < 0 ? '−' : ''
  return `${sign}${fmtNumber(Math.abs(value) * 100, 0)}%`
}

export function fmtRate(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  return fmtNumber(value, digits)
}

export function fmtDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).format(date)
}

export function titleCase(value: string): string {
  return value
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
    .replace(/\bKabupaten\b/g, 'Kabupaten')
    .replace(/\bKota\b/g, 'Kota')
}

export function shortRegion(value: string): string {
  return titleCase(value).replace(/^Kabupaten /, 'Kab. ')
}
