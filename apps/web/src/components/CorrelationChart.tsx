import { useMemo, useState } from 'react'
import type { EChartsCoreOption } from 'echarts/core'
import type { CorrelationSpec, Dashboard } from '../lib/types'
import { DETERMINANT_KEYS, FIELD_META, GLOSSARY_TEXT, fieldLabelLong } from '../lib/metrics'
import { insightCorrelation } from '../lib/storytelling'
import { fmtNumber } from '../lib/format'
import { useECharts } from '../lib/useECharts'
import { ChartCard, SegmentedControl } from './ui'

function rhoText(rho: number): string {
  return fmtNumber(rho, 2).replace('-', '−')
}

function pText(p: number): string {
  return p < 0.001 ? 'p < 0,001' : `p = ${fmtNumber(p, 3)}`
}

export function CorrelationChart({
  dashboard,
  compact = false,
  fullscreen = false,
  onExpand,
}: {
  dashboard: Dashboard
  compact?: boolean
  fullscreen?: boolean
  onExpand?: () => void
}) {
  const [spec, setSpec] = useState<CorrelationSpec>('pooled')
  const insight = useMemo(() => insightCorrelation(dashboard, spec), [dashboard, spec])
  const entries = useMemo(() => {
    const map = new Map(dashboard.correlations[spec].map((entry) => [entry.key, entry]))
    return DETERMINANT_KEYS.map((key) => map.get(key)).filter((entry): entry is NonNullable<typeof entry> => entry !== undefined)
  }, [dashboard, spec])

  const option = useMemo<EChartsCoreOption>(() => {
    if (!entries.length) return {}
    const ordered = [...entries].sort((a, b) => b.rho - a.rho)
    const rawMax = Math.max(0.3, ...ordered.map((entry) => Math.abs(entry.rho)))
    const step = rawMax > 0.45 ? 0.2 : 0.1
    const maxAbs = Math.ceil((rawMax * 1.12) / step) * step
    const labels = ordered.map((entry) => FIELD_META[entry.key].shortLabel)
    return {
      animationDuration: 300,
      grid: { left: 4, right: 30, top: 8, bottom: 6, containLabel: true },
      tooltip: {
        trigger: 'item',
        backgroundColor: '#fbf8f1',
        borderColor: '#ddd4c5',
        borderWidth: 1,
        padding: [8, 10],
        textStyle: { color: '#182c2b', fontSize: 11, fontFamily: 'Inter Variable, Inter, sans-serif' },
        formatter: (params: any) => {
          const key = params?.data?.key
          const entry = ordered.find((item) => item.key === key)
          if (!entry) return ''
          const meta = FIELD_META[entry.key]
          const dir = entry.rho > 0 ? 'positif' : entry.rho < 0 ? 'negatif' : 'nol'
          const sign = entry.significant ? 'signifikan (p < 0,05)' : 'tidak signifikan (p ≥ 0,05)'
          return `<div style="font-weight:700;margin-bottom:3px">${fieldLabelLong(entry.key)}</div>
            <div style="font-size:16px;font-weight:700">ρ = ${rhoText(entry.rho)}</div>
            <div style="font-size:10px;color:#6d7268">${pText(entry.pValue)} · n = ${entry.n}</div>
            <div style="margin-top:4px;font-size:10px;color:#40504d">Arah ${dir}; ${sign}.</div>
            <div style="margin-top:5px;font-size:9px;color:#6d7268">Korelasi peringkat Spearman; asosiasi tingkat wilayah, bukan sebab-akibat.${meta.kind === 'count' ? ' Indikator jumlah absolut dipengaruhi ukuran wilayah.' : ''}</div>`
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
          formatter: (value: number) => (value > 0 ? `+${fmtNumber(value, 1)}` : fmtNumber(value, 1).replace('-', '−')),
        },
        splitLine: { lineStyle: { color: '#e9e2d6', type: 'dashed' } },
      },
      yAxis: {
        type: 'category',
        inverse: true,
        data: labels,
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: {
          color: '#40504d',
          fontSize: compact && !fullscreen ? 8.6 : 10,
          fontWeight: 600,
          fontFamily: 'Inter Variable, Inter, sans-serif',
        },
      },
      series: [
        {
          type: 'bar',
          barWidth: compact && !fullscreen ? 10 : 13,
          data: ordered.map((entry) => ({
            value: entry.rho,
            key: entry.key,
            itemStyle: {
              color: entry.rho >= 0 ? '#b84a2f' : '#0f6b66',
              opacity: entry.significant ? 0.92 : 0.38,
              borderRadius: entry.rho >= 0 ? [0, 4, 4, 0] : [4, 0, 0, 4],
              borderColor: entry.significant ? 'transparent' : entry.rho >= 0 ? '#b84a2f' : '#0f6b66',
              borderWidth: entry.significant ? 0 : 0.8,
            },
            label: {
              show: true,
              position: entry.rho >= 0 ? 'right' : 'left',
              distance: 5,
              formatter: () =>
                `${rhoText(entry.rho)}${entry.significant ? (entry.pValue < 0.01 ? '**' : '*') : ''}`,
              color: entry.significant ? '#40504d' : '#8a8f86',
              fontSize: compact && !fullscreen ? 8.2 : 9.5,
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
        },
      ],
    }
  }, [entries, compact, fullscreen])

  const { containerRef } = useECharts(option)

  return (
    <ChartCard
      compact={compact}
      fullscreen={fullscreen}
      onExpand={onExpand}
      insight={insight}
      title="Korelasi dengan prevalensi stunting"
      subtitle={
        compact
          ? undefined
          : `Koefisien korelasi peringkat Spearman (ρ) tiap determinan dengan prevalensi stunting. Batang pudar = tidak signifikan pada α = 5%; * p < 0,05; ** p < 0,01. Asosiasi tingkat wilayah, bukan sebab-akibat. ${GLOSSARY_TEXT}.`
      }
      actions={
        <SegmentedControl
          value={spec}
          label="Spesifikasi korelasi"
          options={[
            { value: 'pooled', label: 'Utama', title: 'Panel bersih 2019–2024' },
            { value: 'recent', label: '2022–24', title: 'Jendela 2022–2024' },
            { value: 'raw', label: 'Mentah', title: 'Nilai mentah tanpa aturan flag, 2019–2024' },
          ]}
          onChange={(value) => setSpec(value as CorrelationSpec)}
          size="sm"
        />
      }
      bodyClassName="flex min-h-0 flex-col"
    >
      <div className="mb-1 flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 text-[9px] text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-coral" /> korelasi positif
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-teal" /> korelasi negatif
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-paper-deep ring-1 ring-line" /> tidak signifikan
        </span>
      </div>
      <div
        ref={containerRef}
        className={fullscreen || compact ? 'min-h-0 w-full flex-1' : 'h-[420px] w-full'}
        role="img"
        aria-label="Korelasi determinan dengan prevalensi stunting"
      />
    </ChartCard>
  )
}
