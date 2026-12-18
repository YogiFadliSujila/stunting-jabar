/** Statistik ringan untuk insight dinamis (median, kuantil, Spearman + p-value). */

export function sortedNumeric(values: Array<number | null | undefined>): number[] {
  return values
    .filter((value): value is number => value !== null && value !== undefined && Number.isFinite(value))
    .slice()
    .sort((a, b) => a - b)
}

export function mean(values: Array<number | null | undefined>): number | null {
  const clean = values.filter((value): value is number => value !== null && value !== undefined && Number.isFinite(value))
  if (!clean.length) return null
  return clean.reduce((total, value) => total + value, 0) / clean.length
}

export function sum(values: Array<number | null | undefined>): number {
  return values.reduce<number>(
    (total, value) => total + (value !== null && value !== undefined && Number.isFinite(value) ? value : 0),
    0,
  )
}

export function quantile(values: Array<number | null | undefined>, q: number): number | null {
  const clean = sortedNumeric(values)
  if (!clean.length) return null
  if (clean.length === 1) return clean[0]
  const pos = (clean.length - 1) * Math.min(1, Math.max(0, q))
  const base = Math.floor(pos)
  const rest = pos - base
  if (clean[base + 1] !== undefined) return clean[base] + rest * (clean[base + 1] - clean[base])
  return clean[base]
}

export function median(values: Array<number | null | undefined>): number | null {
  return quantile(values, 0.5)
}

function averageRanks(values: number[]): number[] {
  const indexed = values.map((value, index) => ({ value, index })).sort((a, b) => a.value - b.value)
  const ranks = new Array<number>(values.length)
  let i = 0
  while (i < indexed.length) {
    let j = i
    while (j + 1 < indexed.length && indexed[j + 1].value === indexed[i].value) j += 1
    const avg = (i + j) / 2 + 1
    for (let k = i; k <= j; k += 1) ranks[indexed[k].index] = avg
    i = j + 1
  }
  return ranks
}

function logGamma(x: number): number {
  const cof = [
    76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2,
    -0.5395239384953e-5,
  ]
  let y = x
  let tmp = x + 5.5
  tmp -= (x + 0.5) * Math.log(tmp)
  let ser = 1.000000000190015
  for (let j = 0; j < 6; j += 1) ser += cof[j] / ++y
  return -tmp + Math.log((2.5066282746310005 * ser) / x)
}

function betacf(a: number, b: number, x: number): number {
  const MAXIT = 200
  const EPS = 3e-12
  const FPMIN = 1e-300
  const qab = a + b
  const qap = a + 1
  const qam = a - 1
  let c = 1
  let d = 1 - (qab * x) / qap
  if (Math.abs(d) < FPMIN) d = FPMIN
  d = 1 / d
  let h = d
  for (let m = 1; m <= MAXIT; m += 1) {
    const m2 = 2 * m
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2))
    d = 1 + aa * d
    if (Math.abs(d) < FPMIN) d = FPMIN
    c = 1 + aa / c
    if (Math.abs(c) < FPMIN) c = FPMIN
    d = 1 / d
    h *= d * c
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2))
    d = 1 + aa * d
    if (Math.abs(d) < FPMIN) d = FPMIN
    c = 1 + aa / c
    if (Math.abs(c) < FPMIN) c = FPMIN
    d = 1 / d
    const del = d * c
    h *= del
    if (Math.abs(del - 1) < EPS) break
  }
  return h
}

/** Regularized incomplete beta I_x(a,b). */
function incompleteBeta(x: number, a: number, b: number): number {
  if (x <= 0) return 0
  if (x >= 1) return 1
  const bt = Math.exp(logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x))
  if (x < (a + 1) / (a + b + 2)) return (bt * betacf(a, b, x)) / a
  return 1 - (bt * betacf(b, a, 1 - x)) / b
}

/** Dua sisi p-value untuk korelasi via aproksimasi distribusi t. */
export function correlationPValue(rho: number, n: number): number {
  if (!Number.isFinite(rho) || n < 3) return 1
  const absRho = Math.min(0.999999999, Math.abs(rho))
  if (absRho === 0) return 1
  const df = n - 2
  const t = absRho * Math.sqrt(df / (1 - absRho * absRho))
  const x = df / (df + t * t)
  return Math.min(1, Math.max(0, incompleteBeta(x, df / 2, 0.5)))
}

export function spearman(
  xs: Array<number | null | undefined>,
  ys: Array<number | null | undefined>,
): { rho: number; n: number; p: number } {
  const pairs: Array<[number, number]> = []
  for (let i = 0; i < Math.min(xs.length, ys.length); i += 1) {
    const x = xs[i]
    const y = ys[i]
    if (x !== null && x !== undefined && y !== null && y !== undefined && Number.isFinite(x) && Number.isFinite(y)) {
      pairs.push([x, y])
    }
  }
  const n = pairs.length
  if (n < 3) return { rho: 0, n, p: 1 }
  const rx = averageRanks(pairs.map((pair) => pair[0]))
  const ry = averageRanks(pairs.map((pair) => pair[1]))
  const mx = rx.reduce((a, b) => a + b, 0) / n
  const my = ry.reduce((a, b) => a + b, 0) / n
  let num = 0
  let dx = 0
  let dy = 0
  for (let i = 0; i < n; i += 1) {
    const ax = rx[i] - mx
    const ay = ry[i] - my
    num += ax * ay
    dx += ax * ax
    dy += ay * ay
  }
  if (dx === 0 || dy === 0) return { rho: 0, n, p: 1 }
  const rho = num / Math.sqrt(dx * dy)
  return { rho, n, p: correlationPValue(rho, n) }
}

export function correlationStrength(rho: number): string {
  const abs = Math.abs(rho)
  if (abs < 0.1) return 'sangat lemah'
  if (abs < 0.2) return 'sangat lemah'
  if (abs < 0.4) return 'lemah'
  if (abs < 0.6) return 'sedang'
  if (abs < 0.8) return 'kuat'
  return 'sangat kuat'
}
