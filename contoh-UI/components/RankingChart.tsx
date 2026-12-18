import { useMemo, useState } from 'react'
import type { EChartsCoreOption } from 'echarts/core'
import type { Lens, MapMode, StuntingRecord } from '../lib/types'
import { lensPrevalence } from '../lib/metrics'
import { fmtCompact, fmtNumber, fmtPct, fmtRatio } from '../lib/format'
import { interpolateRamp, RISK_RAMP, RATIO_RAMP, GAP_RAMP, whoColor } from '../lib/colors'
import { flagShortLabel } from '../lib/flags'
import { useECharts } from '../lib/useECharts'
import { ChartCard, EmptyState, SegmentedControl } from './ui'

function rankValue(record: StuntingRecord, mode: MapMode, lens: Lens): number | null {
  if (mode === 'prevalence') return lensPrevalence(record, lens)
  if (mode === 'recorded') return record.recordedCount
  if (mode === 'estimated') return record.estimatedBurden
  if (mode === 'ratio') return record.recordingRatio
  return record.surveyProgramGap
}

function formatValue(value: number, mode: MapMode): string {
  if (mode === 'prevalence') return fmtPct(value)
  if (mode === 'recorded' || mode === 'estimated') return fmtCompact(value)
  if (mode === 'ratio') return fmtRatio(value)
  return `${fmtNumber(value, 1)} poin`
}

function barColor(value: number, mode: MapMode, values: number[]): string {
  if (mode === 'prevalence') return whoColor(value)
  if (mode === 'ratio') return interpolateRamp(RATIO_RAMP, value)
  if (mode === 'gap') return interpolateRamp(GAP_RAMP, Math.min(1, value / 35))
  const max = Math.max(...values, 1)
  return interpolateRamp(RISK_RAMP, Math.min(1, value / max))
}

const MODE_TITLE: Record<MapMode, string> = {
  prevalence: 'Angka stunting',
  recorded: 'Kasus tercatat',
  estimated: 'Perkiraan kasus',
  ratio: 'Cakupan pencatatan',
  gap: 'Selisih sumber',
}

export function RankingChart({
  records,
  lens,
  mode,
  year,
  threshold,
  onSelectRegion,
  activeCode,
  showFlags,
  regionName,
  compact = false,
  onExpand,
  fullscreen = false,
}: {
  records: StuntingRecord[]
  lens: Lens
  mode: MapMode
  year: number
  threshold: number
  onSelectRegion: (code: string) => void
  activeCode: string | null
  showFlags: boolean
  regionName: (code: string) => string
  compact?: boolean
  onExpand?: () => void
  fullscreen?: boolean
}) {
  const [view, setView] = useState<'priority' | 'best'>('priority')
  const [limit, setLimit] = useState(compact ? 'all' : '15')

  const rows = useMemo(() => {
    const valid = records
      .map((record) => ({ record, value: rankValue(record, mode, lens) }))
      .filter((entry): entry is { record: StuntingRecord; value: number } => entry.value !== null)
    const worseIsHigher = mode !== 'ratio'
    const direction = view === 'priority' ? (worseIsHigher ? -1 : 1) : worseIsHigher ? 1 : -1
    const sorted = valid.sort((a, b) => direction * (a.value - b.value))
    const size = limit === 'all' ? sorted.length : Number(limit)
    return sorted.slice(0, size)
  }, [records, mode, lens, view, limit])

  const option = useMemo<EChartsCoreOption>(() => {
    if (!rows.length) return {}
    const values = rows.map((row) => row.value)
    const names = rows.map((row) => regionName(row.record.code))
    return {
      animationDuration: 300,
      grid: fullscreen
        ? { left: 112, right: 58, top: 12, bottom: 28 }
        : compact
          ? { left: 88, right: 44, top: 8, bottom: 20 }
          : { left: 112, right: 58, top: 12, bottom: 28 },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: '#fbf8f1',
        borderColor: '#ddd4c5',
        borderWidth: 1,
        textStyle: { color: '#182c2b', fontSize: 11, fontFamily: 'Inter Variable, Inter, sans-serif' },
        formatter: (params: unknown) => {
          const entries = Array.isArray(params) ? params : [params]
          const first = entries[0] as { dataIndex?: number } | undefined
          const index = first?.dataIndex ?? 0
          const row = rows[index]
          if (!row) return ''
          const flags = showFlags ? row.record.flags.slice(0, 3) : []
          return `<div style="min-width:190px;padding:9px 11px;font-family:Inter Variable,Inter,sans-serif">
            <div style="font-weight:700;font-size:12px">${regionName(row.record.code)}</div>
            <div style="margin-top:4px;font-size:17px;font-weight:700">${formatValue(row.value, mode)}</div>
            ${flags.length ? `<div style="margin-top:5px;font-size:9px;color:#b4731f">⚠ ${flags.map(flagShortLabel).join(' · ')}</div>` : ''}
            <div style="margin-top:5px;font-size:9px;color:#6d7268">Klik untuk profil wilayah</div>
          </div>`
        },
      },
      xAxis: {
        type: 'value',
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: { lineStyle: { color: 'rgba(24,44,43,0.08)', type: 'dashed' } },
        axisLabel: {
          color: '#6d7268',
          fontSize: compact && !fullscreen ? 8 : 9,
          formatter: (value: number) =>
            mode === 'prevalence' || mode === 'gap'
              ? `${value}%`
              : mode === 'ratio'
                ? `${Math.round(value * 100)}%`
                : fmtCompact(value),
        },
      },
      yAxis: {
        type: 'category',
        inverse: true,
        data: names,
        axisTick: { show: false },
        axisLine: { show: false },
        axisLabel: {
          color: '#40504d',
          fontSize: compact && !fullscreen ? 8.5 : 9.5,
          width: compact && !fullscreen ? 78 : 100,
          overflow: 'truncate',
        },
      },
      series: [
        {
          type: 'bar',
          data: rows.map((row) => ({
            value: row.value,
            itemStyle: {
              color: barColor(row.value, mode, values),
              borderRadius: [0, 4, 4, 0],
              borderColor: activeCode === row.record.code ? '#182c2b' : 'transparent',
              borderWidth: activeCode === row.record.code ? 1.5 : 0,
            },
          })),
          barWidth: compact && !fullscreen ? 10 : 13,
          label: {
            show: true,
            position: 'right',
            color: '#40504d',
            fontSize: compact && !fullscreen ? 8 : 9,
            formatter: (params: { value?: number }) =>
              params.value === undefined ? '' : formatValue(params.value, mode),
          },
          markLine:
            mode === 'prevalence'
              ? {
                  silent: true,
                  symbol: 'none',
                  lineStyle: { color: '#182c2b', type: 'dashed', width: 1, opacity: 0.55 },
                  label: {
                    show: !compact,
                    formatter: `Ambang ${fmtPct(threshold)}`,
                    color: '#40504d',
                    fontSize: 8.5,
                    position: 'insideEndTop',
                  },
                  data: [{ xAxis: threshold }],
                }
              : undefined,
        },
      ],
    }
  }, [rows, mode, threshold, activeCode, showFlags, regionName, compact, fullscreen])

  const { containerRef } = useECharts(option, (event) => {
    const index = (event as { dataIndex?: number }).dataIndex
    if (typeof index === 'number') {
      const row = rows[index]
      if (row) onSelectRegion(row.record.code)
    }
  })

  const rankingInsight =
    compact && rows.length
      ? (() => {
          const top = rows[0]
          const name = regionName(top.record.code)
          const value = formatValue(top.value, mode)
          if (mode === 'ratio') {
            return view === 'priority' ? `Paling rendah: ${name}, ${value}.` : `Paling lengkap: ${name}, ${value}.`
          }
          if (mode === 'gap') {
            return view === 'priority' ? `Selisih terbesar: ${name}, ${value}.` : `Selisih terkecil: ${name}, ${value}.`
          }
          if (mode === 'recorded' || mode === 'estimated') {
            return view === 'priority' ? `Terbanyak: ${name}, ${value}.` : `Tersedikit: ${name}, ${value}.`
          }
          return view === 'priority' ? `Tertinggi: ${name}, ${value}.` : `Terendah: ${name}, ${value}.`
        })()
      : undefined

  const compactTitle =
    mode === 'ratio'
      ? view === 'priority'
        ? 'Pencatatan terendah'
        : 'Pencatatan terlengkap'
      : mode === 'gap'
        ? view === 'priority'
          ? 'Selisih terbesar'
          : 'Selisih terkecil'
        : mode === 'recorded'
          ? view === 'priority'
            ? 'Kasus tercatat terbanyak'
            : 'Kasus tercatat tersedikit'
          : mode === 'estimated'
            ? view === 'priority'
              ? 'Perkiraan kasus terbanyak'
              : 'Perkiraan kasus tersedikit'
            : view === 'priority'
              ? 'Angka stunting tertinggi'
              : 'Angka stunting terendah'

  return (
    <ChartCard
      compact={compact}
      fullscreen={fullscreen}
      onExpand={onExpand}
      insight={rankingInsight}
      title={compact ? compactTitle : `Peringkat ${MODE_TITLE[mode].toLowerCase()}`}
      subtitle={compact ? undefined : `${view === 'priority' ? 'Perlu perhatian' : 'Capaian terbaik'} · ${lens === 'survey' ? 'data survei' : 'data program'}`}
      actions={
        <div className="flex flex-wrap items-center gap-1.5">
          <SegmentedControl
            value={view}
            label="Urutan peringkat"
            options={[
              { value: 'priority', label: 'Perlu perhatian' },
              { value: 'best', label: 'Terbaik' },
            ]}
            onChange={(value) => setView(value as 'priority' | 'best')}
            size="sm"
          />
          {!compact ? (
            <select
              value={limit}
              onChange={(event) => setLimit(event.target.value)}
              className="h-8 rounded-md border border-line bg-white/70 px-2 text-[10px] font-semibold text-ink outline-none focus:border-teal"
              aria-label="Jumlah wilayah yang ditampilkan"
            >
              <option value="10">10</option>
              <option value="15">15</option>
              <option value="all">Semua</option>
            </select>
          ) : null}
        </div>
      }
      caption={
        compact ? undefined : (
          <span>
            Nilai: {MODE_TITLE[mode].toLowerCase()}, {year}.{' '}
            {mode === 'prevalence' ? `Garis putus-putus = ambang ${fmtPct(threshold)}. ` : ''}
            Sumber:{' '}
            {mode === 'prevalence'
              ? lens === 'survey'
                ? 'SSGI/SKI'
                : 'e-PPGBM'
              : mode === 'recorded'
                ? 'e-PPGBM'
                : mode === 'estimated'
                  ? 'SSGI/SKI × balita ditimbang'
                  : 'SSGI/SKI + e-PPGBM'}. Klik batang untuk profil; tabel ada di Metodologi.
          </span>
        )
      }
      bodyClassName="flex min-h-0 flex-col"
    >
      {rows.length ? (
        compact ? (
          <div className="min-h-0 flex-1 overflow-y-auto pr-1">
            <div
              ref={containerRef}
              role="img"
              aria-label={`Peringkat ${MODE_TITLE[mode]} ${year}`}
              style={{ height: fullscreen ? Math.max(240, rows.length * 25 + 46) : Math.max(190, rows.length * 21 + 34) }}
              className="w-full min-w-0"
            />
          </div>
        ) : (
          <div
            ref={containerRef}
            role="img"
            aria-label={`Peringkat ${MODE_TITLE[mode]} ${year}`}
            style={{ height: Math.max(240, rows.length * 25 + 46) }}
            className="w-full min-w-0"
          />
        )
      ) : (
        <EmptyState
          title="Tidak ada nilai untuk ditampilkan"
          body="Metrik ini tidak tersedia pada kombinasi tahun, lensa, dan filter wilayah yang dipilih. Coba tahun lain atau ubah filter."
        />
      )}
    </ChartCard>
  )
}
