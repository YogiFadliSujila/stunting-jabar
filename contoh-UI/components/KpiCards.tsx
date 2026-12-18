import type { ReactNode } from 'react'
import { Activity, Database, Gauge, ShieldAlert, Users } from 'lucide-react'
import type { Lens, ProvinceYear, StuntingRecord, ThresholdMode } from '../lib/types'
import {
  lensPrevalence,
  provinceLensBurden,
  provinceLensPrevalence,
  thresholdLabel,
} from '../lib/metrics'
import { fmtCompact, fmtDelta, fmtNumber, fmtPct, fmtRatio } from '../lib/format'
import { cn } from '../lib/cn'
import { Sparkline } from './ui'

function DeltaPill({
  value,
  goodDirection,
  suffix = ' pp',
}: {
  value: number | null
  goodDirection: 'up' | 'down'
  suffix?: string
}) {
  if (value === null || !Number.isFinite(value)) {
    return null
  }
  const improving = goodDirection === 'up' ? value > 0 : value < 0
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-semibold',
        improving ? 'bg-teal-soft/70 text-teal' : 'bg-coral-soft/70 text-coral',
      )}
    >
      {fmtDelta(value, 1, suffix)}
    </span>
  )
}

function KpiCard({
  label,
  value,
  delta,
  goodDirection,
  deltaSuffix,
  subline,
  spark,
  sparkColor,
  icon,
  footer,
}: {
  label: string
  value: string
  delta: number | null
  goodDirection: 'up' | 'down'
  deltaSuffix?: string
  subline: ReactNode
  spark?: Array<number | null>
  sparkColor?: string
  icon: ReactNode
  footer?: ReactNode
}) {
  return (
    <div className="card flex flex-col justify-between p-4 sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-muted">
          <span className="text-teal">{icon}</span>
          {label}
        </div>
        <DeltaPill value={delta} goodDirection={goodDirection} suffix={deltaSuffix} />
      </div>
      <div className="mt-3 flex items-end justify-between gap-2">
        <p className="tnum font-display text-[2.1rem] font-bold leading-none tracking-[-0.03em] text-ink">{value}</p>
        {spark ? <Sparkline values={spark} stroke={sparkColor ?? '#0f6b66'} width={82} height={26} /> : null}
      </div>
      <div className="mt-2 text-[11px] leading-relaxed text-ink-soft">{subline}</div>
      {footer ? <div className="mt-3 border-t border-line-soft pt-2">{footer}</div> : null}
    </div>
  )
}

export function KpiCards({
  province,
  provinceSeries,
  records,
  lens,
  year,
  threshold,
  thresholdMode,
}: {
  province: ProvinceYear
  provinceSeries: ProvinceYear[]
  records: StuntingRecord[]
  lens: Lens
  year: number
  threshold: number
  thresholdMode: ThresholdMode
}) {
  const prevalence = provinceLensPrevalence(province, lens)
  const burden = provinceLensBurden(province, lens)
  const previousPrevalence = provinceSeries
    .filter((row) => row.year < year && provinceLensPrevalence(row, lens) !== null)
    .sort((a, b) => b.year - a.year)[0]
  const previousBurden = provinceSeries
    .filter((row) => row.year < year && provinceLensBurden(row, lens) !== null)
    .sort((a, b) => b.year - a.year)[0]
  const previousRatio = provinceSeries
    .filter((row) => row.year < year && row.recordingRatio !== null)
    .sort((a, b) => b.year - a.year)[0]

  const prevalenceSeries = provinceSeries
    .filter((row) => row.year <= year && provinceLensPrevalence(row, lens) !== null)
    .slice(-5)
    .map((row) => provinceLensPrevalence(row, lens))
  const burdenSeries = provinceSeries
    .filter((row) => row.year <= year && provinceLensBurden(row, lens) !== null)
    .slice(-5)
    .map((row) => provinceLensBurden(row, lens))
  const ratioSeries = provinceSeries
    .filter((row) => row.year <= year && row.recordingRatio !== null)
    .slice(-5)
    .map((row) => row.recordingRatio)

  const prevalenceDelta =
    prevalence !== null && previousPrevalence
      ? prevalence - (provinceLensPrevalence(previousPrevalence, lens) ?? prevalence)
      : null
  const burdenDelta =
    burden !== null && previousBurden
      ? ((burden - (provinceLensBurden(previousBurden, lens) ?? burden)) /
          (provinceLensBurden(previousBurden, lens) || 1)) *
        100
      : null
  const ratioDelta =
    province.recordingRatio !== null && previousRatio?.recordingRatio != null
      ? (province.recordingRatio - previousRatio.recordingRatio) * 100
      : null

  const above = records.filter((record) => {
    const value = lensPrevalence(record, lens)
    return value !== null && value >= threshold
  }).length
  const valid = records.filter((record) => lensPrevalence(record, lens) !== null).length

  const bands = [
    { label: '<10%', min: -Infinity, max: 10, color: '#8aa38a' },
    { label: '10–20%', min: 10, max: 20, color: '#d7a44a' },
    { label: '20–30%', min: 20, max: 30, color: '#c46a3f' },
    { label: '≥30%', min: 30, max: Infinity, color: '#8f2430' },
  ]
  const bandCounts = bands.map((band) => ({
    ...band,
    count: records.filter((record) => {
      const value = lensPrevalence(record, lens)
      return value !== null && value >= band.min && value < band.max
    }).length,
  }))

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <KpiCard
        label={lens === 'survey' ? 'Angka stunting survei Jabar' : 'Angka stunting program Jabar'}
        value={fmtPct(prevalence, 1)}
        delta={prevalenceDelta}
        goodDirection="down"
        subline={
          <>
            Rata-rata 27 daerah, ditimbang jumlah balita. Pembanding:{' '}
            <span className="font-semibold text-ink">{previousPrevalence?.year ?? '—'}</span>.
          </>
        }
        spark={prevalenceSeries}
        sparkColor="#0f6b66"
        icon={<Activity className="h-3.5 w-3.5" />}
      />

      <KpiCard
        label={lens === 'survey' ? 'Perkiraan jumlah balita stunting' : 'Jumlah balita stunting tercatat'}
        value={fmtCompact(burden)}
        delta={burdenDelta}
        goodDirection="down"
        deltaSuffix="%"
        subline={
          lens === 'survey' ? (
            <>
              Kasus tercatat program: <span className="font-semibold text-ink">{fmtNumber(province.recordedCount)}</span>{' '}
              ({fmtRatio(province.recordingRatio)} dari perkiraan).
            </>
          ) : province.estimatedBurden !== null ? (
            <>
              Perkiraan dari survei: <span className="font-semibold text-ink">{fmtCompact(province.estimatedBurden)}</span>{' '}
              balita. Sumbernya berbeda, jangan disamakan.
            </>
          ) : (
            <>Perkiraan survei tidak tersedia pada tahun ini. Jumlah kasus tercatat tetap ditampilkan.</>
          )
        }
        spark={burdenSeries}
        sparkColor="#b84a2f"
        icon={lens === 'survey' ? <Users className="h-3.5 w-3.5" /> : <Database className="h-3.5 w-3.5" />}
      />

      <KpiCard
        label="Daerah di atas ambang"
        value={`${above}/${valid}`}
        delta={null}
        goodDirection="down"
        subline={
          <>
            {thresholdLabel(thresholdMode)}. Ambang memakai angka stunting pada data yang dipilih.
          </>
        }
        icon={<ShieldAlert className="h-3.5 w-3.5" />}
        footer={
          <div>
            <div className="flex h-1.5 overflow-hidden rounded-full bg-line-soft">
              {bandCounts.map((band) =>
                band.count ? (
                  <span
                    key={band.label}
                    style={{ width: `${(band.count / Math.max(valid, 1)) * 100}%`, backgroundColor: band.color }}
                    title={`${band.label}: ${band.count} daerah`}
                  />
                ) : null,
              )}
            </div>
            <div className="mt-1.5 flex flex-wrap gap-x-2.5 gap-y-1 text-[9.5px] text-muted">
              {bandCounts.map((band) => (
                <span key={band.label} className="inline-flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: band.color }} />
                  {band.label} · {band.count}
                </span>
              ))}
            </div>
          </div>
        }
      />

      <KpiCard
        label="Pencatatan kasus"
        value={fmtRatio(province.recordingRatio)}
        delta={ratioDelta}
        goodDirection="up"
        deltaSuffix=" poin"
        subline={
          province.recordingRatio !== null ? (
            <>
              Kasus tercatat dibanding perkiraan. Belum tercatat: {' '}
              <span className="font-semibold text-ink">{fmtRatio(1 - province.recordingRatio)}</span>.
            </>
          ) : (
            <>Tidak tersedia: perkiraan survei tidak ada pada tahun ini. Coba tahun lain atau data survei.</>
          )
        }
        spark={ratioSeries}
        sparkColor="#b4731f"
        icon={<Gauge className="h-3.5 w-3.5" />}
        footer={
          <div className="h-1.5 overflow-hidden rounded-full bg-line-soft">
            <div
              className="h-full rounded-full bg-amber"
              style={{ width: `${Math.min(100, (province.recordingRatio ?? 0) * 100)}%` }}
            />
          </div>
        }
      />
    </div>
  )
}
