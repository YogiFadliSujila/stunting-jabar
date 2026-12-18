import { useMemo, useState } from 'react'
import type { EChartsCoreOption } from 'echarts/core'
import type { Insight, Region, StuntingRecord } from '../lib/types'
import { changeColor, colorForValue, prevalenceColor, RISK_RAMP } from '../lib/colors'
import { findRecordIn } from '../lib/metrics'
import type { RankingMetric } from '../lib/storytelling'
import { useECharts } from '../lib/useECharts'
import { ChartCard, EmptyState, SegmentedControl } from './ui'
import { fmtNumber, fmtPct } from '../lib/format'

interface Row {
  code: string
  name: string
  value: number
  color: string
  display: string
}

export function RankingChart({
  records,
  regions,
  year,
  previousYear,
  allRecords,
  metric,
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
  previousYear: number | null
  allRecords: StuntingRecord[]
  metric: RankingMetric
  onSelectRegion: (code: string) => void
  activeCode: string | null
  insight: Insight
  compact?: boolean
  fullscreen?: boolean
  onExpand?: () => void
}) {
  const [view, setView] = useState<'priority' | 'best'>('priority')
  const regionByCode = useMemo(() => new Map(regions.map((region) => [region.code, region])), [regions])

  const rows = useMemo<Row[]>(() => {
    const countValues = records.map((record) => record.stuntingCount).filter((value): value is number => value !== null)
    const countMax = Math.max(1, ...countValues)
    const list: Row[] = []
    for (const record of records) {
      const region = regionByCode.get(record.code)
      if (!region) continue
      if (metric === 'prevalence') {
        if (record.stuntingPrevalence === null) continue
        list.push({
          code: record.code,
          name: region.shortName,
          value: record.stuntingPrevalence,
          color: prevalenceColor(record.stuntingPrevalence),
          display: fmtPct(record.stuntingPrevalence, 1),
        })
      } else if (metric === 'count') {
        if (record.stuntingCount === null) continue
        list.push({
          code: record.code,
          name: region.shortName,
          value: record.stuntingCount,
          color: colorForValue(record.stuntingCount, 0, countMax, RISK_RAMP),
          display: fmtNumber(record.stuntingCount, 0),
        })
      } else {
        if (previousYear === null || record.stuntingPrevalence === null) continue
        const prev = findRecordIn(allRecords, record.code, previousYear)
        if (!prev || prev.stuntingPrevalence === null) continue
        const delta = record.stuntingPrevalence - prev.stuntingPrevalence
        list.push({
          code: record.code,
          name: region.shortName,
          value: delta,
          color: changeColor(delta, 10),
          display: `${delta > 0 ? '+' : delta < 0 ? '−' : ''}${fmtNumber(Math.abs(delta), 1)}`,
        })
      }
    }
    return list.sort((a, b) => (view === 'priority' ? b.value - a.value : a.value - b.value))
  }, [records, regionByCode, metric, previousYear, allRecords, view])

  const shown = useMemo(() => {
    const limit = compact && !fullscreen ? 8 : 10
    return rows.slice(0, limit)
  }, [rows, compact, fullscreen])

  const option = useMemo<EChartsCoreOption>(() => {
    const ordered = [...shown].reverse()
    return {
      animationDuration: 300,
      grid: { left: 4, right: 52, top: 4, bottom: 4, containLabel: true },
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
          const row = shown.find((entry) => entry.name === item?.name)
          if (!row) return ''
          const suffix = metric === 'count' ? ' balita' : metric === 'change' ? ' poin' : ''
          return `<div style="font-weight:700;margin-bottom:3px">${row.name}</div><div style="font-size:16px;font-weight:700">${row.display}${suffix}</div><div style="margin-top:4px;font-size:9px;color:#6d7268">Klik untuk profil wilayah</div>`
        },
      },
      xAxis: {
        type: 'value',
        show: false,
        max: (value: { max: number }) => value.max * 1.04,
      },
      yAxis: {
        type: 'category',
        data: ordered.map((row) => row.name),
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: {
          color: '#40504d',
          fontSize: compact && !fullscreen ? 8.8 : 10,
          width: compact && !fullscreen ? 92 : 130,
          overflow: 'truncate',
          fontFamily: 'Inter Variable, Inter, sans-serif',
        },
      },
      series: [
        {
          type: 'bar',
          data: ordered.map((row) => ({
            value: row.value,
            code: row.code,
            name: row.name,
            itemStyle: {
              color: row.color,
              borderRadius: [0, 4, 4, 0],
              borderColor: activeCode === row.code ? '#182c2b' : 'transparent',
              borderWidth: activeCode === row.code ? 1.5 : 0,
            },
            label: {
              show: true,
              position: 'right',
              distance: 5,
              formatter: () => row.display,
              color: '#40504d',
              fontSize: compact && !fullscreen ? 8.6 : 10,
              fontWeight: 600,
              fontFamily: 'Inter Variable, Inter, sans-serif',
            },
          })),
          barWidth: compact && !fullscreen ? 9 : 13,
          emphasis: { itemStyle: { opacity: 0.85 } },
          cursor: 'pointer',
        },
      ],
    }
  }, [shown, metric, activeCode, compact, fullscreen])

  const { containerRef } = useECharts(option, (event) => {
    const code = event.data?.code
    if (typeof code === 'string') onSelectRegion(code)
  })

  const compactTitle =
    metric === 'count' ? 'Peringkat jumlah balita' : metric === 'change' ? 'Peringkat perubahan' : 'Peringkat prevalensi'

  return (
    <ChartCard
      compact={compact}
      fullscreen={fullscreen}
      onExpand={onExpand}
      insight={insight}
      title={compact ? compactTitle : 'Peringkat wilayah'}
      subtitle={
        compact
          ? undefined
          : metric === 'count'
            ? 'Daerah dengan jumlah balita stunting terbesar/terkecil pada tahun terpilih.'
            : metric === 'change'
              ? 'Perubahan poin prevalensi terhadap tahun sebelumnya.'
              : 'Peringkat prevalensi stunting; warna batang mengikuti kelas prevalensi.'
      }
      actions={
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
      }
      bodyClassName="flex min-h-0 flex-col"
    >
      {shown.length ? (
        <div
          ref={containerRef}
          className={fullscreen || compact ? 'min-h-0 w-full flex-1' : 'h-[420px] w-full'}
          role="img"
          aria-label={`Peringkat wilayah ${year}`}
        />
      ) : (
        <EmptyState title="Tidak ada nilai untuk ditampilkan" body={`Tidak ada data ${metric === 'change' ? 'perubahan' : 'prevalensi/jumlah'} pada filter wilayah dan tahun ini.`} />
      )}
    </ChartCard>
  )
}
