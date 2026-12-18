import { useMemo, useState } from 'react'
import type { EChartsCoreOption } from 'echarts/core'
import type { AreaType, Dashboard, Region } from '../lib/types'
import { changeColor } from '../lib/colors'
import { filterRecords, findRecord, regionMap } from '../lib/metrics'
import { insightChange } from '../lib/storytelling'
import { fmtNumber } from '../lib/format'
import { useECharts } from '../lib/useECharts'
import { ChartCard, EmptyState, SegmentedControl } from './ui'

export function ChangeChart({
  dashboard,
  year,
  areaType,
  selectedCodes,
  regions,
  compact = false,
  fullscreen = false,
  onExpand,
  onSelectRegion,
}: {
  dashboard: Dashboard
  year: number
  areaType: 'all' | AreaType
  selectedCodes: Set<string>
  regions: Region[]
  compact?: boolean
  fullscreen?: boolean
  onExpand?: () => void
  onSelectRegion?: (code: string) => void
}) {
  const [period, setPeriod] = useState<'long' | 'recent'>('long')
  const regionByCode = useMemo(() => new Map(regions.map((region) => [region.code, region])), [regions])
  const prevYear = useMemo(() => {
    const earlier = dashboard.meta.selectableYears.filter((value) => value < year)
    return earlier.length ? earlier[earlier.length - 1] : null
  }, [dashboard.meta.selectableYears, year])
  const activePeriod = prevYear === null ? 'long' : period
  const startYear = activePeriod === 'long' ? 2019 : (prevYear as number)
  const endYear = activePeriod === 'long' ? 2024 : year
  const insight = useMemo(
    () => insightChange(dashboard, startYear, endYear, areaType, selectedCodes),
    [dashboard, startYear, endYear, areaType, selectedCodes],
  )

  const rows = useMemo(() => {
    const codes = new Set(filterRecords(dashboard, endYear, areaType, selectedCodes).map((record) => record.code))
    const list: Array<{ code: string; name: string; delta: number }> = []
    for (const code of codes) {
      const end = findRecord(dashboard, code, endYear)
      const start = findRecord(dashboard, code, startYear)
      const region = regionByCode.get(code)
      if (!end || !start || !region || end.stuntingPrevalence === null || start.stuntingPrevalence === null) continue
      list.push({ code, name: region.shortName, delta: end.stuntingPrevalence - start.stuntingPrevalence })
    }
    list.sort((a, b) => b.delta - a.delta)
    const declines = list.filter((item) => item.delta < 0).slice(-4)
    const increases = list.filter((item) => item.delta >= 0).slice(0, 4)
    const picked = [...increases, ...declines]
    return picked.length ? picked : list.slice(0, 8)
  }, [dashboard, startYear, endYear, areaType, selectedCodes, regionByCode])

  const option = useMemo<EChartsCoreOption>(() => {
    const ordered = [...rows].reverse()
    const rawMax = Math.max(4, ...ordered.map((row) => Math.abs(row.delta)))
    const step = rawMax > 8 ? 10 : rawMax > 3 ? 5 : 2
    const maxAbs = Math.ceil((rawMax * 1.15) / step) * step
    return {
      animationDuration: 300,
      grid: { left: 4, right: 44, top: 4, bottom: 4, containLabel: true },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(15,107,102,0.06)' } },
        backgroundColor: '#fbf8f1',
        borderColor: '#ddd4c5',
        borderWidth: 1,
        padding: [8, 10],
        textStyle: { color: '#182c2b', fontSize: 11, fontFamily: 'Inter Variable, Inter, sans-serif' },
        formatter: (params: any) => {
          const item = Array.isArray(params) ? params[0] : params
          const row = ordered.find((entry) => entry.name === item?.name)
          if (!row) return ''
          const sign = row.delta > 0 ? '+' : row.delta < 0 ? '−' : ''
          return `<div style="font-weight:700;margin-bottom:3px">${row.name}</div><div style="font-size:16px;font-weight:700">${sign}${fmtNumber(Math.abs(row.delta), 2)} poin</div><div style="margin-top:3px;font-size:9px;color:#6d7268">${startYear} → ${endYear}${onSelectRegion ? ' · Klik untuk profil wilayah' : ''}</div>`
        },
      },
      xAxis: {
        type: 'value',
        min: -maxAbs,
        max: maxAbs,
        interval: step,
        axisLabel: {
          color: '#6d7268',
          fontSize: compact && !fullscreen ? 8 : 9,
          hideOverlap: true,
          formatter: (value: number) => `${value > 0 ? '+' : value < 0 ? '−' : ''}${fmtNumber(Math.abs(value), 0)}`,
        },
        splitLine: { lineStyle: { color: '#e9e2d6', type: 'dashed' } },
      },
      yAxis: {
        type: 'category',
        data: ordered.map((row) => row.name),
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: {
          color: '#40504d',
          fontSize: compact && !fullscreen ? 8.6 : 10,
          width: compact && !fullscreen ? 88 : 128,
          overflow: 'truncate',
          fontFamily: 'Inter Variable, Inter, sans-serif',
        },
      },
      series: [
        {
          type: 'bar',
          barWidth: compact && !fullscreen ? 9 : 13,
          data: ordered.map((row) => ({
            value: row.delta,
            code: row.code,
            name: row.name,
            itemStyle: { color: changeColor(row.delta, 10), borderRadius: row.delta >= 0 ? [0, 4, 4, 0] : [4, 0, 0, 4] },
            label: {
              show: true,
              position: row.delta >= 0 ? 'right' : 'left',
              distance: 5,
              formatter: () => `${row.delta > 0 ? '+' : row.delta < 0 ? '−' : ''}${fmtNumber(Math.abs(row.delta), 1)}`,
              color: row.delta >= 0 ? '#b84a2f' : '#0f6b66',
              fontSize: compact && !fullscreen ? 8.4 : 9.5,
              fontWeight: 700,
              fontFamily: 'Inter Variable, Inter, sans-serif',
            },
          })),
          markLine: {
            silent: true,
            symbol: 'none',
            label: { show: false },
            lineStyle: { color: '#40504d', width: 1 },
            data: [{ xAxis: 0 }],
          },
          cursor: onSelectRegion ? 'pointer' : 'default',
        },
      ],
    }
  }, [rows, startYear, endYear, compact, fullscreen, onSelectRegion])

  const { containerRef } = useECharts(option, (event) => {
    const code = event.data?.code
    if (typeof code === 'string' && onSelectRegion) onSelectRegion(code)
  })

  const recentLabel = prevYear === null ? '—' : `${String(prevYear).slice(2)}→${String(year).slice(2)}`
  return (
    <ChartCard
      compact={compact}
      fullscreen={fullscreen}
      onExpand={onExpand}
      insight={insight}
      title={compact ? 'Perubahan prevalensi' : `Perubahan prevalensi ${startYear} → ${endYear}`}
      subtitle={
        compact
          ? undefined
          : 'Empat kenaikan terbesar dan empat penurunan terbesar pada wilayah terfilter. Batang oranye = naik (memburuk), teal = turun (membaik).'
      }
      actions={
        <SegmentedControl
          value={activePeriod}
          label="Periode perubahan"
          options={[
            { value: 'long', label: '2019→2024', title: 'Perubahan 2019 ke 2024' },
            {
              value: 'recent',
              label: recentLabel,
              disabled: prevYear === null,
              title: prevYear === null ? 'Tidak ada tahun pembanding' : `Perubahan ${prevYear} ke ${year}`,
            },
          ]}
          onChange={(value) => setPeriod(value as 'long' | 'recent')}
          size="sm"
        />
      }
      bodyClassName="flex min-h-0 flex-col"
    >
      {rows.length ? (
        <div
          ref={containerRef}
          className={fullscreen || compact ? 'min-h-0 w-full flex-1' : 'h-[420px] w-full'}
          role="img"
          aria-label={`Perubahan prevalensi ${startYear} ke ${endYear}`}
        />
      ) : (
        <EmptyState title="Tidak ada perubahan untuk ditampilkan" body="Tidak cukup pasangan nilai prevalensi pada periode dan filter wilayah ini." />
      )}
    </ChartCard>
  )
}
