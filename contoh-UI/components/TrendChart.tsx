import { useMemo, useState } from 'react'
import type { EChartsCoreOption } from 'echarts/core'
import type { AreaType, Dashboard, Lens, Region } from '../lib/types'
import {
  lensPrevalence,
  provinceLensPrevalence,
  yearRecords,
} from '../lib/metrics'
import { fmtCompact, fmtPct } from '../lib/format'
import { useECharts } from '../lib/useECharts'
import { ChartCard, EmptyState, SegmentedControl } from './ui'

const PALETTE = ['#0f6b66', '#b4731f', '#b84a2f', '#5d7a8c', '#77836b', '#8f5d7e']

type TrendTab = 'prevalence' | 'burden'
type BurdenSource = 'estimated' | 'recorded'

const YEARS = [2019, 2020, 2021, 2022, 2023, 2024]

function formatValue(value: number | null, tab: TrendTab, burdenSource: BurdenSource): string {
  if (value === null) return '—'
  if (tab === 'prevalence') return fmtPct(value)
  if (burdenSource === 'estimated') return `${fmtCompact(value)} balita`
  return `${fmtCompact(value)} balita`
}

export function TrendChart({
  dashboard,
  year,
  lens,
  areaType,
  regions,
  selectedCodes,
  compact = false,
}: {
  dashboard: Dashboard
  year: number
  lens: Lens
  areaType: 'all' | AreaType
  regions: Region[]
  selectedCodes: Set<string>
  compact?: boolean
}) {
  const [tab, setTab] = useState<TrendTab>('prevalence')
  const [burdenSource, setBurdenSource] = useState<BurdenSource>('estimated')

  const regionMap = useMemo(() => new Map(regions.map((region) => [region.code, region])), [regions])
  const recordMap = useMemo(
    () => new Map(dashboard.records.map((record) => [`${record.code}|${record.year}`, record])),
    [dashboard],
  )

  const allSelected = useMemo(
    () => regions.length > 0 && regions.every((region) => selectedCodes.has(region.code)),
    [regions, selectedCodes],
  )

  const pickedRegions = useMemo(() => {
    const eligible = regions.filter((region) => areaType === 'all' || region.type === areaType)
    const eligibleCodes = new Set(eligible.map((region) => region.code))
    if (!allSelected) {
      if (selectedCodes.size === 0) return []
      return eligible
        .filter((region) => selectedCodes.has(region.code))
        .sort((a, b) => a.code.localeCompare(b.code))
        .slice(0, 6)
    }
    const metric =
      tab === 'prevalence'
        ? (record: (typeof dashboard.records)[number]) => lensPrevalence(record, lens)
        : (record: (typeof dashboard.records)[number]) =>
            burdenSource === 'estimated' ? record.estimatedBurden : record.recordedCount
    return yearRecords(dashboard, year)
      .filter((record) => eligibleCodes.has(record.code) && metric(record) !== null)
      .sort((a, b) => (metric(b) ?? 0) - (metric(a) ?? 0))
      .slice(0, 3)
      .map((record) => regionMap.get(record.code))
      .filter((region): region is Region => Boolean(region))
  }, [selectedCodes, allSelected, regions, dashboard, year, lens, areaType, tab, burdenSource, regionMap])

  const option = useMemo<EChartsCoreOption>(() => {
    const provinceRows = YEARS.map((entry) => dashboard.province.find((row) => row.year === entry))
    if (!provinceRows.some(Boolean)) return {}

    const provinceData = provinceRows.map((row) => {
      if (!row) return null
      if (tab === 'prevalence') return provinceLensPrevalence(row, lens)
      return burdenSource === 'estimated' ? row.estimatedBurden : row.recordedCount
    })

    const series: any[] = pickedRegions.map((region, index) => ({
      name: region.shortName,
      type: 'line',
      data: YEARS.map((entry) => {
        const record = recordMap.get(`${region.code}|${entry}`)
        if (!record) return null
        if (tab === 'prevalence') return lensPrevalence(record, lens)
        return burdenSource === 'estimated' ? record.estimatedBurden : record.recordedCount
      }),
      showSymbol: true,
      symbol: 'circle',
      symbolSize: 4,
      connectNulls: false,
      lineStyle: { width: 1.8, color: PALETTE[index % PALETTE.length] },
      itemStyle: { color: PALETTE[index % PALETTE.length] },
      emphasis: { focus: 'series' },
    }))

    series.push({
      name: 'Jabar',
      type: 'line',
      data: provinceData,
      showSymbol: true,
      symbol: 'circle',
      symbolSize: 4,
      connectNulls: false,
      z: 10,
      lineStyle: { width: 2.4, color: '#182c2b', type: 'dashed' },
      itemStyle: { color: '#182c2b' },
      emphasis: { focus: 'series' },
      markLine:
        tab === 'prevalence' && lens === 'survey'
          ? {
              silent: true,
              symbol: 'none',
              lineStyle: { color: '#b4731f', type: 'dashed', width: 1 },
              label: {
                formatter: '2020 kosong',
                color: '#b4731f',
                fontSize: 9,
                position: 'insideEndTop',
              },
              data: [{ xAxis: '2020' }],
            }
          : undefined,
    })

    const maxValue =
      tab === 'prevalence'
        ? lens === 'survey'
          ? 35
          : 15
        : Math.max(
            ...provinceData.filter((value): value is number => value !== null),
            ...series.flatMap((entry) =>
              (entry.data as Array<number | null>).filter((value): value is number => value !== null),
            ),
            1,
          ) * 1.12

    return {
      animationDuration: 350,
      grid: compact
        ? { left: 38, right: 12, top: 16, bottom: 38 }
        : { left: 48, right: 20, top: 34, bottom: 48 },
      legend: {
        bottom: 0,
        type: 'scroll',
        icon: 'roundRect',
        itemWidth: compact ? 6 : 8,
        itemHeight: compact ? 6 : 8,
        textStyle: {
          fontSize: compact ? 8.5 : 9.5,
          color: '#40504d',
          fontFamily: 'Inter Variable, Inter, sans-serif',
        },
      },
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#fbf8f1',
        borderColor: '#ddd4c5',
        borderWidth: 1,
        textStyle: { color: '#182c2b', fontSize: 10.5, fontFamily: 'Inter Variable, Inter, sans-serif' },
        formatter: (params: unknown) => {
          const entries = Array.isArray(params) ? params : [params]
          const yearLabel = (entries[0] as { axisValue?: string } | undefined)?.axisValue ?? ''
          const lines = entries
            .map((entry) => {
              const item = entry as { seriesName?: string; value?: number | null; color?: string }
              if (item.value === null || item.value === undefined) return ''
              return `<div style="display:flex;justify-content:space-between;gap:16px;font-size:10px;line-height:1.6">
                <span><span style="display:inline-block;width:6px;height:6px;border-radius:999px;background:${item.color};margin-right:5px"></span>${item.seriesName}</span>
                <span style="font-weight:600">${formatValue(item.value, tab, burdenSource)}</span>
              </div>`
            })
            .join('')
          return `<div style="min-width:180px;padding:9px 11px"><div style="font-weight:700;font-size:11px;margin-bottom:4px">${yearLabel}</div>${lines}</div>`
        },
      },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: YEARS.map(String),
        axisLine: { lineStyle: { color: '#ddd4c5' } },
        axisTick: { show: false },
        axisLabel: { color: '#6d7268', fontSize: compact ? 8 : 9 },
      },
      yAxis: {
        type: 'value',
        min: 0,
        max: Number.isFinite(maxValue) ? maxValue : undefined,
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: { lineStyle: { color: 'rgba(24,44,43,0.08)', type: 'dashed' } },
        axisLabel: {
          color: '#6d7268',
          fontSize: compact ? 8 : 9,
          formatter: (value: number) =>
            tab === 'prevalence'
              ? `${value}%`
              : value >= 1000
                ? `${Math.round(value / 1000)}rb`
                : String(Math.round(value)),
        },
      },
      series,
    }
  }, [dashboard.province, lens, tab, burdenSource, pickedRegions, recordMap, compact])

  const trendInsight = useMemo(() => {
    if (!compact) return undefined
    const values = YEARS.map((entry) => {
      const row = dashboard.province.find((item) => item.year === entry)
      if (!row) return null
      return tab === 'prevalence'
        ? provinceLensPrevalence(row, lens)
        : burdenSource === 'estimated'
          ? row.estimatedBurden
          : row.recordedCount
    })
    const firstIndex = values.findIndex((value) => value !== null)
    let lastIndex = -1
    for (let index = values.length - 1; index >= 0; index -= 1) {
      if (values[index] !== null) {
        lastIndex = index
        break
      }
    }
    if (firstIndex < 0 || lastIndex <= firstIndex) return undefined
    const first = values[firstIndex] as number
    const last = values[lastIndex] as number
    const delta = last - first
    const amount =
      tab === 'prevalence'
        ? `${Math.abs(delta).toFixed(1).replace('.', ',')} poin`
        : `${fmtCompact(Math.abs(delta))} balita`
    return `${tab === 'prevalence' ? 'Angka stunting' : 'Jumlah kasus'} Jabar ${
      delta <= 0 ? 'turun' : 'naik'
    } ${amount} sejak ${YEARS[firstIndex]}.`
  }, [compact, tab, lens, burdenSource, dashboard.province])

  const { containerRef } = useECharts(option)
  const title = tab === 'prevalence' ? 'Perkembangan angka stunting' : 'Perkembangan jumlah kasus'
  const subtitle =
    tab === 'prevalence'
      ? `${lens === 'survey' ? 'Survei SSGI/SKI' : 'Data program e-PPGBM'} · garis putus-putus = rata-rata Jabar`
      : `${burdenSource === 'estimated' ? 'Perkiraan dari survei' : 'Kasus tercatat program'} · garis putus-putus = Jabar`

  return (
    <ChartCard
      compact={compact}
      insight={trendInsight}
      title={title}
      subtitle={compact ? undefined : subtitle}
      actions={
        <div className="flex flex-wrap items-center gap-1.5">
          <SegmentedControl
            value={tab}
            label="Jenis tren"
            options={[
              { value: 'prevalence', label: 'Persentase' },
              { value: 'burden', label: 'Jumlah kasus' },
            ]}
            onChange={(value) => setTab(value as TrendTab)}
            size="sm"
          />
          {tab === 'burden' ? (
            <SegmentedControl
              value={burdenSource}
              label="Sumber jumlah kasus"
              options={[
                { value: 'estimated', label: 'Perkiraan' },
                { value: 'recorded', label: 'Tercatat' },
              ]}
              onChange={(value) => setBurdenSource(value as BurdenSource)}
              size="sm"
            />
          ) : null}
        </div>
      }
      caption={
        compact ? undefined : (
        <span>
          {pickedRegions.length === 0
            ? selectedCodes.size === 0
              ? 'Tidak ada wilayah dipilih; hanya garis Jabar.'
              : 'Tidak ada wilayah dengan nilai pada tahun ini; hanya garis Jabar.'
            : !allSelected && selectedCodes.size > 0
              ? `Menampilkan ${pickedRegions.length} wilayah terpilih`
              : 'Menampilkan 3 wilayah dengan nilai tertinggi'}{' '}
          {pickedRegions.length ? '+ rata-rata Jabar.' : ''}{' '}
          {tab === 'prevalence' && lens === 'survey' ? '2020 tidak memiliki nilai survei; garis terputus.' : ''}{' '}
          Sumber: {tab === 'prevalence' ? (lens === 'survey' ? 'SSGI/SKI Kemenkes' : 'e-PPGBM Dinkes') : burdenSource === 'estimated' ? 'SSGI/SKI × balita ditimbang' : 'e-PPGBM Dinkes'}.
        </span>
        )
      }
      bodyClassName="flex min-h-0 flex-col"
    >
      {pickedRegions.length || tab === 'burden' ? (
        <div
          ref={containerRef}
          role="img"
          aria-label={`Perkembangan ${tab === 'prevalence' ? 'angka stunting' : 'jumlah kasus'} ${year}`}
          className={compact ? 'h-[210px] w-full min-w-0 2xl:h-[300px]' : 'h-[340px] w-full min-w-0'}
        />
      ) : (
        <EmptyState
          title="Belum ada wilayah untuk ditampilkan"
          body="Pilih wilayah pada filter, atau ubah tahun/lensa. Jika semua nilai kosong, metrik ini tidak tersedia untuk tahun tersebut."
        />
      )}
    </ChartCard>
  )
}
