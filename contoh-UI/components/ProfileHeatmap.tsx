import { useMemo, useState } from 'react'
import type { Dashboard, Lens } from '../lib/types'
import {
  DETERMINANT_GROUPS,
  DETERMINANT_KEYS,
  METRICS,
  buildHeatmap,
  lensPrevalence,
  yearRecords,
} from '../lib/metrics'
import { fmtPct } from '../lib/format'
import { interpolateRamp } from '../lib/colors'
import { cn } from '../lib/cn'
import { Badge, ChartCard, EmptyState } from './ui'

const Z_RAMP = ['#2f6f6a', '#9bbab0', '#f4efe4', '#e3c88e', '#d48257', '#8f2430']

const HEATMAP_KEYS = DETERMINANT_KEYS.filter((key) => key !== 'k1' && key !== 'k6')
const HEATMAP_GROUPS = DETERMINANT_GROUPS.map((group) => ({
  ...group,
  keys: group.keys.filter((key) => key !== 'k1' && key !== 'k6'),
})).filter((group) => group.keys.length > 0)

function colorForZ(z: number | null): string {
  if (z === null) return 'transparent'
  return interpolateRamp(Z_RAMP, (Math.max(-2.5, Math.min(2.5, z)) + 2.5) / 5)
}

function cellTitle(key: (typeof DETERMINANT_KEYS)[number], raw: number | null, z: number | null): string {
  const definition = METRICS[key]
  return [
    `${definition.label}: ${raw === null ? 'tidak tersedia' : raw.toFixed(1)}${definition.unit === '%' ? '%' : definition.unit === 'pp' ? ' pp' : ''}`,
    z === null ? 'z tidak tersedia' : `z arah-terkoreksi: ${z.toFixed(2)}`,
  ]
    .filter(Boolean)
    .join(' · ')
}

export function ProfileHeatmap({
  dashboard,
  year,
  lens,
  visibleCodes,
  onSelectRegion,
  activeCode,
  compact = false,
  onExpand,
  fullscreen = false,
}: {
  dashboard: Dashboard
  year: number
  lens: Lens
  visibleCodes: Set<string>
  onSelectRegion: (code: string) => void
  activeCode: string | null
  compact?: boolean
  onExpand?: () => void
  fullscreen?: boolean
}) {
  const [showValues, setShowValues] = useState(false)
  const displayKeys = HEATMAP_KEYS
  const displayGroups = HEATMAP_GROUPS
  const allRecords = useMemo(() => yearRecords(dashboard, year), [dashboard, year])
  const cells = useMemo(() => buildHeatmap(allRecords, displayKeys), [allRecords, displayKeys])
  const regionMap = useMemo(() => new Map(dashboard.regions.map((region) => [region.code, region])), [dashboard.regions])
  const cellMap = useMemo(() => new Map(cells.map((cell) => [`${cell.code}|${cell.key}`, cell])), [cells])

  const rows = useMemo(() => {
    return allRecords
      .filter((record) => visibleCodes.has(record.code))
      .sort((a, b) => (lensPrevalence(b, lens) ?? 0) - (lensPrevalence(a, lens) ?? 0))
      .map((record) => ({
        record,
        cells: displayKeys.map((key) => cellMap.get(`${record.code}|${key}`)),
      }))
  }, [allRecords, visibleCodes, lens, cellMap, displayKeys])

  const displayRows = rows
  const heatmapInsight =
    compact && displayRows.length
      ? (() => {
          const counts = new Map<string, number>()
          for (const row of displayRows) {
            const worst = row.cells
              .filter((cell) => cell?.adjusted !== null && cell?.adjusted !== undefined)
              .sort((a, b) => (b?.adjusted ?? 0) - (a?.adjusted ?? 0))[0]
            if (worst) counts.set(worst.key, (counts.get(worst.key) ?? 0) + 1)
          }
          const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]
          return top
            ? `Faktor yang paling sering buruk: ${METRICS[top[0] as (typeof displayKeys)[number]].shortLabel}.`
            : undefined
        })()
      : undefined

  return (
    <ChartCard
      compact={compact}
      fullscreen={fullscreen}
      onExpand={onExpand}
      insight={heatmapInsight}
      title={compact ? 'Profil faktor risiko' : 'Faktor risiko per daerah'}
      subtitle={compact ? undefined : `Merah = kondisi lebih buruk dibanding daerah lain · faktor ${year}`}
      actions={
        compact ? undefined : (
          <label className="flex cursor-pointer items-center gap-1.5 text-[10px] font-semibold text-muted">
            <input
              type="checkbox"
              checked={showValues}
              onChange={(event) => setShowValues(event.target.checked)}
              className="h-3.5 w-3.5 accent-teal"
            />
            Tampilkan nilai
          </label>
        )
      }
      caption={
        compact ? undefined : (
          <span>
            Warna membandingkan kondisi tiap daerah dengan 27 daerah lain pada tahun yang sama. Merah berarti kondisi
            lebih buruk, hijau berarti lebih baik. Klik baris untuk membuka profil daerah.
          </span>
        )
      }
      bodyClassName="flex flex-col"
    >
      {displayRows.length ? (
        <>
        <p className="mb-1 shrink-0 text-[9px] text-muted 2xl:text-[10px]">Geser untuk semua daerah dan faktor.</p>
        <div className="min-h-0 flex-1 overflow-auto">
          <div className={fullscreen ? 'min-w-[1000px]' : 'min-w-[680px]'}>
            <div
              className="grid items-end gap-x-1 border-b border-line pb-1 text-[8px] font-bold uppercase tracking-[0.08em] text-muted 2xl:text-[10px]"
              style={{ gridTemplateColumns: `9.5rem 3.4rem repeat(${displayKeys.length}, minmax(2.8rem, 1fr))` }}
            >
              <div className="sticky left-0 z-10 bg-paper/95 px-1 py-1">Daerah</div>
              <div className="px-1 py-1 text-center">Stunting</div>
              {displayGroups.map((group) => (
                <div
                  key={group.label}
                  className="border-l border-line-soft px-1 py-1 text-center text-[7.5px] text-ink-soft"
                  style={{ gridColumn: `span ${group.keys.length}` }}
                >
                  {group.label}
                </div>
              ))}
            </div>

            <div
              className="grid gap-x-1 border-b border-line-soft pb-1 text-[7.5px] font-semibold text-muted 2xl:text-[9px]"
              style={{ gridTemplateColumns: `9.5rem 3.4rem repeat(${displayKeys.length}, minmax(2.8rem, 1fr))` }}
            >
              <div className="sticky left-0 z-10 bg-paper/95" />
              <div />
              {displayKeys.map((key) => (
                <div key={key} className="px-0.5 py-1 text-center leading-tight">
                  {METRICS[key].shortLabel}
                </div>
              ))}
            </div>

            <div className="divide-y divide-line-soft">
              {displayRows.map(({ record, cells: rowCells }) => {
                const region = regionMap.get(record.code)
                const prevalence = lensPrevalence(record, lens)
                return (
                  <div
                    key={record.code}
                    role="button"
                    tabIndex={0}
                    onClick={() => onSelectRegion(record.code)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') onSelectRegion(record.code)
                    }}
                    className={cn(
                      'grid cursor-pointer items-center gap-x-1 py-0.5 transition-colors hover:bg-white/50',
                      activeCode === record.code && 'bg-amber-soft/30',
                    )}
                    style={{ gridTemplateColumns: `9.5rem 3.4rem repeat(${displayKeys.length}, minmax(2.8rem, 1fr))` }}
                  >
                    <div className="sticky left-0 z-10 flex items-center gap-1 bg-paper/95 py-1 pl-1 pr-1">
                      <span className={cn('min-w-0 truncate font-semibold text-ink 2xl:text-[11px]', compact && !fullscreen ? 'text-[8.5px]' : 'text-[10px]')}>{region?.shortName ?? record.code}</span>
                    </div>
                    <div className={cn('tnum px-1 text-center font-semibold text-ink-soft 2xl:text-[10.5px]', compact && !fullscreen ? 'text-[8px]' : 'text-[9.5px]')}>{fmtPct(prevalence, 1)}</div>
                    {rowCells.map((cell, index) => {
                      if (!cell) {
                        return <div key={displayKeys[index]} className={cn('rounded-[3px] bg-line-soft/50', compact && !fullscreen ? 'h-4' : 'h-6')} />
                      }
                      const valueLabel =
                        cell.raw === null
                          ? '—'
                          : METRICS[cell.key].unit === '%'
                            ? `${cell.raw.toFixed(0)}`
                            : cell.raw.toFixed(1)
                      return (
                        <div
                          key={cell.key}
                          title={cellTitle(cell.key, cell.raw, cell.adjusted)}
                          className={cn(
                            'flex items-center justify-center rounded-[3px] font-semibold text-ink/80',
                            compact && !fullscreen ? 'h-4 text-[7px] 2xl:text-[8.5px]' : 'h-6 text-[9px] 2xl:text-[10px]',
                            cell.raw === null && 'bg-[repeating-linear-gradient(135deg,rgba(24,44,43,0.04),rgba(24,44,43,0.04)_3px,transparent_3px,transparent_6px)]',
                          )}
                          style={
                            cell.raw === null
                              ? undefined
                              : { backgroundColor: colorForZ(cell.adjusted), color: Math.abs(cell.adjusted ?? 0) > 1.2 ? '#fff' : '#263c39' }
                          }
                        >
                          {showValues ? valueLabel : ''}
                        </div>
                      )
                    })}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
        </>
      ) : (
        <EmptyState
          title="Tidak ada daerah pada filter ini"
          body="Pilih daerah yang memiliki data faktor risiko pada tahun tersebut, atau ubah tahun."
        />
      )}

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-line-soft pt-1.5">
        <div className="flex items-center gap-2">
          <span className="text-[9px] font-semibold text-muted">Lebih baik</span>
          <span
            className={compact ? 'h-2 w-28 rounded-full' : 'h-2.5 w-36 rounded-full'}
            style={{ background: `linear-gradient(90deg, ${Z_RAMP.join(', ')})` }}
          />
          <span className="text-[9px] font-semibold text-muted">Lebih buruk</span>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone="sage">{compact ? `${rows.length} daerah` : `n=${rows.length}`}</Badge>
          {!compact ? <span className="text-[9px] text-muted">z arah-terkoreksi · winsorized ±2,5</span> : null}
        </div>
      </div>
    </ChartCard>
  )
}
