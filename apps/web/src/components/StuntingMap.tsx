import { useEffect, useMemo, useState } from 'react'
import type { EChartsCoreOption } from 'echarts/core'
import type { GeoCollection, Insight, MapMode, Region, StuntingRecord } from '../lib/types'
import { changeColor, colorForValue, PREVALENCE_BANDS, prevalenceColor, RISK_RAMP, TONE_HEX } from '../lib/colors'
import { quadrantForRecord, thresholdsFor } from '../lib/metrics'
import { quantile } from '../lib/stats'
import { fmtCompact, fmtNumber, fmtPct } from '../lib/format'
import { echarts } from '../lib/echarts'
import { useECharts } from '../lib/useECharts'
import { ChartCard, SegmentedControl } from './ui'
import { FilterSelect } from './FilterSelect'

const MAP_NAME = 'jabar-kabkota'

const MODE_META: Record<MapMode, { label: string; title: string; subtitle: string }> = {
  prevalence: {
    label: 'Prevalensi',
    title: 'Peta sebaran stunting',
    subtitle: 'Persentase balita stunting pada tahun terpilih; kelas warna tetap 0–22% agar perbandingan antar tahun konsisten.',
  },
  count: {
    label: 'Jumlah balita',
    title: 'Peta beban balita stunting',
    subtitle: 'Jumlah absolut balita stunting; dipengaruhi ukuran wilayah, sehingga dibaca bersama prevalensi.',
  },
  priority: {
    label: 'Prioritas',
    title: 'Peta prioritas wilayah',
    subtitle: 'Warna = prevalensi; ukuran gelembung = jumlah balita stunting. Gelembung merah menandai daerah dengan prevalensi dan beban di atas median provinsi.',
  },
  change: {
    label: 'Perubahan',
    title: 'Peta perubahan prevalensi',
    subtitle: 'Perubahan poin prevalensi terhadap tahun sebelumnya (biru = turun/membaik, merah = naik/memburuk).',
  },
}

function legendFor(mode: MapMode, maxCount: number) {
  if (mode === 'prevalence' || mode === 'priority') {
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[10px] text-muted 2xl:text-xs">
        {PREVALENCE_BANDS.map((band) => (
          <span key={band.label} className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[3px]" style={{ backgroundColor: band.color }} />
            {band.label}
          </span>
        ))}
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-[3px] border border-line bg-paper-deep" />
          tidak ada data
        </span>
        {mode === 'priority' ? (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-crimson" />
            prioritas (di atas median)
          </span>
        ) : null}
      </div>
    )
  }
  if (mode === 'count') {
    return (
      <div className="flex flex-wrap items-center gap-3 text-[10px] text-muted">
        <div className="w-44">
          <div className="h-2 rounded-full" style={{ background: `linear-gradient(90deg, ${RISK_RAMP.join(', ')})` }} />
          <div className="mt-1 flex justify-between text-[9px]">
            <span>0</span>
            <span>{fmtCompact(maxCount / 2)}</span>
            <span>≥{fmtCompact(maxCount)}</span>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-[3px] border border-line bg-paper-deep" />
          tidak ada data
        </span>
      </div>
    )
  }
  return (
    <div className="flex flex-wrap items-center gap-3 text-[10px] text-muted">
      <div className="w-48">
        <div className="h-2 rounded-full bg-gradient-to-r from-[#0f6b66] via-[#f4efe2] to-[#8f2430]" />
        <div className="mt-1 flex justify-between text-[9px]">
          <span>turun ≥10 poin</span>
          <span>0</span>
          <span>naik ≥10 poin</span>
        </div>
      </div>
      <span className="inline-flex items-center gap-1.5">
        <span className="h-2 w-2 rounded-full bg-teal" />
        membaik
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="h-2 w-2 rounded-full bg-coral" />
        memburuk
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-[3px] border border-line bg-paper-deep" />
        tidak ada pembanding/data
      </span>
    </div>
  )
}

export function StuntingMap({
  geo,
  year,
  previousYear,
  previousRecords,
  regions,
  records,
  visibleCodes,
  mode,
  onModeChange,
  onSelectRegion,
  activeCode,
  flagLabels,
  insight,
  compact = false,
  onExpand,
  fullscreen = false,
}: {
  geo: GeoCollection | null
  year: number
  previousYear: number | null
  previousRecords: StuntingRecord[]
  regions: Region[]
  records: StuntingRecord[]
  visibleCodes: Set<string>
  mode: MapMode
  onModeChange: (mode: MapMode) => void
  onSelectRegion: (code: string) => void
  activeCode: string | null
  flagLabels: Record<string, string>
  insight: Insight
  compact?: boolean
  onExpand?: () => void
  fullscreen?: boolean
}) {
  const [ready, setReady] = useState(false)
  const regionByCode = useMemo(() => new Map(regions.map((region) => [region.code, region])), [regions])
  const thresholds = useMemo(() => thresholdsFor(records), [records])
  const prevByCode = useMemo(() => new Map(previousRecords.map((record) => [record.code, record])), [previousRecords])

  const valueFor = (record: StuntingRecord): number | null => {
    if (mode === 'prevalence' || mode === 'priority') return record.stuntingPrevalence
    if (mode === 'count') return record.stuntingCount
    const prev = prevByCode.get(record.code)
    return prev && record.stuntingPrevalence !== null && prev.stuntingPrevalence !== null
      ? record.stuntingPrevalence - prev.stuntingPrevalence
      : null
  }

  const countMax = useMemo(() => {
    const values = records.map((record) => record.stuntingCount).filter((value): value is number => value !== null)
    const p95 = quantile(values, 0.95) ?? 1
    return Math.max(p95, 1)
  }, [records])

  useEffect(() => {
    if (!geo) return
    echarts.registerMap(MAP_NAME, geo as unknown as Parameters<typeof echarts.registerMap>[1])
    setReady(true)
  }, [geo])

  const option = useMemo<EChartsCoreOption>(() => {
    if (!ready) return {}
    const items = records.map((record) => {
      const region = regionByCode.get(record.code)
      const raw = valueFor(record)
      const isVisible = visibleCodes.has(record.code)
      const isPriority = quadrantForRecord(record, thresholds) === 'priority'
      let areaColor: string = TONE_HEX.grey
      if (isVisible && raw !== null) {
        if (mode === 'prevalence' || mode === 'priority') areaColor = prevalenceColor(raw)
        else if (mode === 'count') areaColor = colorForValue(raw, 0, countMax, RISK_RAMP)
        else areaColor = changeColor(raw, 10)
      }
      return {
        name: region?.name ?? record.code,
        code: record.code,
        value: isVisible && raw !== null ? raw : undefined,
        record,
        isVisible,
        isPriority,
        itemStyle: {
          areaColor: isVisible ? areaColor : '#ece5d8',
          opacity: isVisible ? 1 : 0.42,
          borderColor: activeCode === record.code ? '#182c2b' : isPriority && mode === 'priority' ? '#8f2430' : 'rgba(24, 44, 43, 0.32)',
          borderWidth: activeCode === record.code ? 2 : isPriority && mode === 'priority' ? 1.5 : 0.8,
        },
      }
    })

    const bubbleData =
      mode === 'priority'
        ? records
            .filter((record) => visibleCodes.has(record.code) && record.stuntingCount !== null)
            .map((record) => {
              const region = regionByCode.get(record.code)
              const centroid = region?.centroid
              if (!centroid) return null
              const isPriority = quadrantForRecord(record, thresholds) === 'priority'
              return {
                name: region?.name ?? record.code,
                code: record.code,
                record,
                isPriority,
                value: [centroid[0], centroid[1], record.stuntingCount ?? 0],
                itemStyle: {
                  color: isPriority ? '#8f2430' : '#0f6b66',
                  opacity: isPriority ? 0.86 : 0.45,
                  borderColor: '#ffffff',
                  borderWidth: 0.8,
                },
              }
            })
            .filter(Boolean)
        : []

    const maxBubble = Math.max(1, ...records.map((record) => record.stuntingCount ?? 0))

    return {
      animationDuration: 350,
      tooltip: {
        trigger: 'item',
        backgroundColor: '#fbf8f1',
        borderColor: '#ddd4c5',
        borderWidth: 1,
        padding: 0,
        textStyle: { color: '#182c2b', fontSize: 11, fontFamily: 'Inter Variable, Inter, sans-serif' },
        formatter: (params: any) => {
          const entry = Array.isArray(params) ? params[0] : params
          const data = entry?.data as { record?: StuntingRecord; isVisible?: boolean; isPriority?: boolean } | undefined
          if (!data?.record) return ''
          const record = data.record
          const region = regionByCode.get(record.code)
          const flags = record.flags.slice(0, 3).map((flag) => flagLabels[flag] ?? flag)
          const prev = prevByCode.get(record.code)
          let main = '—'
          let secondary = ''
          if (mode === 'prevalence' || mode === 'priority') {
            main = fmtPct(record.stuntingPrevalence, 2)
            secondary = `Jumlah: ${fmtNumber(record.stuntingCount, 0)} balita`
          } else if (mode === 'count') {
            main = `${fmtNumber(record.stuntingCount, 0)} balita`
            secondary = `Prevalensi: ${fmtPct(record.stuntingPrevalence, 2)}`
          } else {
            const delta =
              prev && record.stuntingPrevalence !== null && prev.stuntingPrevalence !== null
                ? record.stuntingPrevalence - prev.stuntingPrevalence
                : null
            main = delta === null ? 'Tidak ada pembanding' : `${delta > 0 ? '+' : '−'}${fmtNumber(Math.abs(delta), 2)} poin`
            secondary = prev && previousYear !== null
              ? `Prevalensi ${previousYear}: ${fmtPct(prev.stuntingPrevalence, 2)} → ${year}: ${fmtPct(record.stuntingPrevalence, 2)}`
              : ''
          }
          return `<div style="min-width:220px;padding:10px 12px 9px;font-family:Inter Variable,Inter,sans-serif">
            <div style="display:flex;justify-content:space-between;gap:12px;align-items:baseline">
              <div style="font-weight:700;font-size:12px;line-height:1.3">${region?.shortName ?? record.code}</div>
              <div style="font-size:9px;color:#6d7268">${record.code}</div>
            </div>
            <div style="margin-top:6px;font-size:19px;font-weight:700;letter-spacing:-0.02em">${main}</div>
            <div style="margin-top:1px;font-size:10px;color:#6d7268">${secondary}${mode === 'priority' && data.isPriority ? ' · <b style="color:#8f2430">Prioritas</b>' : ''}</div>
            ${data.isVisible === false ? '<div style="margin-top:4px;font-size:9.5px;color:#6d7268">Di luar filter wilayah</div>' : ''}
            ${
              flags.length
                ? `<div style="margin-top:6px;font-size:9.5px;color:#b4731f;line-height:1.45">⚠ ${flags.join(' · ')}</div>`
                : ''
            }
            <div style="margin-top:7px;padding-top:6px;border-top:1px solid #e9e2d6;font-size:9px;color:#6d7268">Klik untuk profil wilayah</div>
          </div>`
        },
      },
      geo: {
        map: MAP_NAME,
        roam: false,
        silent: true,
        selectedMode: false,
        z: 1,
        layoutCenter: ['50%', '51%'],
        layoutSize: '98%',
        aspectScale: 1.0,
        itemStyle: {
          areaColor: TONE_HEX.grey,
          borderColor: 'rgba(24, 44, 43, 0.32)',
          borderWidth: 0.8,
        },
        emphasis: { disabled: true },
      },
      series: [
        {
          type: 'map',
          map: MAP_NAME,
          selectedMode: false,
          layoutCenter: ['50%', '51%'],
          layoutSize: '98%',
          aspectScale: 1.0,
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
          z: 3,
        },
        ...(mode === 'priority'
          ? [
              {
                type: 'scatter',
                coordinateSystem: 'geo',
                geoIndex: 0,
                data: bubbleData,
                symbolSize: (value: any) => {
                  const count = Number(Array.isArray(value) ? value[2] : value) || 0
                  const t = Math.sqrt(Math.max(0, count) / maxBubble)
                  return 7 + t * 25
                },
                emphasis: { scale: 1.15, itemStyle: { opacity: 0.95 } },
                z: 5,
              },
            ]
          : []),
      ],
    }
  }, [ready, records, mode, year, previousYear, activeCode, regionByCode, visibleCodes, thresholds, countMax, flagLabels, prevByCode, previousRecords])

  const { containerRef } = useECharts(option, (event) => {
    const code = event.data?.code
    if (typeof code === 'string') onSelectRegion(code)
  })

  const meta = MODE_META[mode]
  return (
    <ChartCard
      compact={compact}
      fullscreen={fullscreen}
      onExpand={onExpand}
      insight={insight}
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
              disabled: key === 'change' && year <= 2019,
            }))}
            onChange={(value) => onModeChange(value as MapMode)}
            size="sm"
            align="right"
            className="w-[8.75rem]"
          />
        ) : (
          <SegmentedControl
            value={mode}
            label="Metrik peta"
            options={(Object.keys(MODE_META) as MapMode[]).map((key) => ({
              value: key,
              label: MODE_META[key].label,
              disabled: key === 'change' && year <= 2019,
            }))}
            onChange={(value) => onModeChange(value as MapMode)}
            size="sm"
          />
        )
      }
      caption={
        compact ? undefined : (
          <span>
            Indikator: prevalensi stunting (od_17148) dan jumlah balita stunting. Klik wilayah untuk membuka profil; gunakan
            tombol perbesar untuk melihat peta lebih detail. Nilai di-flag ditampilkan abu-abu, bukan nol.
          </span>
        )
      }
      bodyClassName="flex flex-col"
    >
      <div className="mb-2 flex min-w-0 flex-wrap items-center justify-between gap-1.5">
        {legendFor(mode, countMax)}
        {!compact ? (
          <p className="text-[9.5px] text-muted">
            {visibleCodes.size} wilayah pada filter · {year}
            {mode === 'change' && previousYear !== null ? ` vs ${previousYear}` : ''}
          </p>
        ) : null}
      </div>
      {!ready ? (
        <div
          className={
            compact
              ? 'map-shell flex min-h-[180px] flex-1 items-center justify-center 2xl:min-h-[250px]'
              : 'map-shell flex h-[360px] items-center justify-center sm:h-[440px] lg:h-[500px]'
          }
        >
          <p className="text-xs text-muted">Memuat batas wilayah…</p>
        </div>
      ) : (
        <div className="map-shell relative min-h-0 min-w-0 flex-1">
          <div
            ref={containerRef}
            role="img"
            aria-label={`Peta koroplet ${meta.label} ${year}`}
            className={compact ? 'h-full min-h-[185px] w-full min-w-0' : 'h-[360px] w-full min-w-0 sm:h-[440px] lg:h-[500px]'}
          />
          {!compact ? (
            <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
              <span className="rounded-full border border-line bg-paper/80 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.12em] text-muted backdrop-blur">
                {meta.label}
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
