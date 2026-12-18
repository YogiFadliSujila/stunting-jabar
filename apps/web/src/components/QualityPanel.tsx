import { useMemo } from 'react'
import type { EChartsCoreOption } from 'echarts/core'
import type { Dashboard, Year2025Row } from '../lib/types'
import { interpolateRamp } from '../lib/colors'
import { fmtNumber, fmtPct } from '../lib/format'
import { insight2025, insightQuality } from '../lib/storytelling'
import { useECharts } from '../lib/useECharts'
import { Badge, ChartCard, InsightContent } from './ui'

function isPercentRow(id: string): boolean {
  return ['stunting_persen', 'bblr_persen', 'asi_eksklusif_persen', 'imd_persen', 'sanitasi_layak_persen'].includes(id)
}

function formatRowValue(row: Year2025Row, value: number | null, raw = false): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  if (isPercentRow(row.id)) return fmtPct(value, 2)
  if (row.id === 'posyandu_aktif_rasio') return fmtPct(value * 100, 1)
  return fmtNumber(value, 0)
}

function statusTone(status: string): 'teal' | 'amber' | 'coral' | 'neutral' {
  if (status.startsWith('tersedia')) return 'teal'
  if (status.startsWith('sebagian')) return 'amber'
  if (status.startsWith('di-flag')) return 'coral'
  return 'neutral'
}

function CoverageHeatmap({ dashboard, year }: { dashboard: Dashboard; year: number }) {
  const insight = useMemo(() => insightQuality(dashboard, year), [dashboard, year])
  const years = [2019, 2020, 2021, 2022, 2023, 2024, 2025]
  const coverage = dashboard.quality.yearCoverage

  const option = useMemo<EChartsCoreOption>(() => {
    const data: any[] = []
    coverage.forEach((indicator, yi) => {
      years.forEach((yr, xi) => {
        const n = indicator.regionCoverage[String(yr)] ?? 0
        const t = Math.min(1, Math.max(0, n / 27))
        data.push({
          value: [xi, yi, n],
          itemStyle: {
            color: n === 0 ? '#f1ece2' : interpolateRamp(['#f3efe6', '#d8e8e4', '#8fc0b8', '#0f6b66'], t),
            borderColor: xi === 6 ? '#f7f3ea' : '#ffffff',
            borderWidth: xi === 6 ? 2 : 1,
          },
          label: { color: n >= 18 ? '#ffffff' : n === 0 ? '#9ca3af' : '#182c2b' },
        })
      })
    })
    return {
      animationDuration: 280,
      grid: { left: 154, right: 8, top: 6, bottom: 6, containLabel: false },
      tooltip: {
        trigger: 'item',
        backgroundColor: '#fbf8f1',
        borderColor: '#ddd4c5',
        borderWidth: 1,
        padding: [8, 10],
        textStyle: { color: '#182c2b', fontSize: 11, fontFamily: 'Inter Variable, Inter, sans-serif' },
        formatter: (params: any) => {
          const [xi, yi, n] = params.value
          const indicator = coverage[yi]
          return `<div style="font-weight:700;margin-bottom:2px">${indicator.label}</div><div style="font-size:11px;color:#40504d">${years[xi]}${xi === 6 ? ' (terpisah)' : ''}: <b>${n} dari 27</b> daerah memiliki nilai valid</div><div style="margin-top:4px;font-size:9px;color:#6d7268">0 berarti indikator tidak tersedia, di luar cakupan tahun, atau seluruhnya di-flag.</div>`
        },
      },
      xAxis: {
        type: 'category',
        data: years.map((yr) => (yr === 2025 ? '2025*' : String(yr))),
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { color: '#40504d', fontSize: 9.5, fontWeight: 600 },
        splitArea: { show: false },
      },
      yAxis: {
        type: 'category',
        data: coverage.map((indicator) => indicator.label),
        inverse: true,
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { color: '#40504d', fontSize: 9.5, width: 144, overflow: 'truncate' },
      },
      visualMap: {
        show: false,
        type: 'continuous',
        min: 0,
        max: 27,
        seriesIndex: 0,
        inRange: { color: ['#f3efe6', '#d8e8e4', '#8fc0b8', '#0f6b66'] },
      },
      series: [
        {
          type: 'heatmap',
          data,
          label: { show: true, formatter: (params: any) => `${params.value[2]}`, fontSize: 9, fontWeight: 600 },
          emphasis: { itemStyle: { borderColor: '#182c2b', borderWidth: 1.2 } },
          itemStyle: { borderRadius: 4 },
        },
      ],
    }
  }, [coverage, years])

  const { containerRef } = useECharts(option)
  return (
    <ChartCard
      insight={insight}
      title="Cakupan nilai valid per indikator"
      subtitle={`Jumlah kab/kota dengan nilai analisis valid (maksimal 27) menurut indikator dan tahun. Tahun 2025* ditampilkan terpisah dari panel utama 2019–2024.`}
      caption="Nilai yang di-flag dikosongkan dari nilai analisis sehingga tidak dihitung sebagai cakupan valid; lihat daftar flag di bagian Metodologi."
    >
      <div ref={containerRef} className="h-[360px] w-full" role="img" aria-label="Heatmap cakupan data per indikator dan tahun" />
    </ChartCard>
  )
}

function Year2025Card({ dashboard }: { dashboard: Dashboard }) {
  const insight = useMemo(() => insight2025(dashboard), [dashboard])
  const rows = dashboard.quality.year2025
  return (
    <div className="card flex flex-col p-4 sm:p-5">
      <h3 className="text-base font-semibold tracking-[-0.01em] text-ink">Tahun 2025: belum dapat dibandingkan</h3>
      <p className="mt-0.5 text-xs leading-relaxed text-muted">
        Ringkasan indikator 2025 dibandingkan 2024. Nilai yang di-flag ditampilkan sebagai angka mentah dan tidak dipakai untuk tren utama.
      </p>
      <div className="mt-4">
        <InsightContent insight={insight} />
      </div>
      <div className="mt-4 overflow-x-auto rounded-xl border border-line-soft">
        <table className="w-full min-w-[680px] text-left text-[11px]">
          <thead className="bg-paper-deep/50 text-[9px] uppercase tracking-[0.1em] text-muted">
            <tr>
              <th className="px-3 py-2 font-semibold">Indikator</th>
              <th className="px-3 py-2 text-right font-semibold">2024</th>
              <th className="px-3 py-2 text-right font-semibold">2025</th>
              <th className="px-3 py-2 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line-soft">
            {rows.map((row) => {
              const flagged = row.status.startsWith('di-flag')
              const partial = row.status.startsWith('sebagian')
              const unavailable = row.status === 'tidak tersedia'
              const main2025 = flagged ? row.value2025Raw : row.value2025Analysis
              return (
                <tr key={row.id} className="align-top">
                  <td className="px-3 py-2">
                    <p className="font-semibold text-ink">{row.label}</p>
                    {row.note ? <p className="mt-0.5 text-[9.5px] leading-relaxed text-muted">{row.note}</p> : null}
                  </td>
                  <td className="tnum px-3 py-2 text-right font-medium text-ink-soft">{formatRowValue(row, row.value2024)}</td>
                  <td className={`tnum px-3 py-2 text-right font-semibold ${flagged ? 'text-amber' : 'text-ink'}`}>
                    {unavailable ? '—' : formatRowValue(row, main2025, flagged)}
                    {flagged && main2025 !== null ? <span className="block text-[8.5px] font-medium text-amber">nilai mentah · di-flag</span> : null}
                    {partial && row.value2025Analysis !== null ? (
                      <span className="block text-[8.5px] font-medium text-amber">24 daerah valid · 3 di-flag</span>
                    ) : null}
                  </td>
                  <td className="px-3 py-2">
                    <Badge tone={statusTone(row.status)} className="whitespace-nowrap normal-case tracking-normal">
                      {row.status}
                    </Badge>
                    {!unavailable && !flagged && !partial && row.changePct !== null ? (
                      <p className="mt-1 text-[9px] text-muted">
                        {row.changePct > 0 ? '+' : '−'}
                        {fmtNumber(Math.abs(row.changePct), 1)}% vs 2024
                      </p>
                    ) : null}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export function QualityPanel({ dashboard, year }: { dashboard: Dashboard; year: number }) {
  return (
    <div className="grid gap-4 xl:grid-cols-[1.05fr_0.95fr]">
      <CoverageHeatmap dashboard={dashboard} year={year} />
      <Year2025Card dashboard={dashboard} />
    </div>
  )
}
