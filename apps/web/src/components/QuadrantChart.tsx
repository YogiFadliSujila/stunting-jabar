import { useMemo, useState } from 'react'
import type { EChartsCoreOption } from 'echarts/core'
import type { Insight, Region, StuntingRecord } from '../lib/types'
import { QUADRANTS, formatFieldValue, quadrantForValues, thresholdsFor, type QuadrantKey } from '../lib/metrics'
import { useECharts } from '../lib/useECharts'
import { ChartCard, EmptyState, LegendDots, SegmentedControl } from './ui'
import { fmtCompact, fmtNumber, fmtPct } from '../lib/format'

const QUADRANT_ORDER: QuadrantKey[] = ['priority', 'prevalence', 'burden', 'lower']

export function QuadrantChart({
  records,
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
  const thresholds = useMemo(() => thresholdsFor(records), [records])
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
          prevalence: record.stuntingPrevalence,
          count: record.stuntingCount,
          quadrant,
        }
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
  }, [records, regionByCode, thresholds])

  const option = useMemo<EChartsCoreOption>(() => {
    if (!points.length || thresholds.medianPrevalence === null || thresholds.medianCount === null) return {}
    const maxX = Math.max(...points.map((point) => point.prevalence))
    const minX = Math.min(...points.map((point) => point.prevalence))
    const countVals = points.map((point) => point.count)
    const maxY = Math.max(...countVals)
    const minY = Math.min(...countVals)
    const xMin = Math.max(0, Math.floor((minX - 0.8) * 10) / 10)
    const xMax = Math.ceil((maxX + 1.2) * 10) / 10
    const priorityLabelCodes = new Set(
      points
        .filter((point) => point.quadrant === 'priority')
        .sort((a, b) => b.prevalence - a.prevalence)
        .slice(0, 5)
        .map((point) => point.code),
    )
    return {
      animationDuration: 320,
      grid: { left: 8, right: 16, top: 14, bottom: 8, containLabel: true },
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
          return `<div style="font-weight:700;margin-bottom:4px">${point.name}</div>
            <div style="font-size:15px;font-weight:700">${fmtPct(point.prevalence, 2)}</div>
            <div style="font-size:10px;color:#6d7268">${fmtNumber(point.count, 0)} balita stunting</div>
            <div style="margin-top:5px;display:inline-block;border-radius:999px;padding:2px 7px;font-size:9px;font-weight:700;color:#fff;background:${q.color}">${q.label}</div>
            <div style="margin-top:6px;font-size:9px;color:#6d7268">Klik untuk profil wilayah</div>`
        },
      },
      xAxis: {
        type: 'value',
        min: xMin,
        max: xMax,
        name: 'Prevalensi (%)',
        nameLocation: 'middle',
        nameGap: compact && !fullscreen ? 22 : 26,
        nameTextStyle: { color: '#6d7268', fontSize: compact && !fullscreen ? 8.5 : 10, fontFamily: 'Inter Variable, Inter, sans-serif' },
        axisLabel: { color: '#6d7268', fontSize: compact && !fullscreen ? 8 : 9.5, formatter: (value: number) => `${value}%` },
        splitLine: { lineStyle: { color: '#e9e2d6', type: 'dashed' } },
        axisLine: { lineStyle: { color: '#d5ccbd' } },
      },
      yAxis: {
        type: scale,
        min: scale === 'log' ? Math.max(100, Math.pow(10, Math.floor(Math.log10(Math.max(1, minY))))) : 0,
        max: scale === 'log' ? Math.pow(10, Math.ceil(Math.log10(Math.max(10, maxY * 1.15)))) : maxY * 1.15,
        name: scale === 'log' ? 'Jumlah balita (log)' : 'Jumlah balita',
        nameTextStyle: { color: '#6d7268', fontSize: compact && !fullscreen ? 8.5 : 10, fontFamily: 'Inter Variable, Inter, sans-serif' },
        axisLabel: {
          color: '#6d7268',
          fontSize: compact && !fullscreen ? 8 : 9.5,
          formatter: (value: number) => (value >= 1000 ? `${fmtNumber(value / 1000, 0)} rb` : fmtNumber(value, 0)),
        },
        splitLine: { lineStyle: { color: '#e9e2d6', type: 'dashed' } },
        axisLine: { show: false },
      },
      series: [
        {
          type: 'scatter',
          data: points.map((point) => ({
            name: point.name,
            code: point.code,
            value: [point.prevalence, point.count],
            quadrant: point.quadrant,
            itemStyle: {
              color: QUADRANTS[point.quadrant].color,
              borderColor: activeCode === point.code ? '#182c2b' : '#ffffff',
              borderWidth: activeCode === point.code ? 2 : 0.9,
              opacity: 0.88,
            },
            label: {
              show: !compact && priorityLabelCodes.has(point.code),
              formatter: point.shortName,
              position: 'top',
              distance: 4,
              color: '#40504d',
              fontSize: 8.5,
              fontFamily: 'Inter Variable, Inter, sans-serif',
            },
          })),
          symbolSize: (value: any, params: any) => {
            const q = params?.data?.quadrant as QuadrantKey | undefined
            return q === 'priority' ? (compact && !fullscreen ? 11 : 13) : compact && !fullscreen ? 8 : 10
          },
          labelLayout: { moveOverlap: 'shiftY' },
          emphasis: { scale: 1.25, label: { show: true, color: '#182c2b', fontSize: 9 } },
          markLine: {
            silent: true,
            symbol: 'none',
            animation: false,
            lineStyle: { color: '#9ca3af', type: 'dashed', width: 1.1 },
            label: { show: false },
            data: [{ xAxis: thresholds.medianPrevalence }, { yAxis: thresholds.medianCount }],
          },
          cursor: 'pointer',
        },
      ],
    }
  }, [points, thresholds, scale, activeCode, compact, fullscreen])

  const { containerRef } = useECharts(option, (event) => {
    const code = event.data?.code
    if (typeof code === 'string') onSelectRegion(code)
  })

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
          : 'Garis putus-putus = median wilayah terfilter. Kuadran kanan-atas adalah daerah dengan prevalensi dan beban absolut sama-sama tinggi.'
      }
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
      <div className="mb-1.5 flex shrink-0 flex-wrap items-center justify-between gap-1.5">
        <LegendDots
          items={QUADRANT_ORDER.map((key) => ({ label: QUADRANTS[key].label, color: QUADRANTS[key].color }))}
          className="gap-x-2.5 gap-y-1 text-[9px] 2xl:text-[10px]"
        />
        <span className="hidden text-[9px] text-muted sm:inline tnum">
          median {fmtPct(thresholds.medianPrevalence, 2)} · {fmtCompact(thresholds.medianCount)}
        </span>
      </div>
      {points.length ? (
        <div
          ref={containerRef}
          className={fullscreen || compact ? 'min-h-0 w-full flex-1' : 'h-[420px] w-full'}
          role="img"
          aria-label={`Kuadran prioritas ${year}`}
        />
      ) : (
        <EmptyState title="Data kuadran belum tersedia" body="Tidak ada daerah dengan prevalensi dan jumlah balita stunting yang valid pada filter ini." />
      )}
    </ChartCard>
  )
}
