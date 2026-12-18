import { useMemo } from 'react'
import type { EChartsCoreOption } from 'echarts/core'
import type { Dashboard, FieldKey, Insight, Region, StuntingRecord } from '../lib/types'
import {
  FIELD_META,
  GLOSSARY_TEXT,
  HEATMAP_KEYS,
  directionAdjustedZ,
  fieldLabelLong,
  formatFieldValue,
  provinceMedianFor,
  yearRecords,
} from '../lib/metrics'
import { interpolateRamp } from '../lib/colors'
import { fmtNumber, fmtPct, fmtRatio } from '../lib/format'
import { insightHeatmap } from '../lib/storytelling'
import { useECharts } from '../lib/useECharts'
import { ChartCard, EmptyState } from './ui'

interface Cell {
  code: string
  regionName: string
  key: FieldKey
  raw: number | null
  median: number | null
  z: number
}

export function ProfileHeatmap({
  dashboard,
  year,
  regions,
  visibleCodes,
  onSelectRegion,
  activeCode,
  insight: insightOverride,
  compact = false,
  fullscreen = false,
  onExpand,
}: {
  dashboard: Dashboard
  year: number
  regions: Region[]
  visibleCodes: Set<string>
  onSelectRegion: (code: string) => void
  activeCode: string | null
  insight?: Insight
  compact?: boolean
  fullscreen?: boolean
  onExpand?: () => void
}) {
  const regionByCode = useMemo(() => new Map(regions.map((region) => [region.code, region])), [regions])
  const all = useMemo(() => yearRecords(dashboard, year), [dashboard, year])
  const insight = useMemo(
    () => insightOverride ?? insightHeatmap(dashboard, year, visibleCodes),
    [insightOverride, dashboard, year, visibleCodes],
  )

  const { rows, cells, medians, xKeys } = useMemo(() => {
    const zCurves = new Map<FieldKey, Map<string, number>>()
    const med = new Map<FieldKey, number | null>()
    for (const key of HEATMAP_KEYS) {
      zCurves.set(key, directionAdjustedZ(all, key))
      med.set(key, provinceMedianFor(all, key))
    }
    const visible = all.filter((record) => visibleCodes.has(record.code))
    const scores = visible.map((record) => {
      const valid = HEATMAP_KEYS.map((key) => zCurves.get(key)?.get(record.code)).filter(
        (value): value is number => value !== undefined && Number.isFinite(value),
      )
      const avg = valid.length ? valid.reduce((a, b) => a + b, 0) / valid.length : -Infinity
      return { code: record.code, avg }
    })
    scores.sort((a, b) => b.avg - a.avg)
    const ordered = scores
      .map((score) => regionByCode.get(score.code))
      .filter((region): region is Region => region !== undefined)
    const cellList: Cell[] = []
    for (const region of ordered) {
      const record = all.find((item) => item.code === region.code)
      if (!record) continue
      for (const key of HEATMAP_KEYS) {
        const z = zCurves.get(key)?.get(region.code)
        if (z === undefined) continue
        cellList.push({
          code: region.code,
          regionName: region.shortName,
          key,
          raw: record[key],
          median: med.get(key) ?? null,
          z,
        })
      }
    }
    return { rows: ordered, cells: cellList, medians: med, xKeys: HEATMAP_KEYS }
  }, [all, visibleCodes, regionByCode])

  const option = useMemo<EChartsCoreOption>(() => {
    if (!rows.length || !cells.length) return {}
    const yLabels = rows.map((region) => region.shortName)
    const xLabels = xKeys.map((key) => FIELD_META[key].shortLabel)
    return {
      animationDuration: 280,
      grid: { left: 4, right: 8, top: 4, bottom: 4, containLabel: true },
      tooltip: {
        trigger: 'item',
        backgroundColor: '#fbf8f1',
        borderColor: '#ddd4c5',
        borderWidth: 1,
        padding: [8, 10],
        textStyle: { color: '#182c2b', fontSize: 11, fontFamily: 'Inter Variable, Inter, sans-serif' },
        formatter: (params: any) => {
          const code = params?.data?.code as string | undefined
          const key = params?.data?.key as FieldKey | undefined
          if (!code || !key) return ''
          const cell = cells.find((item) => item.code === code && item.key === key)
          if (!cell) return ''
          const sign = cell.z > 0.5 ? 'lebih buruk' : cell.z < -0.5 ? 'lebih baik' : 'mendekati rata-rata'
          const rawText = key === 'posyanduActiveRatio' ? fmtRatio(cell.raw, 1) : formatFieldValue(key, cell.raw)
          const medianText = key === 'posyanduActiveRatio' ? fmtRatio(cell.median, 1) : formatFieldValue(key, cell.median)
          return `<div style="font-weight:700;margin-bottom:3px">${cell.regionName}</div>
            <div style="font-size:11px;color:#40504d">${fieldLabelLong(key)}: <b>${rawText}</b></div>
            <div style="font-size:10px;color:#6d7268">Median wilayah: ${medianText}</div>
            <div style="margin-top:4px;font-size:10px;color:#40504d">z arah-terkoreksi: <b>${cell.z > 0 ? '+' : ''}${fmtNumber(cell.z, 2)}</b> (${sign})</div>
            <div style="margin-top:5px;font-size:9px;color:#6d7268">Klik untuk profil wilayah</div>`
        },
      },
      xAxis: {
        type: 'category',
        data: xLabels,
        position: 'bottom',
        splitArea: { show: false },
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { color: '#40504d', fontSize: compact && !fullscreen ? 9 : 10, fontWeight: 600, interval: 0 },
      },
      yAxis: {
        type: 'category',
        data: yLabels,
        inverse: true,
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: {
          color: '#40504d',
          fontSize: compact && !fullscreen ? 7.6 : 9.5,
          width: compact && !fullscreen ? 86 : 120,
          overflow: 'truncate',
          interval: 0,
          fontFamily: 'Inter Variable, Inter, sans-serif',
        },
      },
      visualMap: {
        show: false,
        type: 'continuous',
        min: -1.8,
        max: 1.8,
        seriesIndex: 0,
        inRange: { color: ['#0f6b66', '#5fa9a1', '#cfe3df', '#f4efe2', '#efc2a8', '#d48257', '#8f2430'] },
      },
      series: [
        {
          type: 'heatmap',
          data: cells.map((cell) => ({
            value: [FIELD_META[cell.key].shortLabel, cell.regionName, Number(cell.z.toFixed(3))],
            code: cell.code,
            key: cell.key,
            itemStyle: {
              color: interpolateRamp(
                ['#0f6b66', '#5fa9a1', '#cfe3df', '#f4efe2', '#efc2a8', '#d48257', '#8f2430'],
                (Math.min(1.8, Math.max(-1.8, cell.z)) + 1.8) / 3.6,
              ),
              borderColor: activeCode === cell.code ? '#182c2b' : '#ffffff',
              borderWidth: activeCode === cell.code ? 1.6 : 0.8,
            },
          })),
          label: { show: false },
          emphasis: {
            itemStyle: { borderColor: '#182c2b', borderWidth: 1.4 },
          },
          progressive: 0,
          cursor: 'pointer',
        },
      ],
    }
  }, [rows, cells, xKeys, activeCode, compact, fullscreen])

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
      title={compact ? 'Profil faktor risiko' : 'Profil determinan per daerah'}
      subtitle={
        compact
          ? undefined
          : `Warna = z-score arah-terkoreksi terhadap rata-rata 27 kab/kota: merah berarti kondisi lebih buruk, teal lebih baik. Sel kosong berarti nilai tidak valid/di-flag. BBLR: semakin rendah semakin baik; ASI, IMD, sanitasi, dan posyandu: semakin tinggi semakin baik. ${GLOSSARY_TEXT}.`
      }
      actions={
        <div className="hidden items-center gap-2 text-[9px] text-muted sm:flex">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-teal" /> lebih baik
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-coral" /> lebih buruk
          </span>
        </div>
      }
      bodyClassName="flex min-h-0 flex-col"
    >
      {rows.length && cells.length ? (
        <div
          ref={containerRef}
          className={fullscreen || compact ? 'min-h-0 w-full flex-1' : 'h-[500px] w-full'}
          role="img"
          aria-label={`Heatmap profil determinan ${year}`}
        />
      ) : (
        <EmptyState title="Tidak ada daerah pada filter ini" body="Tidak ada nilai determinan yang valid untuk ditampilkan pada tahun dan filter wilayah ini." />
      )}
    </ChartCard>
  )
}
