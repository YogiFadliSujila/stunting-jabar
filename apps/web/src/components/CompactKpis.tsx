import type { ReactNode } from 'react'
import { Activity, ArrowDown, ArrowUp, HeartPulse, MapPin, Users } from 'lucide-react'
import type { AreaType, Dashboard } from '../lib/types'
import { kpiSummary } from '../lib/metrics'
import { fmtNumber, fmtPct } from '../lib/format'

function Delta({
  value,
  improving,
  suffix,
  dark = false,
  decimals = 1,
}: {
  value: number | null
  improving: boolean
  suffix: string
  dark?: boolean
  decimals?: number
}) {
  if (value === null || !Number.isFinite(value) || Math.abs(value) < 0.0001) return null
  const Arrow = value < 0 ? ArrowDown : ArrowUp
  return (
    <span
      title={`${value > 0 ? 'Naik' : 'Turun'} ${fmtNumber(Math.abs(value), decimals)}${suffix}`}
      className={
        dark
          ? 'inline-flex items-center gap-1 rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-semibold text-white sm:px-2.5 sm:py-1 sm:text-xs 2xl:text-sm'
          : improving
            ? 'inline-flex items-center gap-1 rounded-full bg-teal-soft/80 px-2 py-0.5 text-[10px] font-semibold text-teal sm:px-2.5 sm:py-1 sm:text-xs 2xl:text-sm'
            : 'inline-flex items-center gap-1 rounded-full bg-coral-soft/80 px-2 py-0.5 text-[10px] font-semibold text-coral sm:px-2.5 sm:py-1 sm:text-xs 2xl:text-sm'
      }
    >
      <Arrow className="h-3 w-3" aria-hidden="true" />
      {fmtNumber(Math.abs(value), decimals)}
      {suffix}
    </span>
  )
}

function KpiCard({
  label,
  sublabel,
  value,
  unit,
  delta,
  improving,
  deltaSuffix,
  footer,
  icon,
  dark = false,
  deltaDecimals = 1,
}: {
  label: string
  sublabel?: string
  value: string
  unit: string
  delta: number | null
  improving: boolean
  deltaSuffix: string
  footer: ReactNode
  icon: ReactNode
  dark?: boolean
  deltaDecimals?: number
}) {
  return (
    <div
      className={
        dark
          ? 'flex min-h-[160px] flex-col gap-3 rounded-2xl bg-teal p-3.5 text-white sm:min-h-[150px] sm:gap-3.5 sm:p-5 2xl:min-h-[176px] 2xl:gap-4 2xl:p-6'
          : 'flex min-h-[160px] flex-col gap-3 rounded-2xl border border-line-soft bg-white p-3.5 text-ink sm:min-h-[150px] sm:gap-3.5 sm:p-5 2xl:min-h-[176px] 2xl:gap-4 2xl:p-6'
      }
    >
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        <p
          className={
            dark
              ? 'text-[11px] font-medium leading-tight sm:text-sm 2xl:text-base'
              : 'text-[11px] font-medium leading-tight text-ink sm:text-sm 2xl:text-base'
          }
        >
          {label}
          {sublabel ? (
            <span
              className={
                dark
                  ? 'mt-0.5 block text-[10px] font-normal text-white/80 sm:text-xs 2xl:text-sm'
                  : 'mt-0.5 block text-[10px] font-normal text-muted sm:text-xs 2xl:text-sm'
              }
            >
              {sublabel}
            </span>
          ) : null}
        </p>
        {dark ? (
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-teal sm:h-11 sm:w-11 2xl:h-12 2xl:w-12">
            {icon}
          </span>
        ) : (
          icon
        )}
      </div>
      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2.5">
        <span className="tnum text-[1.6rem] font-bold leading-none tracking-[-0.02em] sm:text-[2.25rem] 2xl:text-[2.65rem]">
          {value}
          <span
            className={
              dark
                ? 'ml-0.5 text-[11px] font-medium opacity-70 sm:text-sm 2xl:text-base'
                : 'ml-0.5 text-[11px] font-medium text-muted sm:text-sm 2xl:text-base'
            }
          >
            {unit}
          </span>
        </span>
        <Delta value={delta} improving={improving} suffix={deltaSuffix} dark={dark} decimals={deltaDecimals} />
      </div>
      <p
        className={
          dark
            ? 'mt-auto text-[10px] text-white/85 sm:text-xs 2xl:text-sm'
            : 'mt-auto text-[10px] text-muted sm:text-xs 2xl:text-sm'
        }
      >
        {footer}
      </p>
    </div>
  )
}

export function CompactKpis({
  dashboard,
  year,
  areaType = 'all',
  selectedCodes,
}: {
  dashboard: Dashboard
  year: number
  areaType?: 'all' | AreaType
  selectedCodes?: Set<string>
}) {
  const kpi = kpiSummary(dashboard, year, areaType, selectedCodes)
  const prevYear = kpi.previousYear
  const hasScope = kpi.scopeCount > 0
  const isAllScope = kpi.scopeCount === dashboard.meta.regionCount
  const scopeLabel = isAllScope ? `${dashboard.meta.regionCount} kab/kota` : `${kpi.scopeCount} kab/kota terfilter`
  const emptyText = 'Tidak ada wilayah dipilih'
  const posyanduSubLabel = !hasScope
    ? emptyText
    : kpi.validPosyanduCount < kpi.scopeCount
      ? `Total ${kpi.validPosyanduCount}/${kpi.scopeCount} daerah valid`
      : `Total ${scopeLabel} (nilai valid)`

  return (
    <div className="grid grid-cols-2 gap-3 min-[900px]:grid-cols-4 sm:gap-4 2xl:gap-5">
      <KpiCard
        dark
        label="Median prevalensi stunting"
        sublabel={hasScope ? `Median ${scopeLabel} · tidak terbobot` : emptyText}
        value={kpi.medianPrevalence !== null ? fmtNumber(kpi.medianPrevalence, 2) : '—'}
        unit="%"
        delta={kpi.prevalenceDelta}
        improving={(kpi.prevalenceDelta ?? 0) <= 0}
        deltaSuffix=" poin"
        deltaDecimals={2}
        footer={
          !hasScope ? (
            emptyText
          ) : prevYear !== null && kpi.previousMedianPrevalence !== null ? (
            <>
              Tahun {prevYear}:{' '}
              <b className="font-semibold text-white">{fmtPct(kpi.previousMedianPrevalence, 2)}</b>
            </>
          ) : (
            'Belum ada pembanding'
          )
        }
        icon={<Activity className="h-5 w-5" />}
      />

      <KpiCard
        label="Total balita stunting"
        sublabel={hasScope ? `Jumlah terdata ${scopeLabel}` : emptyText}
        value={fmtNumber(kpi.totalCount, 0)}
        unit="balita"
        delta={kpi.countDeltaPct}
        improving={(kpi.countDeltaPct ?? 0) <= 0}
        deltaSuffix="%"
        footer={
          !hasScope ? (
            emptyText
          ) : prevYear !== null && kpi.previousTotalCount !== null ? (
            <>
              Tahun {prevYear}:{' '}
              <b className="font-semibold text-ink">{fmtNumber(kpi.previousTotalCount, 0)}</b> balita
            </>
          ) : (
            'Belum ada pembanding'
          )
        }
        icon={
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-amber text-white sm:h-11 sm:w-11 2xl:h-12 2xl:w-12">
            <Users className="h-4 w-4 sm:h-5 sm:w-5 2xl:h-6 2xl:w-6" />
          </span>
        }
      />

      <KpiCard
        label="Daerah prioritas"
        sublabel={hasScope ? `Prioritas provinsi · di antara ${scopeLabel}` : emptyText}
        value={kpi.priorityCount !== null ? String(kpi.priorityCount) : '—'}
        unit={hasScope ? `dari ${kpi.scopeCount}` : ''}
        delta={
          kpi.priorityCount !== null && kpi.previousPriorityCount !== null
            ? kpi.priorityCount - kpi.previousPriorityCount
            : null
        }
        improving={((kpi.priorityCount ?? 0) - (kpi.previousPriorityCount ?? 0)) <= 0}
        deltaSuffix=" daerah"
        deltaDecimals={0}
        footer={
          !hasScope ? (
            emptyText
          ) : prevYear !== null && kpi.previousPriorityCount !== null ? (
            <>
              Tahun {prevYear}:{' '}
              <b className="font-semibold text-ink">
                {kpi.previousPriorityCount} dari {kpi.previousScopeCount}
              </b>
            </>
          ) : (
            'Belum ada pembanding'
          )
        }
        icon={
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-sage text-white sm:h-11 sm:w-11 2xl:h-12 2xl:w-12">
            <MapPin className="h-4 w-4 sm:h-5 sm:w-5 2xl:h-6 2xl:w-6" />
          </span>
        }
      />

      <KpiCard
        label="Jumlah posyandu aktif"
        sublabel={posyanduSubLabel}
        value={fmtNumber(kpi.posyanduAktifTotal, 0)}
        unit="unit"
        delta={kpi.posyanduAktifDelta}
        improving={(kpi.posyanduAktifDelta ?? 0) >= 0}
        deltaSuffix=" unit"
        deltaDecimals={0}
        footer={
          !hasScope ? (
            emptyText
          ) : prevYear !== null && kpi.previousPosyanduAktifTotal !== null ? (
            <>
              Tahun {prevYear}:{' '}
              <b className="font-semibold text-ink">{fmtNumber(kpi.previousPosyanduAktifTotal, 0)} unit</b>
            </>
          ) : (
            'Belum ada pembanding'
          )
        }
        icon={
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-coral text-white sm:h-11 sm:w-11 2xl:h-12 2xl:w-12">
            <HeartPulse className="h-4 w-4 sm:h-5 sm:w-5 2xl:h-6 2xl:w-6" />
          </span>
        }
      />
    </div>
  )
}
