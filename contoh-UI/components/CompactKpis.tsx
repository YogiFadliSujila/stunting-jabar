import type { ReactNode } from "react";
import {
  Activity,
  ArrowDown,
  ArrowUp,
  FileText,
  MapPin,
  Users,
} from "lucide-react";
import type { Dashboard, Lens, ProvinceYear } from "../lib/types";
import {
  lensPrevalence,
  provinceLensBurden,
  provinceLensPrevalence,
  yearRecords,
} from "../lib/metrics";
import { fmtCompact, fmtNumber, fmtPct, fmtRatio } from "../lib/format";

function whoCategory(value: number | null): string {
  if (value === null) return "tidak tersedia";
  if (value < 10) return "rendah";
  if (value < 20) return "sedang";
  if (value < 30) return "tinggi";
  return "sangat tinggi";
}

function whoCategoryLabel(value: number | null): string {
  const label = whoCategory(value);
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function Delta({
  value,
  improving,
  suffix,
  dark = false,
  decimals = 1,
}: {
  value: number | null;
  improving: boolean;
  suffix: string;
  dark?: boolean;
  decimals?: number;
}) {
  if (value === null || !Number.isFinite(value) || Math.abs(value) < 0.0001)
    return null;
  const Arrow = value < 0 ? ArrowDown : ArrowUp;
  return (
    <span
      className={
        dark
          ? "inline-flex items-center gap-1 rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-semibold text-white sm:px-2.5 sm:py-1 sm:text-xs 2xl:text-sm"
          : improving
            ? "inline-flex items-center gap-1 rounded-full bg-teal-soft/80 px-2 py-0.5 text-[10px] font-semibold text-teal sm:px-2.5 sm:py-1 sm:text-xs 2xl:text-sm"
            : "inline-flex items-center gap-1 rounded-full bg-coral-soft/80 px-2 py-0.5 text-[10px] font-semibold text-coral sm:px-2.5 sm:py-1 sm:text-xs 2xl:text-sm"
      }
    >
      <Arrow className="h-3 w-3" aria-hidden="true" />
      {fmtNumber(Math.abs(value), decimals)}
      {suffix}
    </span>
  );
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
  label: string;
  sublabel?: string;
  value: string;
  unit: string;
  delta: number | null;
  improving: boolean;
  deltaSuffix: string;
  footer: ReactNode;
  icon: ReactNode;
  dark?: boolean;
  deltaDecimals?: number;
}) {
  return (
    <div
      className={
        dark
          ? "flex min-h-[165px] flex-col gap-3 rounded-2xl bg-teal p-3.5 text-white sm:min-h-[150px] sm:gap-3.5 sm:p-5 2xl:min-h-[180px] 2xl:gap-4 2xl:p-6"
          : "flex min-h-[165px] flex-col gap-3 rounded-2xl border border-line-soft bg-white p-3.5 text-ink sm:min-h-[150px] sm:gap-3.5 sm:p-5 2xl:min-h-[180px] 2xl:gap-4 2xl:p-6"
      }
    >
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        <p
          className={
            dark
              ? "text-[11px] font-medium leading-tight sm:text-sm 2xl:text-base"
              : "text-[11px] font-medium leading-tight text-ink sm:text-sm 2xl:text-base"
          }
        >
          {label}
          {sublabel ? (
            <span
              className={
                dark
                  ? "mt-0.5 block text-[10px] font-normal text-white/80 sm:text-xs 2xl:text-sm"
                  : "mt-0.5 block text-[10px] font-normal text-muted sm:text-xs 2xl:text-sm"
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
        <span className="tnum text-[1.6rem] font-bold leading-none tracking-[-0.02em] sm:text-[2.375rem] 2xl:text-[2.75rem]">
          {value}
          <span
            className={
              dark
                ? "ml-0.5 text-[11px] font-medium opacity-70 sm:text-sm 2xl:text-base"
                : "ml-0.5 text-[11px] font-medium text-muted sm:text-sm 2xl:text-base"
            }
          >
            {unit}
          </span>
        </span>
        <Delta
          value={delta}
          improving={improving}
          suffix={deltaSuffix}
          dark={dark}
          decimals={deltaDecimals}
        />
      </div>
      <p
        className={
          dark
            ? "mt-auto text-[10px] text-white/85 sm:text-xs 2xl:text-sm"
            : "mt-auto text-[10px] text-muted sm:text-xs 2xl:text-sm"
        }
      >
        {footer}
      </p>
    </div>
  );
}

export function CompactKpis({
  dashboard,
  province,
  year,
  lens,
  threshold,
}: {
  dashboard: Dashboard;
  province: ProvinceYear;
  year: number;
  lens: Lens;
  threshold: number;
}) {
  const prevalence = provinceLensPrevalence(province, lens);
  const burden = provinceLensBurden(province, lens);
  const currentRecords = yearRecords(dashboard, year);
  const valid = currentRecords.filter(
    (record) => lensPrevalence(record, lens) !== null,
  );
  const above = valid.filter(
    (record) => (lensPrevalence(record, lens) ?? 0) >= threshold,
  ).length;
  const previous = dashboard.province
    .filter(
      (row) => row.year < year && provinceLensPrevalence(row, lens) !== null,
    )
    .sort((a, b) => b.year - a.year)[0];
  const previousPrevalence = previous
    ? provinceLensPrevalence(previous, lens)
    : null;
  const previousBurden = previous ? provinceLensBurden(previous, lens) : null;
  const previousRatio = previous?.recordingRatio ?? null;
  const previousAbove = previous
    ? yearRecords(dashboard, previous.year).filter(
        (record) => (lensPrevalence(record, lens) ?? 0) >= threshold,
      ).length
    : null;

  const prevalenceDelta =
    prevalence !== null && previousPrevalence !== null
      ? prevalence - previousPrevalence
      : null;
  const burdenDelta =
    burden !== null && previousBurden !== null && previousBurden > 0
      ? ((burden - previousBurden) / previousBurden) * 100
      : null;
  const aboveDelta = previousAbove !== null ? above - previousAbove : null;
  const ratioDelta =
    province.recordingRatio !== null && previousRatio !== null
      ? (province.recordingRatio - previousRatio) * 100
      : null;

  return (
    <div>
      <div className="grid grid-cols-2 gap-3 min-[900px]:grid-cols-4 sm:gap-4 2xl:gap-5">
        <KpiCard
          dark
          label={lens === "survey" ? "Angka stunting hasil survei" : "Angka stunting versi program"}
          sublabel={`${whoCategoryLabel(prevalence)} menurut WHO`}
          value={prevalence !== null ? fmtNumber(prevalence, 1) : "—"}
          unit="%"
          delta={prevalenceDelta}
          improving={(prevalenceDelta ?? 0) <= 0}
          deltaSuffix=" poin"
          footer={
            previous ? (
              <>
                Tahun {previous.year}:{" "}
                <b className="font-semibold text-white">
                  {fmtPct(previousPrevalence)}
                </b>
              </>
            ) : (
              "Belum ada pembanding"
            )
          }
          icon={<Activity className="h-5 w-5" />}
        />

        <KpiCard
          label={lens === "survey" ? "Perkiraan jumlah balita stunting" : "Jumlah balita stunting tercatat"}
          sublabel={lens === "survey" ? "Perkiraan, bukan angka resmi" : "Dari data program"}
          value={fmtCompact(burden)}
          unit="balita"
          delta={burdenDelta}
          improving={(burdenDelta ?? 0) <= 0}
          deltaSuffix="%"
          footer={
            previous ? (
              <>
                Tahun {previous.year}:{" "}
                <b className="font-semibold text-ink">
                  ±{fmtCompact(previousBurden)}
                </b>
              </>
            ) : (
              "Belum ada pembanding"
            )
          }
          icon={
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-amber text-white sm:h-11 sm:w-11 2xl:h-12 2xl:w-12">
              <Users className="h-4 w-4 sm:h-5 sm:w-5 2xl:h-6 2xl:w-6" />
            </span>
          }
        />

        <KpiCard
          label={`Daerah dengan stunting ≥${fmtNumber(threshold, 0)}%`}
          value={`${above}`}
          unit={`dari ${valid.length}`}
          delta={aboveDelta}
          improving={(aboveDelta ?? 0) <= 0}
          deltaSuffix=" daerah"
          deltaDecimals={0}
          footer={
            previous ? (
              <>
                Tahun {previous.year}:{" "}
                <b className="font-semibold text-ink">
                  {previousAbove} dari {valid.length}
                </b>
              </>
            ) : (
              "Belum ada pembanding"
            )
          }
          icon={
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-sage text-white sm:h-11 sm:w-11 2xl:h-12 2xl:w-12">
              <MapPin className="h-4 w-4 sm:h-5 sm:w-5 2xl:h-6 2xl:w-6" />
            </span>
          }
        />

        <KpiCard
          label="Pencatatan kasus"
          sublabel="Dibandingkan perkiraan kasus"
          value={
            province.recordingRatio !== null
              ? fmtNumber(province.recordingRatio * 100, 0)
              : "—"
          }
          unit="%"
          delta={ratioDelta}
          improving={(ratioDelta ?? 0) >= 0}
          deltaSuffix=" poin"
          footer={
            previous ? (
              <>
                Tahun {previous.year}:{" "}
                <b className="font-semibold text-ink">
                  ≈{fmtRatio(previousRatio)}
                </b>{" "}dari perkiraan
              </>
            ) : (
              "Belum ada pembanding"
            )
          }
          icon={
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-coral text-white sm:h-11 sm:w-11 2xl:h-12 2xl:w-12">
              <FileText className="h-4 w-4 sm:h-5 sm:w-5 2xl:h-6 2xl:w-6" />
            </span>
          }
        />
      </div>
    </div>
  );
}
