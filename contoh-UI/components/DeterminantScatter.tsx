import { useMemo, useState } from 'react'
import type { EChartsCoreOption } from 'echarts/core'
import type { Dashboard, DeterminantKey, Lens, Region, StuntingRecord } from '../lib/types'
import {
  DETERMINANT_GROUPS,
  METRICS,
  lensPrevalence,
  linearRegression,
  spearman,
  topResiduals,
} from '../lib/metrics'
import { fmtCompact, fmtPct, fmtPctPoint, fmtRate } from '../lib/format'
import { useECharts } from '../lib/useECharts'
import { ChartCard, EmptyState, LegendDots, SegmentedControl } from './ui'
import { FilterSelect } from './FilterSelect'

interface ScatterPoint {
  code: string
  outcomeYear: number
  x: number
  y: number
  burden: number | null
  record: StuntingRecord
  label: string
  active: boolean
}

function formatX(value: number, determinant: DeterminantKey): string {
  const definition = METRICS[determinant]
  if (definition.unit === '%') return fmtPct(value)
  if (definition.unit === 'pp') return fmtPctPoint(value)
  if (definition.unit === 'per 1.000') return `${fmtRate(value)} / 1.000`
  if (definition.unit === 'per 10.000') return `${fmtRate(value)} / 10.000`
  return fmtRate(value)
}

function formatY(value: number): string {
  return fmtPct(value)
}

function axisXName(determinant: DeterminantKey): string {
  const definition = METRICS[determinant]
  if (definition.unit === '%') return `${definition.shortLabel} (%)`
  if (definition.unit === 'pp') return `${definition.shortLabel} (pp)`
  if (definition.unit === 'per 1.000') return `${definition.shortLabel} (per 1.000)`
  if (definition.unit === 'per 10.000') return `${definition.shortLabel} (per 10.000)`
  return definition.shortLabel
}

export function DeterminantScatter({
  dashboard,
  year,
  lens,
  determinant,
  onDeterminantChange,
  regions,
  visibleCodes,
  onSelectRegion,
  activeCode,
  compact = false,
}: {
  dashboard: Dashboard
  year: number
  lens: Lens
  determinant: DeterminantKey
  onDeterminantChange: (key: DeterminantKey) => void
  regions: Region[]
  visibleCodes: Set<string>
  onSelectRegion: (code: string) => void
  activeCode: string | null
  compact?: boolean
}) {
  const [mode, setMode] = useState<'pooled' | 'year'>('pooled')
  const regionMap = useMemo(() => new Map(regions.map((region) => [region.code, region])), [regions])
  const recordMap = useMemo(
    () => new Map(dashboard.records.map((record) => [`${record.code}|${record.year}`, record])),
    [dashboard.records],
  )

  const outcomeYears = useMemo(() => {
    const base = lens === 'survey' ? [2019, 2021, 2022, 2023, 2024] : [2019, 2020, 2021, 2022, 2023, 2024]
    return base.filter((entry) => entry <= year && (mode === 'pooled' || entry === year))
  }, [lens, year, mode])

  const points = useMemo<ScatterPoint[]>(() => {
    const result: ScatterPoint[] = []
    for (const code of visibleCodes) {
      const region = regionMap.get(code)
      if (!region) continue
      for (const outcomeYear of outcomeYears) {
        const outcome = recordMap.get(`${code}|${outcomeYear}`)
        if (!outcome) continue
        const x = outcome[determinant]
        const y = lensPrevalence(outcome, lens)
        if (x === null || y === null) continue
        const burden = lens === 'survey' ? outcome.estimatedBurden : outcome.recordedCount
        result.push({
          code,
          outcomeYear,
          x,
          y,
          burden,
          record: outcome,
          label: region.shortName,
          active: activeCode === code,
        })
      }
    }
    return result
  }, [visibleCodes, outcomeYears, recordMap, determinant, lens, activeCode, regionMap])

  const stats = useMemo(() => {
    const correlation = spearman(
      points.map((point) => point.x),
      points.map((point) => point.y),
    )
    const regression = linearRegression(points.map((point) => ({ x: point.x, y: point.y })))
    const residuals = regression ? topResiduals(points, regression, 3) : []
    const perYear = outcomeYears.map((outcomeYear) => {
      const yearPoints = points.filter((point) => point.outcomeYear === outcomeYear)
      return {
        year: outcomeYear,
        ...spearman(
          yearPoints.map((point) => point.x),
          yearPoints.map((point) => point.y),
        ),
      }
    })
    return { correlation, regression, residuals, perYear }
  }, [points, outcomeYears])

  const highlighted = new Set(stats.residuals.map((point) => `${point.code}|${point.outcomeYear}`))
  if (activeCode) {
    for (const point of points) {
      if (point.code === activeCode && point.outcomeYear === year) highlighted.add(`${point.code}|${point.outcomeYear}`)
    }
  }

  const xValues = points.map((point) => point.x)
  const yValues = points.map((point) => point.y)
  const xDomain = METRICS[determinant].domain
  const yDefinition = lens === 'survey' ? METRICS.surveyPrevalence : METRICS.programPrevalence
  const xStep = METRICS[determinant].unit === '%' || METRICS[determinant].unit === 'pp' ? 5 : 10
  const xMax = Math.ceil((Math.max(xDomain[1], ...xValues, 1) * 1.04) / xStep) * xStep
  const yMax = Math.ceil((Math.max(yDefinition.domain[1], ...yValues, 1) * 1.04) / 5) * 5

  const option = useMemo<EChartsCoreOption>(() => {
    if (!points.length) return {}
    const regressionLine =
      stats.regression !== null
        ? [
            [0, stats.regression.intercept],
            [xMax, stats.regression.intercept + stats.regression.slope * xMax],
          ]
        : []
    return {
      animationDuration: 350,
      grid: compact
        ? { left: 38, right: 12, top: 16, bottom: 38 }
        : { left: 52, right: 22, top: 28, bottom: 48 },
      tooltip: {
        trigger: 'item',
        backgroundColor: '#fbf8f1',
        borderColor: '#ddd4c5',
        borderWidth: 1,
        padding: 0,
        textStyle: { color: '#182c2b', fontSize: 10.5, fontFamily: 'Inter Variable, Inter, sans-serif' },
        formatter: (params: unknown) => {
          const data = (params as { data?: { point?: ScatterPoint } }).data
          const point = data?.point
          if (!point) return ''
          return `<div style="min-width:230px;padding:9px 11px;font-family:Inter Variable,Inter,sans-serif">
            <div style="display:flex;justify-content:space-between;gap:12px"><div style="font-weight:700;font-size:12px">${point.label}</div><div style="font-size:9px;color:#6d7268">${point.outcomeYear}</div></div>
            <div style="margin-top:5px;font-size:11px;color:#40504d">${formatX(point.x, determinant)} <span style="font-size:9px;color:#6d7268">${METRICS[determinant].shortLabel.toLowerCase()}</span></div>
            <div style="font-size:17px;font-weight:700">${formatY(point.y)} <span style="font-size:9px;font-weight:400;color:#6d7268">angka stunting ${point.outcomeYear}</span></div>
            <div style="font-size:9.5px;color:#6d7268">Jumlah kasus ${fmtCompact(point.burden)} balita</div>
            <div style="margin-top:5px;font-size:9px;color:#6d7268">Klik untuk profil daerah</div>
          </div>`
        },
      },
      xAxis: {
        type: 'value',
        min: 0,
        max: xMax,
        name: axisXName(determinant),
        nameLocation: 'middle',
        nameGap: compact ? 22 : 28,
        nameTextStyle: { color: '#6d7268', fontSize: compact ? 8 : 9.5 },
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: { lineStyle: { color: 'rgba(24,44,43,0.08)', type: 'dashed' } },
        axisLabel: {
          color: '#6d7268',
          fontSize: compact ? 8 : 9,
          formatter: (value: number) =>
            METRICS[determinant].unit === '%' || METRICS[determinant].unit === 'pp'
              ? `${value}`
              : `${Math.round(value)}`,
        },
      },
      yAxis: {
        type: 'value',
        min: 0,
        max: yMax,
        name: compact ? 'Angka stunting' : lens === 'survey' ? 'Angka stunting survei (%)' : 'Angka stunting program (%)',
        nameLocation: 'middle',
        nameGap: compact ? 30 : 38,
        nameTextStyle: { color: '#6d7268', fontSize: compact ? 8 : 9.5 },
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: { lineStyle: { color: 'rgba(24,44,43,0.08)', type: 'dashed' } },
        axisLabel: { color: '#6d7268', fontSize: compact ? 8 : 9, formatter: (value: number) => `${value}%` },
      },
      series: [
        {
          type: 'scatter',
          data: points.map((point) => ({
            value: [point.x, point.y],
            point,
            symbolSize: 6 + Math.min(10, Math.sqrt(point.burden ?? 1000) / 38),
            itemStyle: {
              color: '#0f6b66',
              opacity: 0.62,
              borderColor: point.active ? '#182c2b' : '#0f6b66',
              borderWidth: point.active ? 2 : 0.5,
            },
            label: {
              show: highlighted.has(`${point.code}|${point.outcomeYear}`),
              formatter: point.label.replace('Kab. ', '').replace('Kota ', ''),
              position: 'top',
              color: '#40504d',
              fontSize: 8,
              fontWeight: 600,
            },
          })),
          labelLayout: { hideOverlap: true },
          emphasis: { scale: 1.3, itemStyle: { borderColor: '#182c2b', borderWidth: 2 } },
        },
        {
          type: 'line',
          data: regressionLine,
          showSymbol: false,
          silent: true,
          lineStyle: { color: '#182c2b', type: 'dashed', width: 1.4, opacity: 0.8 },
          tooltip: { show: false },
        },
      ],
    }
  }, [points, xMax, yMax, determinant, lens, highlighted, stats.regression, compact])

  const { containerRef } = useECharts(option, (event) => {
    const data = event.data as { point?: ScatterPoint } | undefined
    if (data?.point) onSelectRegion(data.point.code)
  })

  const expected = METRICS[determinant].higherIsBetter ? 'negatif' : 'positif'
  const directionMatches =
    stats.correlation.rho !== 0 &&
    (METRICS[determinant].higherIsBetter ? stats.correlation.rho < 0 : stats.correlation.rho > 0)
  const strength =
    Math.abs(stats.correlation.rho) < 0.15
      ? 'sangat lemah'
      : Math.abs(stats.correlation.rho) < 0.3
        ? 'lemah'
        : Math.abs(stats.correlation.rho) < 0.5
          ? 'sedang'
          : 'cukup kuat'
  const determinantLabel = METRICS[determinant].shortLabel.toLowerCase()
  const scatterInsight = compact
    ? Math.abs(stats.correlation.rho) < 0.15
      ? `Tidak ada pola jelas antara ${determinantLabel} dan angka stunting (${stats.correlation.n} data).`
      : `Hubungannya ${strength}: ${determinantLabel} lebih tinggi, angka stunting cenderung ${
          stats.correlation.rho >= 0 ? 'lebih tinggi' : 'lebih rendah'
        } (${stats.correlation.n} data).`
    : undefined

  return (
    <ChartCard
      compact={compact}
      insight={scatterInsight}
      title="Faktor yang terkait stunting"
      subtitle={compact ? undefined : `${METRICS[determinant].shortLabel} vs angka stunting ${lens === 'survey' ? 'survei' : 'program'} pada tahun yang sama`}
      actions={
        <div className="flex min-w-0 flex-wrap items-center gap-1">
          <FilterSelect
            label="Faktor risiko"
            value={determinant}
            display={METRICS[determinant].shortLabel}
            options={DETERMINANT_GROUPS.flatMap((group) =>
              group.keys.map((key) => ({
                value: key,
                label: METRICS[key].shortLabel,
                group: group.label,
              })),
            )}
            onChange={(value) => onDeterminantChange(value as DeterminantKey)}
            size="sm"
            align="right"
            className="w-[9.5rem]"
          />
          <SegmentedControl
            value={mode}
            label="Rentang data"
            options={[
              { value: 'pooled', label: 'Semua tahun' },
              { value: 'year', label: 'Tahun ini' },
            ]}
            onChange={(value) => setMode(value as 'pooled' | 'year')}
            size="sm"
          />
        </div>
      }
      caption={
        compact ? undefined : (
          <span>
            Angka korelasi (ρ) menunjukkan arah hubungan, bukan sebab-akibat. Titik = daerah-tahun; ukuran titik ={' '}
            {lens === 'survey' ? 'perkiraan jumlah kasus' : 'jumlah kasus tercatat'}. Faktor dan angka stunting diambil
            dari tahun yang sama.
          </span>
        )
      }
      bodyClassName={compact ? 'flex flex-col' : 'grid gap-5 lg:grid-cols-[1fr_16rem]'}
    >
      {points.length >= 5 ? (
        <>
          <div className="min-w-0">
            <div
              ref={containerRef}
              role="img"
              aria-label={`Hubungan ${METRICS[determinant].shortLabel} dengan angka stunting ${year}`}
              className={compact ? 'h-[210px] w-full min-w-0 2xl:h-[300px]' : 'h-[380px] w-full min-w-0'}
            />
            {compact ? null : (
              <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
                <LegendDots
                  items={[
                    { label: 'daerah-tahun', color: '#0f6b66' },
                    { label: 'arah umum', color: '#182c2b' },
                  ]}
                />
                <span className="text-[9px] text-muted">
                  n={stats.correlation.n} · {outcomeYears.length} tahun hasil
                </span>
              </div>
            )}
          </div>

          {!compact ? (
          <aside className="flex flex-col rounded-xl border border-line-soft bg-white/35 p-3">
            <p className="eyebrow mb-1">Bacaan cepat</p>
            <div className="flex items-baseline gap-1.5">
              <span className="tnum font-display text-3xl font-bold leading-none text-ink">
                {stats.correlation.rho.toFixed(2).replace('.', ',')}
              </span>
              <span className="text-[10px] text-muted">angka korelasi</span>
            </div>
            <p className="mt-2 text-[10.5px] leading-relaxed text-ink-soft">
              Hubungan <span className="font-semibold">{strength}</span>, arah{' '}
              <span className="font-semibold">{stats.correlation.rho >= 0 ? 'positif' : 'negatif'}</span>. Arah yang
              diharapkan untuk determinan ini: <span className="font-semibold">{expected}</span>
              {directionMatches ? ' — sesuai.' : ' — tidak sesuai/tidak stabil.'}
            </p>
            <p className="mt-1 text-[9.5px] leading-relaxed text-muted">
              Semakin tinggi cakupan bukan otomatis menurunkan stunting pada data tingkat wilayah. Gunakan sebagai
              petunjuk untuk audit dan desain intervensi.
            </p>

            <div className="mt-3 border-t border-line-soft pt-2">
              <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-muted">Korelasi per tahun</p>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {stats.perYear.map((entry) => (
                  <span
                    key={entry.year}
                    className="tnum rounded-md border border-line bg-white/60 px-1.5 py-0.5 text-[9px] text-ink-soft"
                    title={`n=${entry.n}`}
                  >
                    {entry.year}: {entry.n ? entry.rho.toFixed(2).replace('.', ',') : '—'}
                  </span>
                ))}
              </div>
            </div>

            {stats.residuals.length ? (
              <div className="mt-3 border-t border-line-soft pt-2">
                <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-muted">Di atas garis tren</p>
                <ul className="mt-1 space-y-1">
                  {stats.residuals.map((point) => (
                    <li key={`${point.code}|${point.outcomeYear}`}>
                      <button
                        type="button"
                        onClick={() => onSelectRegion(point.code)}
                        className="text-left text-[10px] font-semibold text-ink hover:text-teal hover:underline"
                      >
                        {point.label}
                        <span className="ml-1 font-normal text-muted">{point.outcomeYear}</span>
                      </button>
                    </li>
                  ))}
                </ul>
                <p className="mt-1 text-[9px] leading-relaxed text-muted">
                  Angka stunting lebih tinggi dari yang diprediksi garis. Periksa faktor lain dan kualitas data.
                </p>
              </div>
            ) : null}
          </aside>
          ) : null}
        </>
      ) : (
        <div className="lg:col-span-2">
          <EmptyState
            title="Data belum cukup untuk dibandingkan"
            body={`Hanya ada ${points.length} pasangan data ${METRICS[determinant].shortLabel.toLowerCase()} dan angka stunting. Coba tahun lain atau faktor lain yang datanya lebih lengkap.`}
          />
        </div>
      )}
    </ChartCard>
  )
}
