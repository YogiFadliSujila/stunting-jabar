import { useMemo, useState } from 'react'
import type { EChartsCoreOption } from 'echarts/core'
import type { ProvinceYear, StuntingRecord } from '../lib/types'
import { fmtCompact, fmtRatio } from '../lib/format'
import { interpolateRamp, RATIO_RAMP } from '../lib/colors'
import { useECharts } from '../lib/useECharts'
import { ChartCard, EmptyState } from './ui'

export function DataGapChart({
  records,
  province,
  year,
  onSelectRegion,
  activeCode,
  regionName,
  compact = false,
  onExpand,
  fullscreen = false,
}: {
  records: StuntingRecord[]
  province: ProvinceYear
  year: number
  onSelectRegion: (code: string) => void
  activeCode: string | null
  regionName: (code: string) => string
  compact?: boolean
  onExpand?: () => void
  fullscreen?: boolean
}) {
  const [limit, setLimit] = useState(compact ? 'all' : '15')

  const rows = useMemo(() => {
    const valid = records
      .filter(
        (record) =>
          record.recordingRatio !== null &&
          record.estimatedBurden !== null &&
          record.recordedCount !== null,
      )
      .sort((a, b) => (a.recordingRatio ?? 0) - (b.recordingRatio ?? 0))
    return limit === 'all' ? valid : valid.slice(0, Number(limit))
  }, [records, limit])

  const xMax = Math.ceil((Math.max(0.5, ...rows.map((record) => record.recordingRatio ?? 0)) * 1.05) / 0.1) * 0.1

  const option = useMemo<EChartsCoreOption>(() => {
    if (!rows.length) return {}
    return {
      animationDuration: 300,
      grid: compact && !fullscreen
        ? { left: 88, right: 44, top: 8, bottom: 22 }
        : { left: 112, right: 64, top: 14, bottom: 30 },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: '#fbf8f1',
        borderColor: '#ddd4c5',
        borderWidth: 1,
        textStyle: { color: '#182c2b', fontSize: 10.5, fontFamily: 'Inter Variable, Inter, sans-serif' },
        formatter: (params: unknown) => {
          const entries = Array.isArray(params) ? params : [params]
          const index = (entries[0] as { dataIndex?: number } | undefined)?.dataIndex ?? 0
          const record = rows[index]
          if (!record) return ''
          return `<div style="min-width:220px;padding:9px 11px;font-family:Inter Variable,Inter,sans-serif">
            <div style="font-weight:700;font-size:12px">${regionName(record.code)}</div>
            <div style="margin-top:4px;font-size:17px;font-weight:700">${fmtRatio(record.recordingRatio)}</div>
            <div style="margin-top:2px;font-size:10px;color:#40504d">Tercatat ${fmtCompact(record.recordedCount)} · perkiraan ${fmtCompact(record.estimatedBurden)}</div>
            <div style="margin-top:4px;font-size:9px;color:#6d7268">Pencatatan kasus, bukan cakupan resmi</div>
          </div>`
        },
      },
      xAxis: {
        type: 'value',
        min: 0,
        max: xMax,
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: { lineStyle: { color: 'rgba(24,44,43,0.08)', type: 'dashed' } },
        axisLabel: {
          color: '#6d7268',
          fontSize: compact && !fullscreen ? 8 : 9,
          formatter: (value: number) => `${Math.round(value * 100)}%`,
        },
      },
      yAxis: {
        type: 'category',
        inverse: true,
        data: rows.map((record) => regionName(record.code)),
        axisTick: { show: false },
        axisLine: { show: false },
        axisLabel: { color: '#40504d', fontSize: compact && !fullscreen ? 8.5 : 9.5, width: compact && !fullscreen ? 78 : 100, overflow: 'truncate' },
      },
      series: [
        {
          type: 'bar',
          data: rows.map((record) => ({
            value: record.recordingRatio ?? 0,
            itemStyle: {
              color: interpolateRamp(RATIO_RAMP, Math.min(1, Math.max(0, record.recordingRatio ?? 0))),
              borderRadius: [0, 4, 4, 0],
              borderColor: activeCode === record.code ? '#182c2b' : 'transparent',
              borderWidth: activeCode === record.code ? 1.5 : 0,
            },
          })),
          barWidth: compact && !fullscreen ? 9 : 12,
          label: {
            show: true,
            position: 'right',
            color: '#40504d',
            fontSize: compact && !fullscreen ? 8 : 9,
            formatter: (params: { value?: number }) =>
              params.value === undefined ? '' : `${Math.round(params.value * 100)}%`,
          },
          markLine:
            province.recordingRatio !== null
              ? {
                  silent: true,
                  symbol: 'none',
                  lineStyle: { color: '#182c2b', type: 'dashed', width: 1, opacity: 0.55 },
                  label: { show: false },
                  data: [{ xAxis: province.recordingRatio }],
                }
              : undefined,
        },
      ],
    }
  }, [rows, province.recordingRatio, activeCode, regionName, xMax, compact, fullscreen])

  const { containerRef } = useECharts(option, (event) => {
    const index = (event as { dataIndex?: number }).dataIndex
    if (typeof index === 'number') {
      const record = rows[index]
      if (record) onSelectRegion(record.code)
    }
  })

  const gapInsight =
    compact && province.recordingRatio !== null
      ? `Jabar baru mencatat ${fmtRatio(province.recordingRatio)} dari perkiraan kasus.`
      : undefined

  return (
    <ChartCard
      compact={compact}
      fullscreen={fullscreen}
      onExpand={onExpand}
      insight={gapInsight}
      title={compact ? 'Pencatatan kasus terendah' : 'Cakupan pencatatan kasus per daerah'}
      subtitle={compact ? undefined : `Kasus tercatat program dibanding perkiraan dari survei · ${year}`}
      actions={
        compact ? undefined : (
          <select
            value={limit}
            onChange={(event) => setLimit(event.target.value)}
            className="h-8 rounded-md border border-line bg-white/70 px-2 text-[10px] font-semibold text-ink outline-none focus:border-teal"
            aria-label="Jumlah daerah pada grafik pencatatan kasus"
          >
            <option value="15">15 terendah</option>
            <option value="all">Semua</option>
          </select>
        )
      }
      caption={
        compact ? undefined : (
          <span>
            Perkiraan = angka survei × balita ditimbang. Tercatat = jumlah kasus dari program e-PPGBM. Persentase rendah
            berarti masih banyak kasus yang belum tercatat, bukan berarti stunting otomatis lebih rendah. Di atas 100%
            berarti kasus tercatat melebihi perkiraan. Garis putus-putus = rata-rata Jabar {fmtRatio(province.recordingRatio)}.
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
              aria-label={`Pencatatan kasus terendah ${year}`}
              style={{ height: fullscreen ? Math.max(240, rows.length * 25 + 44) : Math.max(180, rows.length * 19 + 28) }}
              className="w-full min-w-0"
            />
          </div>
        ) : (
          <div
            ref={containerRef}
            role="img"
            aria-label={`Kesenjangan pencatatan ${year}`}
            style={{ height: Math.max(240, rows.length * 25 + 44) }}
            className="w-full min-w-0"
          />
        )
      ) : (
        <EmptyState
          title="Data pencatatan belum tersedia"
          body="Grafik ini membutuhkan angka survei, perkiraan kasus, dan jumlah kasus tercatat pada tahun yang sama. Coba tahun 2019–2024."
        />
      )}
    </ChartCard>
  )
}
