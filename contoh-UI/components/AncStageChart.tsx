import { useMemo, useState } from 'react'
import type { Dashboard, StuntingRecord } from '../lib/types'
import { median, yearRecords } from '../lib/metrics'
import { fmtPct } from '../lib/format'
import { ChartCard, EmptyState, SegmentedControl } from './ui'

const WIDTH = 920
const LEFT = 150
const TRACK = 540
const MAX = 200
const COLORS = { k1: '#0f6b66', k4: '#b4731f', k6: '#b84a2f' }

function x(value: number): number {
  return LEFT + (Math.max(0, Math.min(MAX, value)) / MAX) * TRACK
}

function clampLabel(value: number | null): string {
  if (value === null) return '—'
  return `${value.toFixed(1).replace('.', ',')}`
}

function sortValue(record: StuntingRecord, mode: 'dropout' | 'coverage'): number {
  if (mode === 'dropout') {
    if (record.k1 === null || record.k4 === null || record.k4 > record.k1) return Number.NEGATIVE_INFINITY
    return record.k1 - record.k4
  }
  const coverage = record.k6 ?? record.k4 ?? record.k1
  return coverage ?? Number.NEGATIVE_INFINITY
}

export function AncStageChart({
  dashboard,
  year,
  visibleCodes,
  onSelectRegion,
  activeCode,
  compact = false,
  onExpand,
  fullscreen = false,
}: {
  dashboard: Dashboard
  year: number
  visibleCodes: Set<string>
  onSelectRegion: (code: string) => void
  activeCode: string | null
  compact?: boolean
  onExpand?: () => void
  fullscreen?: boolean
}) {
  const [sortMode, setSortMode] = useState<'dropout' | 'coverage'>('dropout')
  const province = dashboard.province.find((row) => row.year === year)
  const regionMap = useMemo(() => new Map(dashboard.regions.map((region) => [region.code, region])), [dashboard.regions])

  const rows = useMemo(() => {
    return yearRecords(dashboard, year)
      .filter((record) => visibleCodes.has(record.code))
      .sort((a, b) => sortValue(b, sortMode) - sortValue(a, sortMode))
  }, [dashboard, year, visibleCodes, sortMode])

  const displayRows = rows
  const rowHeight = compact && !fullscreen ? 21 : 30
  const rowStart = compact ? 72 : 76
  const invalidCount = displayRows.filter((record) => record.k4 !== null && record.k1 !== null && record.k4 > record.k1).length
  const height = (compact ? 84 : 86) + displayRows.length * rowHeight
  const ticks = [0, 25, 50, 75, 100, 125, 150, 175, 200]
  const medianK6 = median(displayRows.map((record) => record.k6).filter((value): value is number => value !== null))
  const ancInsight = compact
    ? medianK6 !== null
      ? `Pemeriksaan ke-6 biasanya baru ${fmtPct(medianK6)}; ${invalidCount} daerah datanya tidak wajar.`
      : `Data pemeriksaan ke-6 belum tersedia; ${invalidCount} daerah datanya tidak wajar.`
    : undefined

  return (
    <ChartCard
      compact={compact}
      fullscreen={fullscreen}
      onExpand={onExpand}
      insight={ancInsight}
      title={compact ? 'Pemeriksaan kehamilan' : 'Perjalanan pemeriksaan kehamilan'}
      subtitle={compact ? undefined : 'K1 = kunjungan ke-1, K4 = ke-4, K6 = ke-6. Cakupan layanan, bukan ibu yang sama.'}
      actions={
        compact ? undefined : (
          <SegmentedControl
            value={sortMode}
            label="Urutkan kunjungan"
            options={[
              { value: 'dropout', label: 'Putus kunjungan' },
              { value: 'coverage', label: 'Cakupan terendah' },
            ]}
            onChange={(value) => setSortMode(value as 'dropout' | 'coverage')}
            size="sm"
          />
        )
      }
      caption={
        compact ? undefined : (
          <span>
            Sumber: e-PPGBM Dinkes. K1/K4/K6 adalah persentase cakupan terhadap target, bukan jumlah ibu yang sama.
            K4 lebih tinggi dari K1 di {invalidCount} wilayah dan tidak dihitung sebagai drop-out.
          </span>
        )
      }
      bodyClassName="flex flex-col"
    >
      {displayRows.length ? (
        <>
        <p className="mb-1 shrink-0 text-[9px] text-muted">K1/K4/K6 = kunjungan ke-1/4/6 · geser untuk semua daerah.</p>
        <div className="min-h-0 flex-1 overflow-auto">
          <svg
            viewBox={`0 0 ${WIDTH} ${height}`}
            className={compact && !fullscreen ? 'h-auto w-full min-w-[920px]' : 'h-auto w-full min-w-[1100px]'}
            role="img"
            aria-label="Cakupan pemeriksaan kehamilan K1, K4, K6 per kabupaten/kota"
          >
            <rect x="0" y="0" width={WIDTH} height={height} fill="transparent" />
            {ticks.map((tick) => (
              <g key={tick}>
                <line
                  x1={x(tick)}
                  x2={x(tick)}
                  y1={24}
                  y2={height - 8}
                  stroke={tick === 100 ? 'rgba(24,44,43,0.22)' : 'rgba(24,44,43,0.08)'}
                  strokeDasharray={tick === 100 ? '3 3' : '2 4'}
                />
                <text x={x(tick)} y={16} textAnchor="middle" fontSize="8" fill="#6d7268">
                  {tick}%
                </text>
              </g>
            ))}
            <text x={x(100) + 4} y={height - 1} fontSize="7.5" fill="#6d7268">
              target 100%
            </text>

            <text x="8" y="16" fontSize="8" fontWeight="700" fill="#6d7268" letterSpacing="1">
              WILAYAH
            </text>
            <text x={LEFT + TRACK + 18} y="16" fontSize="8" fontWeight="700" fill="#6d7268">
              K1
            </text>
            <text x={LEFT + TRACK + 48} y="16" fontSize="8" fontWeight="700" fill="#6d7268">
              K4
            </text>
            <text x={LEFT + TRACK + 78} y="16" fontSize="8" fontWeight="700" fill="#6d7268">
              K6
            </text>

            {province ? (
              <g>
                <rect x="0" y="26" width={WIDTH} height="28" rx="4" fill="rgba(24,44,43,0.045)" />
                <text x="8" y="44" fontSize="9.5" fontWeight="700" fill="#182c2b">
                  JABAR
                </text>
                <line
                  x1={province.k1 !== null ? x(province.k1) : 0}
                  x2={province.k6 !== null ? x(province.k6) : province.k4 !== null ? x(province.k4) : 0}
                  y1="40"
                  y2="40"
                  stroke="#9e9687"
                  strokeWidth="2"
                />
                {province.k1 !== null ? <circle cx={x(province.k1)} cy="40" r="4" fill={COLORS.k1} /> : null}
                {province.k4 !== null ? <circle cx={x(province.k4)} cy="40" r="4" fill={COLORS.k4} /> : null}
                {province.k6 !== null ? <circle cx={x(province.k6)} cy="40" r="4" fill={COLORS.k6} /> : null}
                <text x={LEFT + TRACK + 18} y="43" fontSize="7.5" fill="#40504d">
                  {clampLabel(province.k1)}
                </text>
                <text x={LEFT + TRACK + 48} y="43" fontSize="7.5" fill="#40504d">
                  {clampLabel(province.k4)}
                </text>
                <text x={LEFT + TRACK + 78} y="43" fontSize="7.5" fill="#40504d">
                  {clampLabel(province.k6)}
                </text>
              </g>
            ) : null}

            {displayRows.map((record, index) => {
              const region = regionMap.get(record.code)
              const yPos = rowStart + index * rowHeight
              const values = [record.k1, record.k4, record.k6]
              const title = [
                region?.shortName ?? record.code,
                `K1 ${clampLabel(record.k1)}%`,
                `K4 ${clampLabel(record.k4)}%`,
                `K6 ${clampLabel(record.k6)}%`,
              ]
                .filter(Boolean)
                .join(' · ')
              return (
                <g
                  key={record.code}
                  role="button"
                  tabIndex={0}
                  aria-label={title}
                  onClick={() => onSelectRegion(record.code)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') onSelectRegion(record.code)
                  }}
                  className="cursor-pointer"
                >
                  <title>{title}</title>
                  <rect
                    x="0"
                    y={yPos - (rowHeight - 3) / 2 - 1}
                    width={WIDTH}
                    height={rowHeight - 3}
                    rx="4"
                    fill={activeCode === record.code ? 'rgba(243,225,195,0.45)' : 'transparent'}
                  />
                  <text x="8" y={yPos + 3} fontSize={compact && !fullscreen ? 8 : 9.5} fontWeight={activeCode === record.code ? 700 : 500} fill="#40504d">
                    {region?.shortName ?? record.code}
                  </text>
                  {record.k1 !== null && record.k4 !== null ? (
                    <line
                      x1={x(record.k1)}
                      x2={x(record.k4)}
                      y1={yPos}
                      y2={yPos}
                      stroke="#c9c1b2"
                      strokeWidth="2"
                    />
                  ) : null}
                  {record.k4 !== null && record.k6 !== null ? (
                    <line
                      x1={x(record.k4)}
                      x2={x(record.k6)}
                      y1={yPos}
                      y2={yPos}
                      stroke="#c9c1b2"
                      strokeWidth="2"
                    />
                  ) : null}
                  {record.k1 !== null ? <circle cx={x(record.k1)} cy={yPos} r={compact ? 3.1 : 3.8} fill={COLORS.k1} /> : null}
                  {record.k4 !== null ? <circle cx={x(record.k4)} cy={yPos} r={compact ? 3.1 : 3.8} fill={COLORS.k4} /> : null}
                  {record.k6 !== null ? <circle cx={x(record.k6)} cy={yPos} r={compact ? 3.1 : 3.8} fill={COLORS.k6} /> : null}

                  {values.map((value, valueIndex) => (
                    <text
                      key={valueIndex}
                      x={LEFT + TRACK + 18 + valueIndex * 30}
                      y={yPos + 3}
                      fontSize={compact && !fullscreen ? 6.8 : 7.5}
                      fill="#6d7268"
                    >
                      {value === null ? '—' : clampLabel(value)}
                    </text>
                  ))}
                </g>
              )
            })}
          </svg>
        </div>
        </>
      ) : (
        <EmptyState
          title="Tidak ada wilayah pada filter ini"
          body="Pilih wilayah yang memiliki data kunjungan pada tahun tersebut, atau ubah tahun."
        />
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line-soft pt-2">
        <div className="flex flex-wrap items-center gap-3 text-[9.5px] text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: COLORS.k1 }} /> K1
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: COLORS.k4 }} /> K4
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: COLORS.k6 }} /> K6
          </span>
        </div>
        <span className="text-[9px] text-muted">
          {rows.length} daerah · geser untuk semua
        </span>
      </div>
    </ChartCard>
  )
}
