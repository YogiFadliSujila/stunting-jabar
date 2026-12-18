import { useMemo, useState } from 'react'
import type { EChartsCoreOption } from 'echarts/core'
import type { Dashboard, Insight, Region, StuntingRecord, TrendTab } from '../lib/types'
import { getProvinceYear, regionName } from '../lib/metrics'
import { fmtCompact, fmtNumber, fmtPct } from '../lib/format'
import { useECharts } from '../lib/useECharts'
import { ChartCard, EmptyState, LegendDots, SegmentedControl } from './ui'

const SERIES_COLORS = ['#1f5a92', '#b4731f', '#77836b', '#8f2430', '#7c3aed', '#2a9d8f']

export function TrendChart({
  dashboard,
  year,
  areaType,
  selectedCodes,
  regions,
  insights,
  compact = false,
  fullscreen = false,
  onExpand,
}: {
  dashboard: Dashboard
  year: number
  areaType: 'all' | 'kabupaten' | 'kota'
  selectedCodes: Set<string>
  regions: Region[]
  insights: Record<TrendTab, Insight>
  compact?: boolean
  fullscreen?: boolean
  onExpand?: () => void
}) {
  const [tab, setTab] = useState<TrendTab>('prevalence')
  const years = dashboard.meta.selectableYears
  const regionByCode = useMemo(() => new Map(regions.map((region) => [region.code, region])), [regions])

  const visibleRegions = useMemo(
    () =>
      regions.filter((region) => {
        if (!selectedCodes.has(region.code)) return false
        if (areaType !== 'all' && region.type !== areaType) return false
        return true
      }),
    [regions, selectedCodes, areaType],
  )
  const filterActive = visibleRegions.length < regions.length
  const individualMode = filterActive && visibleRegions.length > 0 && visibleRegions.length <= 6

  const seriesData = useMemo(() => {
    const provinceRows = years.map((y) => getProvinceYear(dashboard, y))
    const province = provinceRows.map((row) =>
      tab === 'prevalence' ? row?.medianPrevalence ?? null : row?.totalCount ?? null,
    )
    const mean = provinceRows.map((row) => row?.meanPrevalence ?? null)
    const visibleSet = new Set(visibleRegions.map((region) => region.code))
    const filteredRows = dashboard.records.filter(
      (record) => years.includes(record.year) && visibleSet.has(record.code),
    )
    const aggregate = years.map((y) => {
      const values = filteredRows
        .filter((record) => record.year === y)
        .map((record) => (tab === 'prevalence' ? record.stuntingPrevalence : record.stuntingCount))
        .filter((value): value is number => value !== null && Number.isFinite(value))
      if (!values.length) return null
      if (tab === 'prevalence') {
        const sorted = [...values].sort((a, b) => a - b)
        const mid = Math.floor(sorted.length / 2)
        return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
      }
      return values.reduce((total, value) => total + value, 0)
    })
    const individuals = individualMode
      ? visibleRegions.map((region, index) => ({
          name: region.shortName,
          color: SERIES_COLORS[index % SERIES_COLORS.length],
          values: years.map((y) => {
            const record = dashboard.records.find((item) => item.code === region.code && item.year === y)
            if (!record) return null
            return tab === 'prevalence' ? record.stuntingPrevalence : record.stuntingCount
          }),
        }))
      : []
    return { province, mean, aggregate, individuals }
  }, [dashboard, years, tab, visibleRegions, individualMode])

  const formatValue = (value: number | null | undefined, compactValue = false) => {
    if (value === null || value === undefined || !Number.isFinite(value)) return '—'
    if (tab === 'prevalence') return fmtPct(value, 2)
    return compactValue ? fmtCompact(value) : fmtNumber(value, 0)
  }

  const option = useMemo<EChartsCoreOption>(() => {
    const dashed = { type: 'dashed' as const }
    const baseSeries: any[] = []
    if (individualMode) {
      baseSeries.push({
        name: 'Median provinsi',
        type: 'line',
        data: seriesData.province,
        smooth: false,
        symbol: 'none',
        connectNulls: false,
        lineStyle: { color: '#9ca3af', width: 1.5, type: 'dashed' },
        emphasis: { disabled: true },
        z: 1,
      })
      for (const item of seriesData.individuals) {
        baseSeries.push({
          name: item.name,
          type: 'line',
          data: item.values,
          smooth: false,
          connectNulls: false,
          symbol: 'circle',
          symbolSize: compact && !fullscreen ? 4.5 : 6,
          lineStyle: { color: item.color, width: 2.1 },
          itemStyle: { color: item.color, borderColor: '#fff', borderWidth: 0.8 },
          emphasis: { focus: 'series' },
          z: 3,
        })
      }
    } else if (filterActive) {
      baseSeries.push({
        name: 'Provinsi',
        type: 'line',
        data: seriesData.province,
        smooth: false,
        connectNulls: false,
        symbol: 'none',
        lineStyle: { color: '#9ca3af', width: 1.5, type: 'dashed' },
        emphasis: { disabled: true },
        z: 1,
      })
      baseSeries.push({
        name: 'Wilayah terfilter',
        type: 'line',
        data: seriesData.aggregate,
        smooth: false,
        connectNulls: false,
        symbol: 'circle',
        symbolSize: compact && !fullscreen ? 5 : 6,
        lineStyle: { color: '#0f6b66', width: 2.4 },
        itemStyle: { color: '#0f6b66', borderColor: '#fff', borderWidth: 0.8 },
        areaStyle: { color: 'rgba(15,107,102,0.08)' },
        z: 3,
      })
    } else {
      baseSeries.push({
        name: 'Median provinsi',
        type: 'line',
        data: seriesData.province,
        smooth: false,
        connectNulls: false,
        symbol: 'circle',
        symbolSize: compact && !fullscreen ? 5 : 6.5,
        lineStyle: { color: '#0f6b66', width: 2.5 },
        itemStyle: { color: '#0f6b66', borderColor: '#fff', borderWidth: 0.9 },
        areaStyle: { color: 'rgba(15,107,102,0.07)' },
        z: 3,
      })
      if (tab === 'prevalence') {
        baseSeries.push({
          name: 'Rata-rata',
          type: 'line',
          data: seriesData.mean,
          smooth: false,
          connectNulls: false,
          symbol: 'none',
          lineStyle: { color: '#6d7268', width: 1.5, type: 'dashed' },
          z: 2,
        })
      }
    }
    return {
      animationDuration: 320,
      grid: { left: 6, right: 14, top: 14, bottom: 6, containLabel: true },
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#fbf8f1',
        borderColor: '#ddd4c5',
        borderWidth: 1,
        padding: [8, 10],
        textStyle: { color: '#182c2b', fontSize: 11, fontFamily: 'Inter Variable, Inter, sans-serif' },
        formatter: (params: any) => {
          const list = Array.isArray(params) ? params : [params]
          const yearValue = list[0]?.axisValue
          const rows = list
            .filter((item: any) => item.value !== null && item.value !== undefined)
            .map(
              (item: any) =>
                `<div style="display:flex;justify-content:space-between;gap:14px"><span><span style="display:inline-block;width:7px;height:7px;border-radius:999px;background:${item.color};margin-right:5px"></span>${item.seriesName}</span><b>${formatValue(Number(item.value))}</b></div>`,
            )
            .join('')
          const provinceRow = getProvinceYear(dashboard, Number(yearValue))
          const q1 = provinceRow?.q1Prevalence ?? null
          const q3 = provinceRow?.q3Prevalence ?? null
          const extra =
            tab === 'prevalence' && q1 !== null && q3 !== null
              ? `<div style="margin-top:5px;padding-top:5px;border-top:1px solid #e9e2d6;font-size:9px;color:#6d7268">Rentang antar kab/kota (Q1–Q3): ${fmtPct(q1, 2)}–${fmtPct(q3, 2)}</div>`
              : ''
          return `<div style="font-weight:700;margin-bottom:4px">${yearValue}</div>${rows || '<div style="color:#6d7268">Tidak ada nilai</div>'}${extra}`
        },
      },
      xAxis: {
        type: 'category',
        data: years.map(String),
        boundaryGap: false,
        axisLine: { lineStyle: { color: '#d5ccbd' } },
        axisTick: { show: false },
        axisLabel: { color: '#6d7268', fontSize: compact && !fullscreen ? 8.5 : 9.5 },
      },
      yAxis: {
        type: 'value',
        scale: tab === 'prevalence',
        axisLabel: {
          color: '#6d7268',
          fontSize: compact && !fullscreen ? 8 : 9.5,
          formatter: (value: number) => (tab === 'prevalence' ? `${fmtNumber(value, 0)}%` : value >= 1000 ? `${fmtNumber(value / 1000, 0)} rb` : fmtNumber(value, 0)),
        },
        splitLine: { lineStyle: { color: '#e9e2d6', type: 'dashed' } },
      },
      series: baseSeries,
    }
  }, [seriesData, years, tab, filterActive, individualMode, compact, fullscreen, dashboard])

  const { containerRef } = useECharts(option)

  const legendItems = individualMode
    ? [
        { label: 'Median provinsi', color: '#9ca3af' },
        ...seriesData.individuals.map((item) => ({ label: item.name, color: item.color })),
      ]
    : []

  const activeInsight = insights[tab]
  return (
    <ChartCard
      compact={compact}
      fullscreen={fullscreen}
      onExpand={onExpand}
      insight={activeInsight}
      title={tab === 'prevalence' ? 'Perkembangan angka stunting' : 'Perkembangan jumlah balita stunting'}
      subtitle={
        compact
          ? undefined
          : tab === 'prevalence'
            ? 'Median 27 kab/kota (tidak terbobot) dan rata-rata, 2019–2024. Tahun 2025 belum memiliki prevalensi.'
            : 'Total balita stunting 27 kab/kota, 2019–2024. Angka 2025 ditampilkan terpisah di bagian kualitas data.'
      }
      actions={
        <SegmentedControl
          value={tab}
          label="Metrik tren"
          options={[
            { value: 'prevalence', label: 'Persentase' },
            { value: 'count', label: 'Jumlah' },
          ]}
          onChange={(value) => setTab(value as TrendTab)}
          size="sm"
        />
      }
      bodyClassName="flex min-h-0 flex-col"
    >
      {legendItems.length ? (
        <LegendDots items={legendItems} className="mb-1.5 shrink-0 gap-x-2.5 text-[9px]" />
      ) : null}
      <div
        ref={containerRef}
        className={fullscreen || compact ? 'min-h-0 w-full flex-1' : 'h-[420px] w-full'}
        role="img"
        aria-label={`Tren ${tab === 'prevalence' ? 'prevalensi' : 'jumlah'} stunting ${year}`}
      />
      {!compact ? (
        <p className="mt-2 shrink-0 text-[9px] text-muted">
          {individualMode
            ? 'Garis putus-putus abu-abu = median provinsi; garis berwarna = wilayah terpilih.'
            : filterActive
              ? 'Garis putus-putus = provinsi; garis teal = median/total wilayah terfilter.'
              : tab === 'prevalence'
                ? 'Garis teal = median; garis putus-putus = rata-rata; tooltip memuat rentang Q1–Q3.'
                : 'Total 27 kab/kota; nilai yang di-flag dikeluarkan.'}
        </p>
      ) : null}
    </ChartCard>
  )
}
