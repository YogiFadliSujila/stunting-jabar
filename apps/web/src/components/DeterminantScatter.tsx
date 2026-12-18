import { useMemo, useState } from 'react'
import type { EChartsCoreOption } from 'echarts/core'
import type { AreaType, Dashboard, DeterminantKey, Region, ScatterMode } from '../lib/types'
import { DETERMINANT_GROUPS, FIELD_META, GLOSSARY_TEXT, fieldLabelLong, scatterRecords } from '../lib/metrics'
import { fmtNumber, fmtPct } from '../lib/format'
import { insightScatter } from '../lib/storytelling'
import { useECharts } from '../lib/useECharts'
import { ChartCard, EmptyState, SegmentedControl } from './ui'
import { FilterSelect } from './FilterSelect'

export function DeterminantScatter({
  dashboard,
  year,
  determinant,
  onDeterminantChange,
  regions,
  areaType,
  selectedCodes,
  onSelectRegion,
  activeCode,
  compact = false,
  fullscreen = false,
  onExpand,
}: {
  dashboard: Dashboard
  year: number
  determinant: DeterminantKey
  onDeterminantChange: (key: DeterminantKey) => void
  regions: Region[]
  areaType: 'all' | AreaType
  selectedCodes: Set<string>
  onSelectRegion: (code: string) => void
  activeCode: string | null
  compact?: boolean
  fullscreen?: boolean
  onExpand?: () => void
}) {
  const [mode, setMode] = useState<ScatterMode>('pooled')
  const regionByCode = useMemo(() => new Map(regions.map((region) => [region.code, region])), [regions])
  const meta = FIELD_META[determinant]

  const scopedRecords = useMemo(
    () => scatterRecords(dashboard, year, areaType, selectedCodes, mode),
    [dashboard, year, areaType, selectedCodes, mode],
  )

  const points = useMemo(() => {
    return scopedRecords
      .map((record) => {
        const region = regionByCode.get(record.code)
        const x = record[determinant]
        const y = record.stuntingPrevalence
        if (!region || x === null || y === null || !Number.isFinite(x) || !Number.isFinite(y)) return null
        return { code: record.code, name: region.shortName, year: record.year, x, y, flags: record.flags }
      })
      .filter((point): point is NonNullable<typeof point> => point !== null)
  }, [scopedRecords, determinant, regionByCode])

  const insight = useMemo(
    () => insightScatter(dashboard, year, determinant, scopedRecords, mode),
    [dashboard, year, determinant, scopedRecords, mode],
  )

  const option = useMemo<EChartsCoreOption>(() => {
    if (!points.length) return {}
    const xs = points.map((point) => point.x)
    const ys = points.map((point) => point.y)
    const minX = Math.min(...xs)
    const maxX = Math.max(...xs)
    const meanX = xs.reduce((a, b) => a + b, 0) / xs.length
    const meanY = ys.reduce((a, b) => a + b, 0) / ys.length
    let num = 0
    let den = 0
    for (const p of points) {
      num += (p.x - meanX) * (p.y - meanY)
      den += (p.x - meanX) ** 2
    }
    const slope = den > 0 ? num / den : 0
    const intercept = meanY - slope * meanX
    const padX = (maxX - minX) * 0.08 || Math.abs(maxX) * 0.1 || 1
    const xLow = determinant === 'posyanduActiveRatio' ? Math.max(0, minX - padX) : Math.max(0, minX - padX)
    const xHigh = maxX + padX
    const isRatio = meta.kind === 'ratio'
    const isCount = meta.kind === 'count'

    return {
      animationDuration: 300,
      grid: { left: 6, right: 14, top: 10, bottom: 6, containLabel: true },
      tooltip: {
        trigger: 'item',
        backgroundColor: '#fbf8f1',
        borderColor: '#ddd4c5',
        borderWidth: 1,
        padding: [8, 10],
        textStyle: { color: '#182c2b', fontSize: 11, fontFamily: 'Inter Variable, Inter, sans-serif' },
        formatter: (params: any) => {
          const data = params?.data
          if (!data || data.seriesType === 'line' || !data.point) return ''
          const p = data.point as { name: string; year: number; x: number; y: number }
          const xText = isRatio
            ? `${fmtNumber(p.x * 100, 1)}%`
            : isCount
              ? `${fmtNumber(p.x, 0)}`
              : `${fmtNumber(p.x, 1)}%`
          return `<div style="display:flex;justify-content:space-between;gap:12px"><b>${p.name}</b><span style="color:#6d7268;font-size:9px">${p.year}</span></div>
            <div style="margin-top:4px;font-size:11px;color:#40504d">${fieldLabelLong(determinant)}: <b>${xText}</b></div>
            <div style="font-size:11px;color:#40504d">Prevalensi stunting: <b>${fmtPct(p.y, 2)}</b></div>
            <div style="margin-top:5px;font-size:9px;color:#6d7268">Klik untuk profil wilayah</div>`
        },
      },
      xAxis: {
        type: 'value',
        min: xLow,
        max: xHigh,
        axisLabel: {
          color: '#6d7268',
          fontSize: compact && !fullscreen ? 8 : 9.5,
          hideOverlap: true,
          formatter: (value: number) => {
            if (isRatio) return `${fmtNumber(value * 100, 0)}%`
            if (isCount && Math.abs(xHigh) >= 1000) return `${fmtNumber(value / 1000, 0)} rb`
            return isCount ? fmtNumber(value, 0) : `${fmtNumber(value, 0)}%`
          },
        },
        splitLine: { lineStyle: { color: '#e9e2d6', type: 'dashed' } },
      },
      yAxis: {
        type: 'value',
        scale: true,
        axisLabel: { color: '#6d7268', fontSize: compact && !fullscreen ? 8 : 9.5, formatter: (value: number) => `${fmtNumber(value, 0)}%` },
        splitLine: { lineStyle: { color: '#e9e2d6', type: 'dashed' } },
      },
      series: [
        {
          type: 'scatter',
          data: points.map((point) => ({
            name: point.name,
            code: point.code,
            value: [point.x, point.y],
            point,
            symbolSize: activeCode === point.code ? 14 : mode === 'year' ? 10 : compact && !fullscreen ? 6 : 7.5,
            itemStyle: {
              color: mode === 'year' ? '#b4731f' : '#0f6b66',
              opacity: activeCode === point.code ? 1 : mode === 'year' ? 0.72 : 0.48,
              borderColor: activeCode === point.code ? '#182c2b' : '#ffffff',
              borderWidth: activeCode === point.code ? 1.6 : 0.6,
            },
            label: {
              show: activeCode === point.code,
              formatter: point.name,
              position: 'top',
              color: '#182c2b',
              fontSize: 8.5,
            },
          })),
          emphasis: { scale: 1.15 },
          cursor: 'pointer',
          z: 3,
        },
        {
          type: 'line',
          data: [
            [xLow, intercept + slope * xLow],
            [xHigh, intercept + slope * xHigh],
          ],
          symbol: 'none',
          silent: true,
          lineStyle: { color: '#182c2b', width: 1.5, type: 'dashed', opacity: 0.75 },
          tooltip: { show: false },
          z: 2,
        },
      ],
    }
  }, [points, determinant, meta, activeCode, compact, fullscreen, mode, fieldLabelLong])

  const { containerRef } = useECharts(option, (event) => {
    const code = event.data?.code
    if (typeof code === 'string') onSelectRegion(code)
  })

  const options = DETERMINANT_GROUPS.flatMap((group) =>
    group.keys.map((key) => ({ value: key, label: fieldLabelLong(key), group: group.label })),
  )

  return (
    <ChartCard
      compact={compact}
      fullscreen={fullscreen}
      onExpand={onExpand}
      insight={insight}
      title="Faktor yang terkait stunting"
      subtitle={
        compact
          ? undefined
          : `${fieldLabelLong(determinant)} vs prevalensi stunting pada ${mode === 'pooled' ? 'panel 2019–2024' : `tahun ${year}`}. Garis putus-putus = arah umum (regresi OLS deskriptif). Korelasi bukan sebab-akibat. ${GLOSSARY_TEXT}.`
      }
      actions={
        <FilterSelect
          label="Indikator determinan"
          value={determinant}
          display={meta.abbr ?? meta.label}
          options={options}
          onChange={(value) => onDeterminantChange(value as DeterminantKey)}
          size="sm"
          align="right"
          className="w-[10.5rem]"
        />
      }
      bodyClassName="flex min-h-0 flex-col"
    >
      <div className="mb-1 flex shrink-0 flex-wrap items-center justify-between gap-1.5">
        <SegmentedControl
          value={mode}
          label="Cakupan tahun scatter"
          options={[
            { value: 'pooled', label: 'Semua tahun' },
            { value: 'year', label: 'Tahun ini' },
          ]}
          onChange={(value) => setMode(value as ScatterMode)}
          size="sm"
        />
        <span className="tnum text-[9px] text-muted">n = {points.length}</span>
      </div>
      {points.length ? (
        <div
          ref={containerRef}
          className={fullscreen || compact ? 'min-h-0 w-full flex-1' : 'h-[420px] w-full'}
          role="img"
          aria-label={`Scatter ${meta.label} vs prevalensi stunting`}
        />
      ) : (
        <EmptyState title="Data belum cukup untuk dibandingkan" body={`Tidak ada pasangan nilai ${meta.label} dan prevalensi stunting pada filter ini.`} />
      )}
    </ChartCard>
  )
}
