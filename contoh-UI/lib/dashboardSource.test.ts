import { describe, expect, it } from 'vitest'
import dashboardJson from '../data/dashboard.json'
import { validateDashboard } from './dashboardSource'

function payload() {
  return structuredClone(dashboardJson) as Record<string, unknown>
}

describe('validateDashboard', () => {
  it('menerima payload dashboard lokal', () => {
    const dashboard = validateDashboard(payload())
    expect(dashboard.regions).toHaveLength(27)
    expect(dashboard.records).toHaveLength(324)
    expect(dashboard.province).toHaveLength(12)
  })

  it('menolak regionCount yang tidak konsisten', () => {
    const data = payload()
    ;(data.meta as Record<string, unknown>).regionCount = 26
    expect(() => validateDashboard(data)).toThrow(/regionCount/)
  })

  it('menolak record duplikat', () => {
    const data = payload()
    const records = data.records as unknown[]
    records.push(structuredClone(records[0]))
    expect(() => validateDashboard(data)).toThrow(/duplikat/i)
  })

  it('menolak record dengan wilayah tidak dikenal', () => {
    const data = payload()
    const records = data.records as Array<Record<string, unknown>>
    records[0].code = '9999'
    expect(() => validateDashboard(data)).toThrow(/tidak dikenal/i)
  })
})
