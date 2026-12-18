import { useEffect, useMemo, useState } from 'react'
import type { EChartsCoreOption } from 'echarts/core'
import type { Lens, ProvinceYear, StuntingRecord } from '../lib/types'
import { lensPrevalence, median, provinceLensPrevalence } from '../lib/metrics'
import { fmtCompact, fmtPct, fmtRatio } from '../lib/format'
import { QUADRANTS, quadrantFor, type QuadrantKey } from '../lib/insights'
import { useECharts } from '../lib/useECharts'
import { ChartCard, EmptyState, LegendDots, SegmentedControl } from './ui'

type BurdenSource = 'estimated' | 'recorded'

interface Point {
  record: StuntingRecord
  x: number
  y: number
  quadrant: QuadrantKey
  label: string
}

function burdenValue(record: StuntingRecord, source: BurdenSource): number | null {
  return source === 'estimated' ? record.estimatedBurden : record.recordedCount
}

export function QuadrantChart({
  records,
  province,
  year,
  lens,
  onSelectRegion,
  activeCode,
  showFlags,
  regionName,
  compact = false,
}: {
  records: StuntingRecord[]
  province: ProvinceYear
  year: number
  lens: Lens
  onSelectRegion: (code: string) => void
  activeCode: string | null
  showFlags: boolean
  regionName: (code: string) => string
  compact?: boolean
}) {
  const [burdenSource, setBurdenSource] = useState<BurdenSource>(lens === 'survey' ? 'estimated' : 'recorded')
  const [scale, setScale] = useState<'linear' | 'log'>('linear')

  useEffect(() => {
    setBurdenSource(lens === 'survey' ? 'estimated' : 'recorded')
  }, [lens])

  const points = useMemo<Point[]>(() => {
    const base = records
      .map((record) => {
        const x = lensPrevalence(record, lens)
        const y = burdenValue(record, burdenSource)
        return x !== null && y !== null ? { record, x, y } : null
      })
      .filter((entry): entry is { record: StuntingRecord; x: number; y: number } => Boolean(entry))
    const xThreshold = provinceLensPrevalence(province, lens) ?? median(base.map((entry) => entry.x)) ?? 0
    const yThreshold = median(base.map((entry) => entry.y)) ?? 0
    return base.map((entry) => ({
      ...entry,
      quadrant: quadrantFor(entry.x, entry.y, xThreshold, yThreshold),
      label: regionName(entry.record.code),
    }))
  }, [records, lens, burdenSource, province, regionName])

  const xThreshold = provinceLensPrevalence(province, lens) ?? median(points.map((point) => point.x)) ?? 0
  const yThreshold = median(points.map((point) => point.y)) ?? 0
  const maxScore = Math.max(...points.map((point) => point.x * point.y), 1)
  const highlights = new Set(
    [...points]
      .sort((a, b) => b.x * b.y - a.x * a.y)
      .slice(0, 5)
      .map((point) => point.record.code)
      .concat(activeCode ? [activeCode] : []),
  )
  const priority = [...points].sort((a, b) => b.x * b.y - a.x * a.y).slice(0, 5)
  const maxX = Math.ceil((Math.max(lens === 'survey' ? 35 : 15, ...points.map((point) => point.x)) * 1.06) / 5) * 5
  const positiveY = points.map((point) => point.y).filter((value) => value > 0)
  const minY = Math.min(...positiveY, 1)
  const maxY = Math.ceil((Math.max(...points.map((point) => point.y), 1) * 1.12) / 5000) * 5000

  const option = useMemo<EChartsCoreOption>(() => {
    if (!points.length) return {}
    return {
      animationDuration: 350,
      grid: compact
        ? { left: 42, right: 12, top: 16, bottom: 34 }
        : { left: 54, right: 22, top: 30, bottom: 46 },
      tooltip: {
        trigger: 'item',
        backgroundColor: '#fbf8f1',
        borderColor: '#ddd4c5',
        borderWidth: 1,
        padding: 0,
        textStyle: { color: '#182c2b', fontSize: 10.5, fontFamily: 'Inter Variable, Inter, sans-serif' },
        formatter: (params: unknown) => {
          const data = (params as { data?: { point?: Point } }).data
          const point = data?.point
          if (!point) return ''
          const quadrant = QUADRANTS[point.quadrant]
          const flags = showFlags ? point.record.flags.slice(0, 2) : []
          return `<div style="min-width:210px;padding:9px 11px;font-family:Inter Variable,Inter,sans-serif">
            <div style="font-weight:700;font-size:12px">${regionName(point.record.code)}</div>
            <div style="margin-top:4px;font-size:17px;font-weight:700">${fmtPct(point.x)} <span style="font-size:10px;font-weight:400;color:#6d7268">angka stunting</span></div>
            <div style="font-size:11px;color:#40504d">${fmtCompact(point.y)} balita ${burdenSource === 'estimated' ? 'perkiraan' : 'tercatat'}</div>
            <div style="margin-top:5px;font-size:9.5px;color:${quadrant.color};font-weight:600">${quadrant.label}</div>
            ${flags.length ? `<div style="margin-top:4px;font-size:9px;color:#b4731f">⚠ ${flags.join(' · ')}</div>` : ''}
            <div style="margin-top:5px;font-size:9px;color:#6d7268">Klik untuk profil daerah</div>
          </div>`
        },
      },
      xAxis: {
        type: 'value',
        min: 0,
        max: maxX,
        name: compact ? 'Angka stunting' : 'Angka stunting (%)',
        nameLocation: 'middle',
        nameGap: compact ? 22 : 26,
        nameTextStyle: { color: '#6d7268', fontSize: compact ? 8 : 9.5 },
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: { lineStyle: { color: 'rgba(24,44,43,0.08)', type: 'dashed' } },
        axisLabel: { color: '#6d7268', fontSize: compact ? 8 : 9, formatter: (value: number) => `${value}%` },
      },
      yAxis: {
        type: scale === 'log' ? 'log' : 'value',
        min: scale === 'log' ? Math.max(minY * 0.6, 1) : 0,
        max: maxY,
        name: compact ? 'Jumlah kasus' : burdenSource === 'estimated' ? 'Perkiraan kasus (balita)' : 'Kasus tercatat (balita)',
        nameLocation: 'middle',
        nameGap: compact ? 32 : 42,
        nameTextStyle: { color: '#6d7268', fontSize: compact ? 8 : 9.5 },
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: { lineStyle: { color: 'rgba(24,44,43,0.08)', type: 'dashed' } },
        axisLabel: {
          color: '#6d7268',
          fontSize: compact ? 8 : 9,
          formatter: (value: number) => (value >= 1000 ? `${Math.round(value / 1000)}rb` : String(value)),
        },
      },
      series: [
        {
          type: 'scatter',
          data: points.map((point) => ({
            value: [point.x, point.y],
            point,
            symbolSize: 7 + Math.min(11, Math.sqrt(point.record.analysisWeight ?? 10000) / 55),
            itemStyle: {
              color: QUADRANTS[point.quadrant].color,
              opacity: 0.85,
              borderColor: activeCode === point.record.code ? '#182c2b' : '#fbf8f1',
              borderWidth: activeCode === point.record.code ? 2 : 1,
            },
            label: {
              show: highlights.has(point.record.code),
              formatter: regionName(point.record.code).replace('Kab. ', '').replace('Kota ', ''),
              position: 'top',
              color: '#40504d',
              fontSize: 8.5,
              fontWeight: 600,
            },
          })),
          emphasis: {
            scale: 1.25,
            itemStyle: { borderColor: '#182c2b', borderWidth: 2 },
          },
          markLine: {
            silent: true,
            symbol: 'none',
            lineStyle: { color: 'rgba(24,44,43,0.45)', type: 'dashed', width: 1 },
            label: {
              color: '#6d7268',
              fontSize: 8.5,
              formatter: (params: { name?: string }) => params.name ?? '',
            },
            data: [
              {
                xAxis: xThreshold,
                name: `Rata-rata Jabar ${fmtPct(xThreshold)}`,
                label: { show: false },
              },
              {
                yAxis: yThreshold,
                name: `Median beban ${fmtCompact(yThreshold)}`,
                label: { show: false },
              },
            ],
          },
        },
      ],
    }
  }, [
    points,
    maxX,
    maxY,
    minY,
    scale,
    burdenSource,
    xThreshold,
    yThreshold,
    activeCode,
    highlights,
    regionName,
    showFlags,
    compact,
  ])

  const { containerRef } = useECharts(option, (event) => {
    const data = event.data as { point?: Point } | undefined
    if (data?.point) onSelectRegion(data.point.record.code)
  })

  const quadrantCounts = (Object.keys(QUADRANTS) as QuadrantKey[]).map((key) => ({
    key,
    ...QUADRANTS[key],
    count: points.filter((point) => point.quadrant === key).length,
  }))
  const quadrantInsight =
    compact && points.length
      ? (() => {
          const count = points.filter((point) => point.quadrant === 'priority').length
          return `${count} daerah prioritas utama; ${priority[0]?.label ?? '—'} perlu perhatian terbesar.`
        })()
      : undefined

  return (
    <ChartCard
      compact={compact}
      insight={quadrantInsight}
      title={compact ? 'Prioritas penanganan' : 'Prioritas daerah: angka vs jumlah kasus'}
      subtitle={compact ? undefined : `Kanan atas = angka dan jumlah kasus sama-sama tinggi · ${year} · ${lens === 'survey' ? 'data survei' : 'data program'}`}
      actions={
        <div className="flex flex-wrap items-center gap-1.5">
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
          {!compact ? (
            <SegmentedControl
              value={scale}
              label="Skala sumbu jumlah kasus"
              options={[
                { value: 'linear', label: 'Linear' },
                { value: 'log', label: 'Log' },
              ]}
              onChange={(value) => setScale(value as 'linear' | 'log')}
              size="sm"
            />
          ) : null}
        </div>
      }
      caption={
        compact ? undefined : (
          <span>
            X: {lens === 'survey' ? 'angka stunting survei' : 'angka stunting program'}; Y:{' '}
            {burdenSource === 'estimated' ? 'perkiraan jumlah kasus (angka survei × balita ditimbang)' : 'jumlah kasus tercatat program e-PPGBM'}.
            Garis putus-putus: rata-rata angka Jabar {fmtPct(xThreshold)} dan median jumlah kasus {fmtCompact(yThreshold)}.
            Posisi membantu menentukan prioritas, bukan diagnosis.
          </span>
        )
      }
      bodyClassName={compact ? 'flex flex-col' : 'grid gap-5 lg:grid-cols-[1fr_17rem]'}
    >
      {points.length ? (
        <>
          <div className="min-w-0">
            <LegendDots
              className="mb-1"
              items={quadrantCounts.map((entry) => ({
                label: `${entry.label} · ${entry.count}`,
                color: entry.color,
              }))}
            />
            <div
              ref={containerRef}
              role="img"
              aria-label={`Prioritas daerah berdasarkan angka dan jumlah kasus ${year}`}
              className={compact ? 'h-[220px] w-full min-w-0 2xl:h-[320px]' : 'h-[360px] w-full min-w-0 sm:h-[400px]'}
            />
          </div>
          {!compact ? (
          <aside className="flex flex-col rounded-xl border border-line-soft bg-white/35 p-3">
            <p className="eyebrow mb-1">Daerah paling perlu perhatian</p>
            <p className="text-[10px] leading-relaxed text-muted">Angka stunting × jumlah kasus. Klik untuk membuka profil.</p>
            <div className="mt-3 space-y-1.5">
              {priority.map((point, index) => (
                <button
                  key={point.record.code}
                  type="button"
                  onClick={() => onSelectRegion(point.record.code)}
                  className="flex w-full items-start gap-2 rounded-lg px-1.5 py-1.5 text-left transition-colors hover:bg-white/65"
                >
                  <span className="tnum mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-paper-deep text-[9px] font-bold text-muted">
                    {index + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[11px] font-semibold text-ink">{point.label}</span>
                    <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[9px] text-muted">
                      <span>{fmtPct(point.x)}</span>
                      <span>{fmtCompact(point.y)}</span>
                      <span className="inline-flex items-center gap-1" style={{ color: QUADRANTS[point.quadrant].color }}>
                        <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: QUADRANTS[point.quadrant].color }} />
                        {QUADRANTS[point.quadrant].short}
                      </span>
                    </span>
                  </span>
                </button>
              ))}
            </div>
            <p className="mt-auto border-t border-line-soft pt-2 text-[9px] leading-relaxed text-muted">
              Nilai prioritas tertinggi saat ini {fmtCompact(maxScore)}. Pencatatan kasus Jabar {fmtRatio(province.recordingRatio)}.
            </p>
          </aside>
          ) : null}
        </>
      ) : (
        <div className="lg:col-span-2">
          <EmptyState
            title="Data angka dan jumlah kasus belum tersedia"
            body="Salah satu data belum tersedia untuk filter ini. Coba ganti tahun, sumber data, atau jenis kasus."
          />
        </div>
      )}
    </ChartCard>
  )
}
