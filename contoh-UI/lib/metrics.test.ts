import { describe, expect, it } from 'vitest'
import { linearRegression, median, robustZ, spearman } from './metrics'
import { quadrantFor } from './insights'

describe('metrics', () => {
  it('menghitung Spearman sempurna positif dan negatif', () => {
    expect(spearman([1, 2, 3, 4, 5], [1, 2, 3, 4, 5])).toEqual({ rho: 1, n: 5 })
    expect(spearman([1, 2, 3, 4, 5], [5, 4, 3, 2, 1])).toEqual({ rho: -1, n: 5 })
  })

  it('mengabaikan pasangan kosong', () => {
    const result = spearman([1, 2, null, 4, 5], [2, 4, 6, null, 10])
    expect(result.n).toBe(3)
  })

  it('menghitung median untuk jumlah ganjil dan genap', () => {
    expect(median([1, 3, 2])).toBe(2)
    expect(median([1, 2, 3, 4])).toBe(2.5)
  })

  it('menandai outlier dengan robust z', () => {
    const values = robustZ([1, 2, 3, 4, 100])
    expect(values[4]).toBeGreaterThan(3)
    expect(values[0]).toBeLessThan(0)
  })

  it('menghitung regresi linear sederhana', () => {
    const regression = linearRegression([
      { x: 1, y: 2 },
      { x: 2, y: 4 },
      { x: 3, y: 6 },
    ])
    expect(regression?.slope).toBe(2)
    expect(regression?.intercept).toBe(0)
    expect(regression?.r2).toBe(1)
  })

  it('mengklasifikasikan kuadran pada batas', () => {
    expect(quadrantFor(20, 50, 20, 50)).toBe('priority')
    expect(quadrantFor(25, 10, 20, 50)).toBe('prevalence')
    expect(quadrantFor(10, 60, 20, 50)).toBe('burden')
    expect(quadrantFor(10, 10, 20, 50)).toBe('monitor')
  })
})
