import { useEffect, useState } from "react";
import { RotateCcw, SlidersHorizontal, X } from "lucide-react";
import type {
  AreaType,
  Dashboard,
  DeterminantKey,
  GeoCollection,
  Lens,
  MapMode,
  ProvinceYear,
  StuntingRecord,
} from "../lib/types";
import { cn } from "../lib/cn";
import { FilterSelect } from "./FilterSelect";
import { RegionMultiSelect } from "./RegionMultiSelect";
import { CompactKpis } from "./CompactKpis";
import { StuntingMap } from "./StuntingMap";
import { RankingChart } from "./RankingChart";
import { QuadrantChart } from "./QuadrantChart";
import { TrendChart } from "./TrendChart";
import { DataGapChart } from "./DataGapChart";
import { DeterminantScatter } from "./DeterminantScatter";
import { ProfileHeatmap } from "./ProfileHeatmap";
import { AncStageChart } from "./AncStageChart";

export function CompactDashboard({
  dashboard,
  geo,
  lens,
  onLensChange,
  year,
  onYearChange,
  yearOptions,
  availableYears,
  areaType,
  onAreaTypeChange,
  selectedCodes,
  onSelectedCodesChange,
  determinant,
  onDeterminantChange,
  mapMode,
  onMapModeChange,
  province,
  allRecords,
  filteredRecords,
  visibleCodes,
  threshold,
  onSelectRegion,
  activeCode,
  onReset,
}: {
  dashboard: Dashboard;
  geo: GeoCollection | null;
  lens: Lens;
  onLensChange: (lens: Lens) => void;
  year: number;
  onYearChange: (year: number) => void;
  yearOptions: number[];
  availableYears: number[];
  areaType: "all" | AreaType;
  onAreaTypeChange: (areaType: "all" | AreaType) => void;
  selectedCodes: Set<string>;
  onSelectedCodesChange: (codes: Set<string>) => void;
  determinant: DeterminantKey;
  onDeterminantChange: (key: DeterminantKey) => void;
  mapMode: MapMode;
  onMapModeChange: (mode: MapMode) => void;
  province: ProvinceYear;
  allRecords: StuntingRecord[];
  filteredRecords: StuntingRecord[];
  visibleCodes: Set<string>;
  threshold: number;
  onSelectRegion: (code: string) => void;
  activeCode: string | null;
  onReset: () => void;
}) {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [expanded, setExpanded] = useState<
    "ranking" | "gap" | "heatmap" | "anc" | null
  >(null);

  useEffect(() => {
    if (!expanded) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setExpanded(null);
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [expanded]);
  const regionName = (code: string) =>
    dashboard.regions.find((region) => region.code === code)?.shortName ?? code;
  const row1 = "h-[350px] sm:h-[355px] xl:h-[360px] 2xl:h-[460px]";
  const row2 = "h-[320px] sm:h-[325px] xl:h-[330px] 2xl:h-[390px]";
  const row3 = "h-[390px] sm:h-[395px] xl:h-[400px] 2xl:h-[460px]";

  return (
    <div className="min-h-screen bg-paper-deep px-3 py-4 sm:px-5 sm:py-6 2xl:px-8 2xl:py-8">
      <div className="mx-auto w-full max-w-[2000px] rounded-[24px] bg-paper p-4 shadow-[0_24px_70px_-45px_rgba(24,44,43,0.4)] sm:p-7 2xl:p-10">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="max-w-[52rem] text-[22px] font-bold leading-[1.2] tracking-[-0.01em] text-ink sm:text-[26px] 2xl:text-[32px]">
              Dashboard Peta Risiko Stunting Jawa Barat
            </h1>
            <p className="mt-1.5 text-sm text-muted 2xl:text-base">
              Kelompok 4 - Visualisasi Data - Tahun Ajaran 2026
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setFiltersOpen((value) => !value)}
              aria-expanded={filtersOpen}
              className="inline-flex min-h-12 items-center gap-2.5 rounded-full border-2 border-teal bg-teal pl-2 pr-5 text-sm font-medium text-white transition-colors hover:bg-teal/90 xl:hidden"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-teal">
                <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              </span>
              {filtersOpen ? "Tutup" : "Filter"}
            </button>
          </div>
        </div>

        <div
          className={cn(
            "mt-4 items-center gap-2 rounded-2xl bg-white p-3 2xl:gap-3",
            filtersOpen ? "grid grid-cols-2" : "hidden",
            "xl:flex xl:flex-nowrap xl:rounded-none xl:bg-transparent xl:p-0",
          )}
        >
          <FilterSelect
            label="Sumber"
            value={lens}
            display={lens === "survey" ? "SSGI/SKI" : "e-PPGBM"}
            options={[
              { value: "survey", label: "Survei SSGI/SKI" },
              { value: "program", label: "Program e-PPGBM" },
            ]}
            onChange={(value) => onLensChange(value as Lens)}
            className="col-span-1 xl:w-auto xl:min-w-[10.5rem] xl:flex-1"
          />

          <div className="relative col-span-1 min-w-0 xl:w-auto xl:min-w-[6.5rem] xl:flex-1">
            <FilterSelect
              label="Tahun"
              value={String(year)}
              display={String(year)}
              options={yearOptions.map((option) => ({
                value: String(option),
                label: String(option),
                disabled: !availableYears.includes(option),
              }))}
              onChange={(value) => onYearChange(Number(value))}
            />
          </div>

          <FilterSelect
            label="Tipe"
            value={areaType}
            display={
              areaType === "all"
                ? "Semua tipe"
                : areaType === "kabupaten"
                  ? "Kabupaten"
                  : "Kota"
            }
            options={[
              { value: "all", label: "Semua" },
              { value: "kabupaten", label: "Kabupaten" },
              { value: "kota", label: "Kota" },
            ]}
            onChange={(value) => onAreaTypeChange(value as "all" | AreaType)}
            className="col-span-1 xl:w-auto xl:min-w-[7.5rem] xl:flex-1"
          />

          <div className="col-span-2 min-w-0 xl:col-span-1 xl:w-auto xl:min-w-[14rem] xl:flex-[1.3]">
            <RegionMultiSelect
              regions={dashboard.regions}
              selected={selectedCodes}
              onChange={onSelectedCodesChange}
            />
          </div>

          <button
            type="button"
            onClick={onReset}
            title="Reset filter"
            className="col-span-2 flex h-12 items-center justify-center gap-1.5 rounded-full border border-line-soft bg-white px-3 text-xs font-medium text-ink-soft transition-colors hover:text-teal xl:col-span-1 xl:w-12 xl:px-0 2xl:h-14 2xl:w-14"
          >
            <RotateCcw className="h-4 w-4" />
            <span className="xl:hidden">Reset</span>
          </button>
        </div>

        <div className="mt-4">
          <CompactKpis
            dashboard={dashboard}
            province={province}
            year={year}
            lens={lens}
            threshold={threshold}
          />
        </div>

        <div className="mt-6 flex flex-col gap-2 2xl:mt-8 2xl:gap-3">
          <div className="flex flex-wrap items-stretch gap-2 2xl:gap-3">
            <div
              className={cn("min-w-0", row1)}
              style={{ flex: "2 1 520px", minWidth: "320px" }}
            >
              <StuntingMap
                compact
                geo={geo}
                year={year}
                lens={lens}
                regions={dashboard.regions}
                records={allRecords}
                visibleCodes={visibleCodes}
                mode={mapMode}
                onModeChange={onMapModeChange}
                onSelectRegion={onSelectRegion}
                activeCode={activeCode}
                showFlags={false}
              />
            </div>
            <div
              className={cn("min-w-0", row1)}
              style={{ flex: "1 1 300px", minWidth: "270px" }}
            >
              <RankingChart
                compact
                records={filteredRecords}
                lens={lens}
                mode={mapMode}
                year={year}
                threshold={threshold}
                onSelectRegion={onSelectRegion}
                activeCode={activeCode}
                showFlags={false}
                regionName={regionName}
                onExpand={() => setExpanded("ranking")}
              />
            </div>
            <div
              className={cn("min-w-0", row1)}
              style={{ flex: "1.15 1 340px", minWidth: "290px" }}
            >
              <QuadrantChart
                compact
                records={filteredRecords}
                province={province}
                year={year}
                lens={lens}
                onSelectRegion={onSelectRegion}
                activeCode={activeCode}
                showFlags={false}
                regionName={regionName}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-stretch gap-2 2xl:gap-3">
            <div
              className={cn("min-w-0", row2)}
              style={{ flex: "1.35 1 400px", minWidth: "300px" }}
            >
              <TrendChart
                compact
                dashboard={dashboard}
                year={year}
                lens={lens}
                areaType={areaType}
                regions={dashboard.regions}
                selectedCodes={selectedCodes}
              />
            </div>
            <div
              className={cn("min-w-0", row2)}
              style={{ flex: "1.35 1 400px", minWidth: "300px" }}
            >
              <DeterminantScatter
                compact
                dashboard={dashboard}
                year={year}
                lens={lens}
                determinant={determinant}
                onDeterminantChange={onDeterminantChange}
                regions={dashboard.regions}
                visibleCodes={visibleCodes}
                onSelectRegion={onSelectRegion}
                activeCode={activeCode}
              />
            </div>
            <div
              className={cn("min-w-0", row2)}
              style={{ flex: "1 1 300px", minWidth: "270px" }}
            >
              <DataGapChart
                compact
                records={filteredRecords}
                province={province}
                year={year}
                onSelectRegion={onSelectRegion}
                activeCode={activeCode}
                regionName={regionName}
                onExpand={() => setExpanded("gap")}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-stretch gap-2 2xl:gap-3">
            <div
              className={cn("w-full min-w-0", row3)}
              style={{ flex: "1 1 100%" }}
            >
              <ProfileHeatmap
                compact
                dashboard={dashboard}
                year={year}
                lens={lens}
                visibleCodes={visibleCodes}
                onSelectRegion={onSelectRegion}
                activeCode={activeCode}
                onExpand={() => setExpanded("heatmap")}
              />
            </div>
            <div
              className={cn("w-full min-w-0", row3)}
              style={{ flex: "1 1 100%" }}
            >
              <AncStageChart
                compact
                dashboard={dashboard}
                year={year}
                visibleCodes={visibleCodes}
                onSelectRegion={onSelectRegion}
                activeCode={activeCode}
                onExpand={() => setExpanded("anc")}
              />
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-line-soft pt-3 text-xs text-muted">
          <span>Data survei + program · 27 daerah</span>
        </div>
      </div>

      {expanded ? (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-ink/40 p-2 backdrop-blur-sm sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-label="Tampilan chart diperbesar"
        >
          <button
            type="button"
            aria-label="Tutup tampilan diperbesar"
            className="absolute inset-0"
            onClick={() => setExpanded(null)}
          />
          <div className="relative flex h-[94vh] w-full max-w-[1800px] flex-col rounded-2xl bg-paper p-2 shadow-2xl">
            <div className="flex items-center justify-between px-1 pb-2">
              <p className="text-sm font-semibold text-ink">
                Perbesar chart · scroll untuk semua data
              </p>
              <button
                type="button"
                onClick={() => setExpanded(null)}
                aria-label="Tutup"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-line-soft bg-white text-muted hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="min-h-0 flex-1">
              {expanded === "ranking" ? (
                <RankingChart
                  compact
                  fullscreen
                  records={filteredRecords}
                  lens={lens}
                  mode={mapMode}
                  year={year}
                  threshold={threshold}
                  onSelectRegion={onSelectRegion}
                  activeCode={activeCode}
                  showFlags={false}
                  regionName={regionName}
                />
              ) : expanded === "gap" ? (
                <DataGapChart
                  compact
                  fullscreen
                  records={filteredRecords}
                  province={province}
                  year={year}
                  onSelectRegion={onSelectRegion}
                  activeCode={activeCode}
                  regionName={regionName}
                />
              ) : expanded === "heatmap" ? (
                <ProfileHeatmap
                  compact
                  fullscreen
                  dashboard={dashboard}
                  year={year}
                  lens={lens}
                  visibleCodes={visibleCodes}
                  onSelectRegion={onSelectRegion}
                  activeCode={activeCode}
                />
              ) : (
                <AncStageChart
                  compact
                  fullscreen
                  dashboard={dashboard}
                  year={year}
                  visibleCodes={visibleCodes}
                  onSelectRegion={onSelectRegion}
                  activeCode={activeCode}
                />
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
