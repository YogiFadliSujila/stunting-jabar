import { useMemo, useState } from 'react'
import type { EChartsCoreOption } from 'echarts/core'
import type { Insight, Region, StuntingRecord } from '../lib/types'
import { JENIS_COLORS } from '../lib/colors'
import {
  QUADRANTS,
  formatFieldValue,
  quadrantForValues,
  thresholdsFor,
  type QuadrantKey,
} from '../lib/metrics'
import { cn } from '../lib/cn'
import { fmtCompact, fmtNumber, fmtPct } from '../lib/format'
import { useECharts } from '../lib/useECharts'
import { ChartCard, EmptyState, LegendDots, SegmentedControl } from './ui'

const LOG_TICKS = [500, 1000, 2000, 5000, 10000, 20000, 50000]

function formatCountTick(value: number): string {
  if (value >= 1000) {
    const inThousands = value / 1000
    return `${Number.isInteger(inThousands) ? fmtNumber(inThousands, 0) : fmtNumber(inThousands, 1)} rb`
  }
  return fmtNumber(value, 0)
}

export function QuadrantChart({
  records,
  allRecords,
  regions,
  year,
  onSelectRegion,
  activeCode,
  insight,
  compact = false,
  fullscreen = false,
  onExpand,
}: {
  records: StuntingRecord[]
  /** Semua 27 kab/kota tahun terpilih; dipakai untuk ambang median provinsi. */
  allRecords: StuntingRecord[]
  regions: Region[]
  year: number
  onSelectRegion: (code: string) => void
  activeCode: string | null
  insight: Insight
  compact?: boolean
  fullscreen?: boolean
  onExpand?: () => void
}) {
  const [scale, setScale] = useState<'log' | 'linear'>('log')
  const regionByCode = useMemo(() => new Map(regions.map((region) => [region.code, region])), [regions])
  const thresholds = useMemo(() => thresholdsFor(allRecords), [allRecords])

  const points = useMemo(() => {
    return records
      .map((record) => {
        const region = regionByCode.get(record.code)
        if (!region || record.stuntingPrevalence === null || record.stuntingCount === null) return null
        const quadrant = quadrantForValues(record.stuntingPrevalence, record.stuntingCount, thresholds)
        if (!quadrant) return null
        return {
          code: record.code,
          name: region.shortName,
          shortName: region.shortName,
          type: region.type,
          prevalence: record.stuntingPrevalence,
          count: record.stuntingCount,
          quadrant,
        }
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
  }, [records, regionByCode, thresholds])

  const priorityPoints = useMemo(
    () => points.filter((point) => point.quadrant === 'priority').sort((a, b) => b.prevalence - a.prevalence),
    [points],
  )
  const priorityCodes = useMemo(() => new Set(points.filter((point) => point.quadrant === 'priority').map((point) => point.code)), [points])
  const priorityRank = useMemo(() => new Map(priorityPoints.map((point, index) => [point.code, index])), [priorityPoints])
  const priorityCount = priorityPoints.length
  const isCompactChart = compact && !fullscreen

  const option = useMemo<EChartsCoreOption>(() => {
    if (!points.length || thresholds.medianPrevalence === null || thresholds.medianCount === null) return {}
    const maxX = Math.max(...points.map((point) => point.prevalence))
    const maxCount = Math.max(...points.map((point) => point.count))
    const xMax = Math.max(20, Math.ceil((maxX + 0.4) / 2.5) * 2.5)
    const logMax = maxCount > 25000 ? 50000 : maxCount > 12000 ? 25000 : 50000
    const logTicks = LOG_TICKS.filter((tick) => tick <= logMax)
    const isCompactChart = compact && !fullscreen
    const labelFont = isCompactChart ? 7.3 : 9.2

    return {
      animationDuration: 320,
      grid: { left: 6, right: 12, top: 8, bottom: 6, containLabel: true },
      tooltip: {
        trigger: 'item',
        backgroundColor: '#fbf8f1',
        borderColor: '#ddd4c5',
        borderWidth: 1,
        padding: [8, 10],
        textStyle: { color: '#182c2b', fontSize: 11, fontFamily: 'Inter Variable, Inter, sans-serif' },
        formatter: (params: any) => {
          const point = points.find((entry) => entry.code === params?.data?.code)
          if (!point) return ''
          const q = QUADRANTS[point.quadrant]
          const jenisLabel = point.type === 'kota' ? 'Kota' : 'Kabupaten'
          const jenisColor = JENIS_COLORS[point.type]
          return `<div style="display:flex;justify-content:space-between;gap:12px;align-items:center;margin-bottom:4px">
              <span style="font-weight:700">${point.name}</span>
              <span style="display:inline-flex;align-items:center;gap:4px;font-size:9px;color:#6d7268"><span style="width:7px;height:7px;border-radius:999px;background:${jenisColor};display:inline-block"></span>${jenisLabel}</span>
            </div>
            <div style="font-size:15px;font-weight:700">${fmtPct(point.prevalence, 2)}</div>
            <div style="font-size:10px;color:#6d7268">${fmtNumber(point.count, 0)} balita stunting</div>
            <div style="margin-top:5px;display:inline-block;border-radius:999px;padding:2px 7px;font-size:9px;font-weight:700;color:#fff;background:${q.color}">${q.label}</div>
            <div style="margin-top:6px;font-size:9px;color:#6d7268">Median provinsi: ${fmtPct(thresholds.medianPrevalence, 2)} · ${fmtNumber(thresholds.medianCount, 0)} balita</div>
            <div style="margin-top:5px;font-size:9px;color:#6d7268">Klik untuk profil wilayah</div>`
        },
      },
      xAxis: {
        type: 'value',
        min: 0,
        max: xMax,
        interval: 2.5,
        name: `Persentase balita stunting ${year} (%)`,
        nameLocation: 'middle',
        nameGap: isCompactChart ? 20 : 26,
        nameTextStyle: {
          color: '#40504d',
          fontSize: isCompactChart ? 8 : 10,
          fontWeight: 600,
          fontFamily: 'Inter Variable, Inter, sans-serif',
        },
        axisLabel: {
          color: '#6d7268',
          fontSize: isCompactChart ? 7.4 : 9.5,
          hideOverlap: true,
          formatter: (value: number) => `${fmtNumber(value, Number.isInteger(value) ? 0 : 1)}%`,
        },
        splitLine: { lineStyle: { color: '#e9e2d6', type: 'dashed' } },
        axisLine: { lineStyle: { color: '#d5ccbd' } },
      },
      yAxis:
        scale === 'log'
          ? {
              type: 'log',
              min: 300,
              max: logMax,
              name: `Jumlah balita stunting ${year}\n(skala log; ribuan)`,
              nameLocation: 'middle',
              nameGap: isCompactChart ? 30 : 42,
              nameTextStyle: {
                color: '#40504d',
                fontSize: isCompactChart ? 7.8 : 10,
                fontWeight: 600,
                lineHeight: isCompactChart ? 10 : 13,
                fontFamily: 'Inter Variable, Inter, sans-serif',
              },
              axisLabel: {
                color: '#6d7268',
                fontSize: isCompactChart ? 7.4 : 9.5,
                customValues: logTicks,
                formatter: (value: number) => formatCountTick(value),
              },
              splitLine: { lineStyle: { color: '#e9e2d6', type: 'dashed' } },
              axisLine: { show: false },
            }
          : {
              type: 'value',
              min: 0,
              max: Math.ceil((maxCount * 1.12) / 5000) * 5000,
              splitNumber: 4,
              name: `Jumlah balita stunting ${year}\n(ribuan)`,
              nameLocation: 'middle',
              nameGap: isCompactChart ? 30 : 42,
              nameTextStyle: {
                color: '#40504d',
                fontSize: isCompactChart ? 7.8 : 10,
                fontWeight: 600,
                lineHeight: isCompactChart ? 10 : 13,
                fontFamily: 'Inter Variable, Inter, sans-serif',
              },
              axisLabel: {
                color: '#6d7268',
                fontSize: isCompactChart ? 7.4 : 9.5,
                formatter: (value: number) => (value >= 1000 ? `${fmtNumber(value / 1000, 0)} rb` : fmtNumber(value, 0)),
              },
              splitLine: { lineStyle: { color: '#e9e2d6', type: 'dashed' } },
              axisLine: { show: false },
            },
      series: [
        {
          type: 'scatter',
          data: points.map((point) => {
            const isPriority = priorityCodes.has(point.code)
            const rank = priorityRank.get(point.code)
            const showLabel =
              activeCode === point.code || (isPriority && (!isCompactChart || (rank !== undefined && rank < 3)))
            return {
              name: point.name,
              code: point.code,
              value: [point.prevalence, point.count],
              quadrant: point.quadrant,
              itemStyle: {
                color: JENIS_COLORS[point.type],
                borderColor: activeCode === point.code ? '#182c2b' : isPriority ? '#182c2b' : '#ffffff',
                borderWidth: activeCode === point.code ? 2.2 : isPriority ? 1.1 : 0.9,
                opacity: 0.94,
              },
              label: {
                show: showLabel,
                formatter: point.shortName,
                position: 'top',
                distance: 3,
                color: '#40504d',
                fontSize: labelFont,
                fontWeight: isPriority ? 600 : 400,
                fontFamily: 'Inter Variable, Inter, sans-serif',
              },
            }
          }),
          symbolSize: (_value: any, params: any) => {
            const code = params?.data?.code as string | undefined
            const isPriority = code ? priorityCodes.has(code) : false
            if (activeCode && code === activeCode) return isCompactChart ? 11 : 15
            return isCompactChart ? (isPriority ? 8.5 : 7.5) : isPriority ? 13 : 11
          },
          labelLayout: { moveOverlap: 'shiftY', hideOverlap: false },
          emphasis: { scale: 1.2, label: { show: true, color: '#182c2b', fontSize: isCompactChart ? 8 : 10, fontWeight: 700 } },
          markLine: {
            silent: true,
            symbol: 'none',
            animation: false,
            lineStyle: { color: '#6d7268', type: 'dashed', width: 1.2 },
            label: { show: false },
            data: [{ xAxis: thresholds.medianPrevalence }, { yAxis: thresholds.medianCount }],
          },
          cursor: 'pointer',
          z: 3,
        },
      ],
    }
  }, [points, thresholds, scale, activeCode, compact, fullscreen, priorityCodes, priorityRank, isCompactChart, year])

  const { containerRef } = useECharts(option, (event) => {
    const code = event.data?.code
    if (typeof code === 'string') onSelectRegion(code)
  })

  const chipBase =
    'pointer-events-none absolute max-w-[42%] rounded-md border px-1.5 py-1 text-[7.4px] font-medium leading-[1.25] 2xl:text-[8.5px]'
  const neutralChip = 'border-line-soft bg-white/80 text-ink-soft'
  const warmChip = 'border-amber/35 bg-amber-soft/70 text-ink'
  const caption = `Garis putus-putus = median 27 kab/kota (prevalensi ${fmtPct(thresholds.medianPrevalence, 2)}%; jumlah ${fmtNumber(thresholds.medianCount, 0)}). Kuadran kanan-atas (${priorityCount} daerah) diberi label prioritas.`

  return (
    <ChartCard
      compact={compact}
      fullscreen={fullscreen}
      onExpand={onExpand}
      insight={insight}
      title={compact ? 'Prioritas penanganan' : 'Prioritas daerah: prevalensi vs jumlah balita'}
      subtitle={
        compact
          ? undefined
          : `Kuadran prioritas: prevalensi vs beban absolut stunting, ${year}. Warna titik mengikuti jenis wilayah; label hanya untuk daerah prioritas (di atas median provinsi).`
      }
      caption={compact ? undefined : caption}
      actions={
        <SegmentedControl
          value={scale}
          label="Skala jumlah balita"
          options={[
            { value: 'log', label: 'Log' },
            { value: 'linear', label: 'Linear' },
          ]}
          onChange={(value) => setScale(value as 'log' | 'linear')}
          size="sm"
        />
      }
      bodyClassName="flex min-h-0 flex-col"
    >
      <div className="mb-1.5 flex shrink-0 flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <LegendDots
            items={[
              { label: 'Kabupaten', color: JENIS_COLORS.kabupaten },
              { label: 'Kota', color: JENIS_COLORS.kota },
            ]}
            className="gap-x-2.5 gap-y-1 text-[9px] 2xl:text-[10px]"
          />
          <span className="hidden items-center gap-1 text-[9px] text-muted sm:inline-flex">
            <span className="h-2 w-2 rounded-full border border-ink bg-white" />{' '}
            {isCompactChart ? 'label = 3 prioritas teratas' : 'label = seluruh prioritas'}
          </span>
        </div>
        <span className="tnum text-[9px] text-muted">
          median {fmtPct(thresholds.medianPrevalence, 2)}% · {fmtCompact(thresholds.medianCount)}
        </span>
      </div>
      {points.length ? (
        <div
          className={cn(
            'relative min-h-0 w-full',
            fullscreen || compact ? 'flex-1' : 'h-[470px]',
          )}
        >
          <div
            ref={containerRef}
            className="h-full min-h-[210px] w-full"
            role="img"
            aria-label={`Kuadran prioritas ${year}`}
          />
          <div className="pointer-events-none absolute inset-0">
            <span className={cn(chipBase, neutralChip, 'left-[46px] top-1.5')}>
              Prevalensi rendah
              <br />
              beban tinggi
            </span>
            <span className={cn(chipBase, warmChip, 'right-2 top-1.5 text-right')}>
              Prevalensi tinggi
              <br />
              beban tinggi
            </span>
            <span className={cn(chipBase, neutralChip, 'bottom-[30px] left-[46px]')}>
              Prevalensi rendah
              <br />
              beban rendah
            </span>
            <span className={cn(chipBase, neutralChip, 'bottom-[30px] right-2 text-right')}>
              Prevalensi tinggi
              <br />
              beban rendah
            </span>
          </div>
        </div>
      ) : (
        <EmptyState title="Data kuadran belum tersedia" body="Tidak ada daerah dengan prevalensi dan jumlah balita stunting yang valid pada filter ini." />
      )}
    </ChartCard>
  )
}
