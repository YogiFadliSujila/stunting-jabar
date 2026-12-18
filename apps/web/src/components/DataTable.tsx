import { useMemo } from 'react'
import type { Dashboard, FieldKey, StuntingRecord } from '../lib/types'
import { FIELD_META, fieldLabelLong, formatFieldValue, regionName } from '../lib/metrics'
import { cn } from '../lib/cn'
import { fmtNumber, fmtPct, fmtRatio } from '../lib/format'
import { FlagBadge, GlossaryNote } from './ui'

const COLUMNS: Array<{ key: FieldKey | 'stuntingCount'; label: string; short: string }> = [
  { key: 'stuntingPrevalence', label: 'Prevalensi stunting', short: 'Prevalensi' },
  { key: 'stuntingCount', label: 'Jumlah balita stunting', short: 'Jumlah' },
  { key: 'underweightBBU', label: 'Balita kurang gizi BB/U', short: 'BB/U' },
  { key: 'bblr', label: 'BBLR', short: 'BBLR' },
  { key: 'asi', label: 'ASI eksklusif', short: 'ASI' },
  { key: 'imd', label: 'IMD', short: 'IMD' },
  { key: 'sanitasi', label: 'Sanitasi layak', short: 'Sanitasi' },
  { key: 'diarrheaCases', label: 'Kasus diare balita', short: 'Diare' },
  { key: 'posyanduActiveRatio', label: 'Rasio posyandu aktif', short: 'Posyandu' },
  { key: 'nakesGizi', label: 'Tenaga kesehatan gizi', short: 'Tenaga gizi' },
]

function cellText(key: FieldKey | 'stuntingCount', value: number | null): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  if (key === 'posyanduActiveRatio') return fmtRatio(value, 1)
  if (key === 'stuntingPrevalence') return fmtPct(value, 2)
  if (key === 'stuntingCount') return fmtNumber(value, 0)
  const meta = FIELD_META[key as FieldKey]
  if (meta.kind === 'count') return fmtNumber(value, 0)
  return formatFieldValue(key as FieldKey, value, true)
}

export function DataTable({
  dashboard,
  records,
  year,
  onSelectRegion,
  activeCode,
}: {
  dashboard: Dashboard
  records: StuntingRecord[]
  year: number
  onSelectRegion: (code: string) => void
  activeCode: string | null
}) {
  const sorted = useMemo(
    () =>
      [...records].sort((a, b) => {
        const av = a.stuntingPrevalence ?? -Infinity
        const bv = b.stuntingPrevalence ?? -Infinity
        return bv - av
      }),
    [records],
  )
  const flagLabels = dashboard.quality.flagLabels

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-col gap-1 border-b border-line-soft px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-sm font-semibold text-ink">Tabel indikator wilayah · {year}</h3>
          <p className="mt-0.5 text-[10.5px] text-muted">
            {sorted.length} wilayah pada filter · diurutkan menurut prevalensi stunting. Klik baris untuk membuka profil wilayah.
          </p>
        </div>
        <span className="text-[9.5px] text-muted">nilai yang di-flag dikosongkan (—)</span>
      </div>
      <div className="max-h-[34rem] overflow-auto">
        <table className="w-full min-w-[1120px] text-left text-[10.5px]">
          <thead className="sticky top-0 z-10 bg-paper text-[8.5px] uppercase tracking-[0.1em] text-muted shadow-[0_1px_0_#e9e2d6]">
            <tr>
              <th className="sticky left-0 z-20 bg-paper px-3 py-2 font-semibold">Kabupaten/Kota</th>
              {COLUMNS.map((column) => (
                <th
                  key={column.key}
                  className="px-2.5 py-2 text-right font-semibold whitespace-nowrap"
                  title={fieldLabelLong(column.key as FieldKey)}
                >
                  {column.short}
                </th>
              ))}
              <th className="px-3 py-2 font-semibold">Flag</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line-soft">
            {sorted.map((record) => (
              <tr
                key={record.code}
                onClick={() => onSelectRegion(record.code)}
                className={cn(
                  'cursor-pointer bg-white/30 transition-colors hover:bg-teal-soft/25',
                  activeCode === record.code && 'bg-teal-soft/40',
                )}
              >
                <td className="sticky left-0 z-10 bg-[#fbf9f4] px-3 py-2 font-semibold text-ink">
                  <span className="block">{regionName(dashboard, record.code)}</span>
                  <span className="tnum text-[8.5px] font-normal text-muted">{record.code}</span>
                </td>
                {COLUMNS.map((column) => {
                  const value = record[column.key] as number | null
                  return (
                    <td
                      key={column.key}
                      className={cn(
                        'tnum px-2.5 py-2 text-right',
                        column.key === 'stuntingPrevalence' ? 'font-bold text-ink' : 'text-ink-soft',
                      )}
                    >
                      {cellText(column.key, value)}
                    </td>
                  )
                })}
                <td className="px-3 py-2">
                  {record.flags.length ? (
                    <div className="flex flex-wrap gap-1">
                      {record.flags.slice(0, 2).map((flag) => (
                        <FlagBadge key={flag} label={flagLabels[flag] ?? flag} compact />
                      ))}
                      {record.flags.length > 2 ? (
                        <span className="text-[9px] font-semibold text-amber" title={record.flags.map((flag) => flagLabels[flag] ?? flag).join('; ')}>
                          +{record.flags.length - 2}
                        </span>
                      ) : null}
                    </div>
                  ) : (
                    <span className="text-[9px] text-muted">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <GlossaryNote className="border-t border-line-soft px-4 py-2.5" />
    </div>
  )
}
