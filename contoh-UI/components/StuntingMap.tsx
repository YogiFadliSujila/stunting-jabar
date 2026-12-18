import { useEffect, useMemo, useState } from 'react'
import type { EChartsCoreOption } from 'echarts/core'
import type { GeoCollection, Lens, MapMode, Region, StuntingRecord } from '../lib/types'
import { lensLabel, lensPrevalence, median, quantile } from '../lib/metrics'
import { fmtCompact, fmtNumber, fmtPct, fmtRatio } from '../lib/format'
import {
  clamp,
  GAP_RAMP,
  interpolateRamp,
  RATIO_RAMP,
  RISK_RAMP,
  WHO_BANDS,
  whoColor,
} from '../lib/colors'
import { echarts } from '../lib/echarts'
import { useECharts } from '../lib/useECharts'
import { flagShortLabel } from '../lib/flags'
import { ChartCard, SegmentedControl } from './ui'
import { FilterSelect } from './FilterSelect'

const MAP_NAME = 'jabar-kabkota'

const MODE_META: Record<MapMode, { label: string; title: string; subtitle: string }> = {
  prevalence: {
    label: 'Angka stunting',
    title: 'Angka stunting',
    subtitle: 'Persentase balita stunting pada data yang dipilih. Warna mengikuti kategori WHO.',
  },
  recorded: {
    label: 'Kasus tercatat',
    title: 'Kasus stunting tercatat',
    subtitle: 'Jumlah balita stunting yang dilaporkan program e-PPGBM, bukan perkiraan total kasus.',
  },
  estimated: {
    label: 'Perkiraan kasus',
    title: 'Perkiraan jumlah kasus',
    subtitle: 'Angka survei dikalikan jumlah balita ditimbang. Perkiraan indikatif, bukan angka resmi.',
  },
  ratio: {
    label: 'Cakupan data',
    title: 'Cakupan pencatatan kasus',
    subtitle: 'Kasus tercatat dibanding perkiraan kasus. Warna merah berarti pencatatan masih rendah.',
  },
  gap: {
    label: 'Selisih sumber',
    title: 'Selisih angka survei dan program',
    subtitle: 'Angka survei dikurangi angka program pada tahun yang sama.',
  },
}

function mapValue(record: StuntingRecord, mode: MapMode, lens: Lens): number | null {
  switch (mode) {
    case 'prevalence':
      return lensPrevalence(record, lens)
    case 'recorded':
      return record.recordedCount
    case 'estimated':
      return record.estimatedBurden
    case 'ratio':
      return record.recordingRatio
    case 'gap':
      return record.surveyProgramGap
  }
}

function formatMapValue(value: number | null, mode: MapMode): string {
  if (value === null) return '—'
  if (mode === 'prevalence') return fmtPct(value)
  if (mode === 'recorded' || mode === 'estimated') return `${fmtCompact(value)} balita`
  if (mode === 'ratio') return fmtRatio(value)
  return `${fmtNumber(value, 1)} poin`
}

interface Scale {
  min: number
  max: number
  colors: string[]
  kind: 'who' | 'continuous'
  labels: { left: string; middle: string; right: string }
}

function buildScale(records: StuntingRecord[], mode: MapMode, lens: Lens): Scale {
  if (mode === 'prevalence') {
    return {
      min: 0,
      max: 35,
      colors: WHO_BANDS.map((band) => band.color),
      kind: 'who',
      labels: { left: '<10%', middle: '20%', right: '≥30%' },
    }
  }
  if (mode === 'ratio') {
    return {
      min: 0,
      max: 1,
      colors: RATIO_RAMP,
      kind: 'continuous',
      labels: { left: '0%', middle: '50%', right: '100%' },
    }
  }
  if (mode === 'gap') {
    return {
      min: 0,
      max: 35,
      colors: GAP_RAMP,
      kind: 'continuous',
      labels: { left: '0 poin', middle: '17,5 poin', right: '35 poin' },
    }
  }
  const values = records
    .map((record) => mapValue(record, mode, lens))
    .filter((value): value is number => value !== null && Number.isFinite(value))
  const max = quantile(values, 0.95) ?? Math.max(...values, 1)
  return {
    min: 0,
    max: Math.max(max, 1),
    colors: RISK_RAMP,
    kind: 'continuous',
    labels: { left: '0', middle: fmtCompact(max / 2), right: fmtCompact(max) },
  }
}

function fillForValue(value: number | null, scale: Scale, mode: MapMode): string {
  if (value === null) return '#e8e0d3'
  if (mode === 'prevalence') return whoColor(value)
  return interpolateRamp(scale.colors, clamp((value - scale.min) / (scale.max - scale.min || 1), 0, 1))
}

function MapLegend({ mode, scale }: { mode: MapMode; scale: Scale }) {
  if (mode === 'prevalence') {
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[10px] text-muted 2xl:text-xs">
        {WHO_BANDS.map((band) => (
          <span key={band.label} className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[3px]" style={{ backgroundColor: band.color }} />
            {band.label}
          </span>
        ))}
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-[3px] border border-line bg-paper-deep" />
          tidak ada data
        </span>
      </div>
    )
  }
  return (
    <div className="flex flex-wrap items-center gap-3 text-[10px] text-muted">
      <div className="w-40">
        <div
          className="h-2 rounded-full"
          style={{ background: `linear-gradient(90deg, ${scale.colors.join(', ')})` }}
        />
        <div className="mt-1 flex justify-between text-[9px]">
          <span>{scale.labels.left}</span>
          <span>{scale.labels.middle}</span>
          <span>{scale.labels.right}</span>
        </div>
      </div>
      <span className="inline-flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-[3px] border border-line bg-paper-deep" />
        tidak ada data
      </span>
    </div>
  )
}

export function StuntingMap({
  geo,
  year,
  lens,
  regions,
  records,
  visibleCodes,
  mode,
  onModeChange,
  onSelectRegion,
  activeCode,
  showFlags,
  compact = false,
}: {
  geo: GeoCollection | null
  year: number
  lens: Lens
  regions: Region[]
  records: StuntingRecord[]
  visibleCodes: Set<string>
  mode: MapMode
  onModeChange: (mode: MapMode) => void
  onSelectRegion: (code: string) => void
  activeCode: string | null
  showFlags: boolean
  compact?: boolean
}) {
  const [ready, setReady] = useState(false)
  const regionMap = useMemo(() => new Map(regions.map((region) => [region.code, region])), [regions])
  const scale = useMemo(() => buildScale(records, mode, lens), [records, mode, lens])

  useEffect(() => {
    if (!geo) return
    echarts.registerMap(MAP_NAME, geo as unknown as Parameters<typeof echarts.registerMap>[1])
    setReady(true)
  }, [geo])

  const option = useMemo<EChartsCoreOption>(() => {
    if (!ready) return {}
    const items = records.map((record) => {
      const region = regionMap.get(record.code)
      const value = mapValue(record, mode, lens)
      const isVisible = visibleCodes.has(record.code)
      return {
        name: region?.name ?? record.code,
        code: record.code,
        value: value ?? undefined,
        record,
        isVisible,
        itemStyle: {
          areaColor: isVisible ? fillForValue(value, scale, mode) : '#ece5d8',
          opacity: isVisible ? 1 : 0.45,
          borderColor: activeCode === record.code ? '#182c2b' : 'rgba(24, 44, 43, 0.32)',
          borderWidth: activeCode === record.code ? 2 : 0.8,
        },
      }
    })

    return {
      animationDuration: 350,
      tooltip: {
        trigger: 'item',
        backgroundColor: '#fbf8f1',
        borderColor: '#ddd4c5',
        borderWidth: 1,
        padding: 0,
        textStyle: { color: '#182c2b', fontSize: 11, fontFamily: 'Inter Variable, Inter, sans-serif' },
        formatter: (params: unknown) => {
          const entry = Array.isArray(params) ? params[0] : params
          const data = (entry as { data?: { record?: StuntingRecord; isVisible?: boolean } }).data
          if (!data?.record) return ''
          const record = data.record
          const region = regionMap.get(record.code)
          const value = mapValue(record, mode, lens)
          const flags = showFlags ? record.flags.slice(0, 3) : []
          const band =
            mode === 'prevalence' && value !== null
              ? WHO_BANDS.find((item) => value >= item.min && value < item.max)?.label
              : null
          return `<div style="min-width:210px;padding:10px 12px 9px;font-family:Inter Variable,Inter,sans-serif">
            <div style="display:flex;justify-content:space-between;gap:12px;align-items:baseline">
              <div style="font-weight:700;font-size:12px;line-height:1.3">${region?.shortName ?? record.code}</div>
              <div style="font-size:9px;color:#6d7268">${record.code}</div>
            </div>
            <div style="margin-top:6px;font-size:19px;font-weight:700;letter-spacing:-0.02em">${formatMapValue(value, mode)}</div>
            ${band ? `<div style="margin-top:1px;font-size:10px;color:#6d7268">Kategori WHO ${band}</div>` : ''}
            ${data.isVisible === false ? '<div style="margin-top:4px;font-size:9.5px;color:#6d7268">Di luar filter wilayah</div>' : ''}
            ${
              flags.length
                ? `<div style="margin-top:6px;font-size:9.5px;color:#b4731f;line-height:1.45">⚠ ${flags
                    .map((flag) => flagShortLabel(flag))
                    .join(' · ')}</div>`
                : ''
            }
            <div style="margin-top:7px;padding-top:6px;border-top:1px solid #e9e2d6;font-size:9px;color:#6d7268">Klik untuk profil wilayah</div>
          </div>`
        },
      },
      series: [
        {
          type: 'map',
          map: MAP_NAME,
          roam: false,
          selectedMode: false,
          layoutCenter: ['50%', '51%'],
          layoutSize: '96%',
          aspectScale: 0.86,
          label: { show: false },
          itemStyle: {
            areaColor: '#e8e0d3',
            borderColor: 'rgba(24, 44, 43, 0.32)',
            borderWidth: 0.8,
          },
          emphasis: {
            label: {
              show: true,
              color: '#182c2b',
              fontSize: 10,
              fontWeight: 600,
              fontFamily: 'Inter Variable, Inter, sans-serif',
            },
            itemStyle: { areaColor: '#f3e1c3', borderColor: '#182c2b', borderWidth: 1.4 },
          },
          data: items,
        },
      ],
    }
  }, [ready, records, mode, lens, scale, activeCode, showFlags, regionMap, visibleCodes])

  const { containerRef } = useECharts(option, (event) => {
    const code = event.data?.code
    if (typeof code === 'string') onSelectRegion(code)
  })

  const meta = MODE_META[mode]
  const mapInsight = useMemo(() => {
    if (!compact) return undefined
    const rows = records
      .filter((record) => visibleCodes.has(record.code))
      .map((record) => ({ record, value: mapValue(record, mode, lens) }))
      .filter((entry): entry is { record: StuntingRecord; value: number } => entry.value !== null)
    if (!rows.length) return undefined
    if (mode === 'prevalence') {
      if (lens === 'program') {
        const top = [...rows].sort((a, b) => b.value - a.value)[0]
        const name = regionMap.get(top.record.code)?.shortName ?? top.record.code
        return `Tertinggi: ${name}, ${fmtPct(top.value)}. Data program, bukan survei.`
      }
      const above = rows.filter((entry) => entry.value >= 20).length
      return `${above} dari ${rows.length} daerah punya angka di atas 20%.`
    }
    if (mode === 'recorded' || mode === 'estimated') {
      const top = [...rows].sort((a, b) => b.value - a.value)[0]
      const name = regionMap.get(top.record.code)?.shortName ?? top.record.code
      return mode === 'recorded'
        ? `Terbanyak: ${name}, ${fmtCompact(top.value)} balita tercatat.`
        : `Perkiraan terbesar: ${name}, ${fmtCompact(top.value)} balita.`
    }
    if (mode === 'ratio') {
      const center = median(rows.map((entry) => entry.value))
      return center !== null ? `Daerah biasanya mencatat ${fmtRatio(center)} dari perkiraan.` : undefined
    }
    const top = [...rows].sort((a, b) => b.value - a.value)[0]
    return top
      ? `Selisih terbesar: ${regionMap.get(top.record.code)?.shortName ?? top.record.code}, ${fmtNumber(top.value, 1)} poin.`
      : undefined
  }, [compact, records, visibleCodes, mode, lens, regionMap])

  return (
    <ChartCard
      compact={compact}
      insight={mapInsight}
      title={compact ? 'Peta sebaran stunting' : meta.title}
      subtitle={compact ? undefined : meta.subtitle}
      actions={
        compact ? (
          <FilterSelect
            label="Jenis data pada peta"
            value={mode}
            display={MODE_META[mode].label}
            options={(Object.keys(MODE_META) as MapMode[]).map((key) => ({
              value: key,
              label: MODE_META[key].label,
            }))}
            onChange={(value) => onModeChange(value as MapMode)}
            size="sm"
            align="right"
            className="w-[9.25rem]"
          />
        ) : (
          <SegmentedControl
            value={mode}
            label="Metrik peta"
            options={(Object.keys(MODE_META) as MapMode[]).map((key) => ({
              value: key,
              label: MODE_META[key].label,
            }))}
            onChange={(value) => onModeChange(value as MapMode)}
            size="sm"
          />
        )
      }
      caption={
        compact ? undefined : (
          <span>
            Sumber:{' '}
            {mode === 'prevalence'
              ? lensLabel(lens)
              : mode === 'recorded'
                ? 'e-PPGBM Dinkes'
                : mode === 'estimated'
                  ? 'SSGI/SKI × balita ditimbang'
                  : 'SSGI/SKI + e-PPGBM'}
            . {mode === 'prevalence' ? 'Kategori WHO: <10% rendah, 10–<20% sedang, 20–<30% tinggi, ≥30% sangat tinggi. ' : ''}
            Klik wilayah untuk detail; tabel lengkap ada di Metodologi.
          </span>
        )
      }
      bodyClassName="flex flex-col"
    >
      <div className="mb-2 flex min-w-0 flex-wrap items-center justify-between gap-1.5">
        <MapLegend mode={mode} scale={scale} />
        {!compact ? (
          <p className="text-[9.5px] text-muted">
            {visibleCodes.size} wilayah pada filter · skala{' '}
            {mode === 'prevalence' ? 'WHO' : mode === 'ratio' ? '0–100%' : mode === 'gap' ? '0–35 poin' : 'hingga P95'}
          </p>
        ) : null}
      </div>
      {!ready ? (
        <div className={compact ? 'map-shell flex h-[230px] items-center justify-center 2xl:h-[330px]' : 'map-shell flex h-[360px] items-center justify-center sm:h-[440px] lg:h-[500px]'}>
          <p className="text-xs text-muted">Memuat batas wilayah…</p>
        </div>
      ) : (
        <div className="map-shell relative min-w-0">
          <div
            ref={containerRef}
            role="img"
            aria-label={`Peta koroplet ${meta.label} ${year}`}
            className={compact ? 'h-[230px] w-full min-w-0 2xl:h-[330px]' : 'h-[360px] w-full min-w-0 sm:h-[440px] lg:h-[500px]'}
          />
          {!compact ? (
            <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
              <span className="rounded-full border border-line bg-paper/80 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.12em] text-muted backdrop-blur">
                {lensLabel(lens)}
              </span>
              <span className="tnum rounded-full border border-line bg-paper/80 px-2 py-0.5 text-[9px] font-semibold text-muted backdrop-blur">
                {year}
              </span>
            </div>
          ) : null}
        </div>
      )}
    </ChartCard>
  )
}
