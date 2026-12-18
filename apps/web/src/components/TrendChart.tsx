import { useMemo, useState } from 'react'
import type { EChartsCoreOption } from 'echarts/core'
import type { AreaType, Dashboard, Insight, Region, StuntingRecord, TrendTab } from '../lib/types'
import { getProvinceYear } from '../lib/metrics'
import { fmtCompact, fmtNumber, fmtPct } from '../lib/format'
import { useECharts } from '../lib/useECharts'
import { ChartCard, EmptyState, SegmentedControl } from './ui'

const SERIES_COLORS = ['#1f5a92', '#b4731f', '#77836b', '#8f2430', '#7c3aed', '#2a9d8f']
const COUNT_YEARS = Array.from({ length: 12 }, (_, index) => 2014 + index)
const BAR_BLUE = '#1f5a92'
const BAR_BLUE_LIGHT = '#9ecae1'
const BAR_ORANGE = '#e8a467'
const LINE_TEAL = '#0f6b66'

function yearTick(year: number): string {
  if (year === 2014) return '2014*'
  if (year === 2025) return '2025†'
  return String(year)
}

function hexAlpha(hex: string, alpha: number): string {
  const clean = hex.replace('#', '')
  const value = Number.parseInt(clean, 16)
  const r = (value >> 16) & 255
  const g = (value >> 8) & 255
  const b = value & 255
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

export function TrendChart({
  dashboard,
  year,
  onYearChange,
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
  onYearChange: (year: number) => void
  areaType: 'all' | AreaType
  selectedCodes: Set<string>
  regions: Region[]
  insights: Record<TrendTab, Insight>
  compact?: boolean
  fullscreen?: boolean
  onExpand?: () => void
}) {
  const [tab, setTab] = useState<TrendTab>('count')
  const prevalenceYears = dashboard.meta.selectableYears
  const selectableSet = useMemo(() => new Set(prevalenceYears), [prevalenceYears])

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
  const visibleCodes = useMemo(() => new Set(visibleRegions.map((region) => region.code)), [visibleRegions])
  const individualMode = filterActive && visibleRegions.length > 0 && visibleRegions.length <= 6 && tab === 'prevalence'

  const prevalenceData = useMemo(() => {
    const provinceRows = prevalenceYears.map((y) => getProvinceYear(dashboard, y))
    const province = provinceRows.map((row) => row?.medianPrevalence ?? null)
    const mean = provinceRows.map((row) => row?.meanPrevalence ?? null)
    const visibleRows = dashboard.records.filter(
      (record) => prevalenceYears.includes(record.year) && visibleCodes.has(record.code),
    )
    const aggregate = prevalenceYears.map((y) => {
      const values = visibleRows
        .filter((record) => record.year === y)
        .map((record) => record.stuntingPrevalence)
        .filter((value): value is number => value !== null && Number.isFinite(value))
      if (!values.length) return null
      const sorted = [...values].sort((a, b) => a - b)
      const mid = Math.floor(sorted.length / 2)
      return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
    })
    const individuals = individualMode
      ? visibleRegions.map((region, index) => ({
          name: region.shortName,
          color: SERIES_COLORS[index % SERIES_COLORS.length],
          values: prevalenceYears.map((y) => {
            const record = dashboard.records.find((item) => item.code === region.code && item.year === y)
            return record?.stuntingPrevalence ?? null
          }),
        }))
      : []
    return { province, mean, aggregate, individuals }
  }, [dashboard, prevalenceYears, visibleCodes, individualMode, visibleRegions])

  const countData = useMemo(() => {
    const yearly = COUNT_YEARS.map((y) => {
      const rows = dashboard.records.filter((record) => record.year === y && visibleCodes.has(record.code))
      const values = rows
        .map((record) => record.stuntingCount)
        .filter((value): value is number => value !== null && Number.isFinite(value))
      return {
        year: y,
        total: values.length ? values.reduce((total, value) => total + value, 0) : null,
        nValid: values.length,
      }
    })
    const province = COUNT_YEARS.map((y) => getProvinceYear(dashboard, y)?.totalCount ?? null)
    return { yearly, province }
  }, [dashboard, visibleCodes])

  const formatValue = (value: number | null | undefined, forCountCompact = false) => {
    if (value === null || value === undefined || !Number.isFinite(value)) return '—'
    if (tab === 'prevalence') return fmtPct(value, 2)
    return forCountCompact ? fmtCompact(value) : fmtNumber(value, 0)
  }

  const option = useMemo<EChartsCoreOption>(() => {
    if (tab === 'count') {
      const years = COUNT_YEARS
      const totals = countData.yearly.map((entry) => entry.total)
      const provinceTotals = countData.province
      const barData = countData.yearly.map((entry) => {
        const isSelected = entry.year === year
        const is2014 = entry.year === 2014
        const is2025 = entry.year === 2025
        const alpha = entry.year >= 2015 && entry.year <= 2024 ? (isSelected ? 1 : 0.5) : 1
        const baseColor = is2014 ? BAR_BLUE_LIGHT : is2025 ? BAR_ORANGE : hexAlpha(BAR_BLUE, alpha)
        const borderColor = isSelected ? '#182c2b' : is2014 ? '#2b6cb0' : is2025 ? '#b45309' : 'transparent'
        const borderWidth = isSelected ? 2.2 : is2014 || is2025 ? 0.9 : 0
        const decal = is2014
          ? { symbol: 'rect', symbolSize: 1, color: 'rgba(31,90,146,0.35)', dashArrayX: [1, 0], dashArrayY: [2, 5], rotation: Math.PI / 4 }
          : is2025
            ? { symbol: 'rect', symbolSize: 1, color: 'rgba(180,83,9,0.38)', dashArrayX: [1, 0], dashArrayY: [2, 5], rotation: -Math.PI / 4 }
            : undefined
        return {
          value: entry.total,
          year: entry.year,
          selectable: selectableSet.has(entry.year),
          itemStyle: {
            color: baseColor,
            borderColor,
            borderWidth,
            borderRadius: [4, 4, 0, 0],
            ...(decal ? { decal } : {}),
          },
          label: {
            show: entry.total !== null,
            position: 'top',
            distance: 4,
            formatter: () => (entry.total !== null ? fmtNumber(entry.total / 1000, 0) : ''),
            color: isSelected ? '#182c2b' : is2014 || is2025 ? '#40504d' : '#6d7268',
            fontSize: compact && !fullscreen ? 7.6 : 9.5,
            fontWeight: isSelected ? 700 : 500,
            fontFamily: 'Inter Variable, Inter, sans-serif',
          },
        }
      })
      const lineData = countData.yearly.map((entry) => ({
        value: entry.total,
        year: entry.year,
        selectable: selectableSet.has(entry.year),
        symbolSize: entry.year === year ? (compact && !fullscreen ? 8 : 10) : compact && !fullscreen ? 5 : 6.5,
        itemStyle: {
          color: entry.year === year ? '#182c2b' : entry.year === 2025 ? '#b45309' : LINE_TEAL,
          borderColor: '#ffffff',
          borderWidth: 1.2,
        },
      }))
      const xLabels = years.map(yearTick)
      const selectedLabel = yearTick(year)
      return {
        animationDuration: 320,
        grid: { left: 4, right: 12, top: 22, bottom: 4, containLabel: true },
        tooltip: {
          trigger: 'axis',
          axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(15,107,102,0.07)' } },
          backgroundColor: '#fbf8f1',
          borderColor: '#ddd4c5',
          borderWidth: 1,
          padding: [8, 10],
          textStyle: { color: '#182c2b', fontSize: 11, fontFamily: 'Inter Variable, Inter, sans-serif' },
          formatter: (params: any) => {
            const list = Array.isArray(params) ? params : [params]
            const first = list[0]
            const entry = countData.yearly.find((item) => item.year === first?.data?.year)
            if (!entry) return ''
            const row = (label: string, value: number | null, color: string) =>
              `<div style="display:flex;justify-content:space-between;gap:14px"><span><span style="display:inline-block;width:7px;height:7px;border-radius:2px;background:${color};margin-right:5px"></span>${label}</span><b>${fmtNumber(value, 0)}</b></div>`
            const parts = [`<div style="font-weight:700;margin-bottom:4px">${yearTick(entry.year)}</div>`]
            parts.push(row(filterActive ? `Total ${visibleRegions.length} wilayah terfilter` : 'Total 27 kab/kota', entry.total, entry.year === 2025 ? BAR_ORANGE : BAR_BLUE))
            if (filterActive) parts.push(row('Total provinsi (pembanding)', provinceTotals[COUNT_YEARS.indexOf(entry.year)], '#9ca3af'))
            if (entry.year === 2014) parts.push(`<div style="margin-top:5px;font-size:9px;color:#6d7268">2014*: dua daerah di-flag; hanya ${entry.nValid} daerah valid.</div>`)
            if (entry.year === 2025) parts.push(`<div style="margin-top:5px;font-size:9px;color:#6d7268">2025†: ditampilkan terpisah; prevalensi belum tersedia.</div>`)
            if (selectableSet.has(entry.year)) parts.push(`<div style="margin-top:5px;font-size:9px;color:#0f6b66">${entry.year === year ? 'Tahun terpilih' : 'Klik untuk memilih tahun ini'}</div>`)
            return parts.join('')
          },
        },
        xAxis: {
          type: 'category',
          data: xLabels,
          axisLine: { lineStyle: { color: '#d5ccbd' } },
          axisTick: { show: false },
          axisLabel: {
            color: '#6d7268',
            fontSize: compact && !fullscreen ? 8 : 9.5,
            interval: 0,
            formatter: (value: string) => (value === selectedLabel ? `{sel|${value}}` : value),
            rich: {
              sel: {
                color: '#0f6b66',
                fontWeight: 700,
                fontSize: compact && !fullscreen ? 8.5 : 10,
              },
            },
          },
        },
        yAxis: {
          type: 'value',
          axisLabel: {
            color: '#6d7268',
            fontSize: compact && !fullscreen ? 8 : 9.5,
            formatter: (value: number) => (value >= 1000 ? `${fmtNumber(value / 1000, 0)} rb` : fmtNumber(value, 0)),
          },
          splitLine: { lineStyle: { color: '#e9e2d6', type: 'dashed' } },
        },
        series: [
          ...(filterActive
            ? [
                {
                  name: 'Total provinsi (pembanding)',
                  type: 'line',
                  data: provinceTotals,
                  symbol: 'none',
                  smooth: false,
                  connectNulls: false,
                  lineStyle: { color: '#9ca3af', width: 1.5, type: 'dashed' },
                  silent: true,
                  z: 2,
                },
              ]
            : []),
          {
            name: 'Beban absolut',
            type: 'bar',
            barMaxWidth: compact && !fullscreen ? 16 : 44,
            data: barData,
            cursor: 'pointer',
            emphasis: { itemStyle: { borderColor: '#182c2b', borderWidth: 1.5 } },
            z: 2,
          },
          {
            name: 'Tren total',
            type: 'line',
            data: lineData,
            smooth: false,
            connectNulls: false,
            symbol: 'circle',
            lineStyle: { color: LINE_TEAL, width: 2.2 },
            emphasis: { focus: 'series' },
            z: 4,
          },
        ],
      }
    }

    // Tab Persentase: line chart 2019–2024 (provinsi/median wilayah terfilter atau wilayah terpilih)
    const years = prevalenceYears
    const dashed = { type: 'dashed' as const }
    const baseSeries: any[] = []
    if (individualMode) {
      baseSeries.push({
        name: 'Median provinsi',
        type: 'line',
        data: prevalenceData.province,
        smooth: false,
        symbol: 'none',
        connectNulls: false,
        lineStyle: { color: '#9ca3af', width: 1.5, type: dashed },
        emphasis: { disabled: true },
        z: 1,
      })
      for (const item of prevalenceData.individuals) {
        baseSeries.push({
          name: item.name,
          type: 'line',
          data: item.values.map((value, index) => ({ value, year: years[index] })),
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
        data: prevalenceData.province,
        smooth: false,
        connectNulls: false,
        symbol: 'none',
        lineStyle: { color: '#9ca3af', width: 1.5, type: dashed },
        emphasis: { disabled: true },
        z: 1,
      })
      baseSeries.push({
        name: 'Wilayah terfilter',
        type: 'line',
        data: prevalenceData.aggregate.map((value, index) => ({ value, year: years[index] })),
        smooth: false,
        connectNulls: false,
        symbol: 'circle',
        symbolSize: compact && !fullscreen ? 5 : 6,
        lineStyle: { color: LINE_TEAL, width: 2.4 },
        itemStyle: { color: LINE_TEAL, borderColor: '#fff', borderWidth: 0.8 },
        areaStyle: { color: 'rgba(15,107,102,0.08)' },
        z: 3,
      })
    } else {
      baseSeries.push({
        name: 'Median provinsi',
        type: 'line',
        data: prevalenceData.province.map((value, index) => ({
          value,
          year: years[index],
          symbolSize: years[index] === year ? (compact && !fullscreen ? 8 : 10) : compact && !fullscreen ? 5 : 6.5,
        })),
        smooth: false,
        connectNulls: false,
        symbol: 'circle',
        symbolSize: compact && !fullscreen ? 5 : 6.5,
        lineStyle: { color: LINE_TEAL, width: 2.5 },
        itemStyle: { color: LINE_TEAL, borderColor: '#fff', borderWidth: 0.9 },
        areaStyle: { color: 'rgba(15,107,102,0.07)' },
        z: 3,
      })
      baseSeries.push({
        name: 'Rata-rata',
        type: 'line',
        data: prevalenceData.mean,
        smooth: false,
        connectNulls: false,
        symbol: 'none',
        lineStyle: { color: '#6d7268', width: 1.5, type: dashed },
        z: 2,
      })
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
            q1 !== null && q3 !== null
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
        scale: true,
        axisLabel: {
          color: '#6d7268',
          fontSize: compact && !fullscreen ? 8 : 9.5,
          formatter: (value: number) => `${fmtNumber(value, 0)}%`,
        },
        splitLine: { lineStyle: { color: '#e9e2d6', type: 'dashed' } },
      },
      series: baseSeries,
    }
  }, [
    tab,
    countData,
    prevalenceData,
    prevalenceYears,
    year,
    filterActive,
    individualMode,
    visibleRegions.length,
    selectableSet,
    compact,
    fullscreen,
    dashboard,
  ])

  const { containerRef } = useECharts(option, (event) => {
    const clickedYear = Number(event.data?.year)
    if (Number.isFinite(clickedYear) && selectableSet.has(clickedYear) && clickedYear !== year) {
      onYearChange(clickedYear)
    }
  })

  const activeInsight = insights[tab]
  const showEmpty = visibleRegions.length === 0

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
            : 'Batang = total balita stunting per tahun 2014–2025; garis = tren total wilayah. 2014*: 2 daerah di-flag (25 daerah valid); 2025†: ditampilkan terpisah. Klik batang 2019–2024 untuk mengganti tahun.'
      }
      actions={
        <SegmentedControl
          value={tab}
          label="Metrik tren"
          options={[
            { value: 'prevalence', label: 'Persentase' },
            { value: 'count', label: 'Jumlah Balita' },
          ]}
          onChange={(value) => setTab(value as TrendTab)}
          size="sm"
        />
      }
      bodyClassName="flex min-h-0 flex-col"
    >
      {!showEmpty && tab === 'count' ? (
        <div className="mb-1 flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 text-[9px] text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[2px]" style={{ backgroundColor: BAR_BLUE }} /> 2015–2024
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[2px] border border-[#2b6cb0] bg-[#9ecae1]" /> 2014* (25 daerah valid)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[2px] border border-[#b45309] bg-[#e8a467]" /> 2025† (terpisah)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: LINE_TEAL }} /> Tren total
          </span>
          {filterActive ? (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-4 border-t border-dashed border-[#9ca3af]" /> Provinsi (pembanding)
            </span>
          ) : null}
        </div>
      ) : null}
      {showEmpty ? (
        <EmptyState title="Tidak ada wilayah pada filter ini" body="Pilih minimal satu kabupaten/kota untuk menampilkan tren." />
      ) : (
        <div
          ref={containerRef}
          className={fullscreen || compact ? 'min-h-0 w-full flex-1' : 'h-[420px] w-full'}
          role="img"
          aria-label={`Tren ${tab === 'prevalence' ? 'prevalensi' : 'jumlah'} stunting ${year}`}
        />
      )}
      {!compact && !showEmpty ? (
        <p className="mt-2 shrink-0 text-[9px] text-muted">
          {tab === 'count'
            ? filterActive
              ? `Batang dan garis teal = total ${visibleRegions.length} wilayah terfilter; garis putus-putus abu-abu = total provinsi. Tahun terpilih ${year}.`
              : `Total 27 kab/kota; tahun terpilih ${year} disorot. Tahun 2025† hanya untuk jumlah dan belum dapat dibandingkan sebagai prevalensi.`
            : individualMode
              ? 'Garis putus-putus abu-abu = median provinsi; garis berwarna = wilayah terpilih.'
              : filterActive
                ? 'Garis putus-putus = provinsi; garis teal = median wilayah terfilter.'
                : 'Garis teal = median; garis putus-putus = rata-rata; tooltip memuat rentang Q1–Q3.'}
        </p>
      ) : null}
      {compact && tab === 'prevalence' && individualMode ? (
        <div className="mt-1 flex shrink-0 flex-wrap items-center gap-x-2.5 gap-y-1 text-[9px] text-muted">
          <span className="inline-flex items-center gap-1">
            <span className="h-0.5 w-3 border-t border-dashed border-[#9ca3af]" /> Median provinsi
          </span>
          {prevalenceData.individuals.map((item) => (
            <span key={item.name} className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: item.color }} /> {item.name}
            </span>
          ))}
        </div>
      ) : null}
    </ChartCard>
  )
}
