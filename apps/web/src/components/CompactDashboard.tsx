import { useEffect, useMemo, useState } from "react";
import { BookOpen, RotateCcw, SlidersHorizontal, X } from "lucide-react";
import type {
  AreaType,
  Dashboard,
  DeterminantKey,
  GeoCollection,
  Insight,
  MapMode,
  StuntingRecord,
} from "../lib/types";
import type { DashboardSourceState } from "../lib/dashboardSource";
import {
  availableYears,
  previousSelectableYear,
  yearRecords,
} from "../lib/metrics";
import {
  insightMap,
  insightQuadrant,
  insightRanking,
  insightTrend,
  type RankingMetric,
} from "../lib/storytelling";
import { cn } from "../lib/cn";
import { FilterSelect } from "./FilterSelect";
import { RegionMultiSelect } from "./RegionMultiSelect";
import { CompactKpis } from "./CompactKpis";
import { StuntingMap } from "./StuntingMap";
import { RankingChart } from "./RankingChart";
import { QuadrantChart } from "./QuadrantChart";
import { TrendChart } from "./TrendChart";
import { DeterminantScatter } from "./DeterminantScatter";
import { ChangeChart } from "./ChangeChart";
import { ProfileHeatmap } from "./ProfileHeatmap";
import { CorrelationChart } from "./CorrelationChart";
import { DataSourcePill, GlossaryNote } from "./ui";

type ExpandedKey =
  | "map"
  | "ranking"
  | "quadrant"
  | "trend"
  | "scatter"
  | "change"
  | "heatmap"
  | "correlation";

const EXPANDED_TITLE: Record<ExpandedKey, string> = {
  map: "Peta sebaran stunting",
  ranking: "Peringkat wilayah",
  quadrant: "Prioritas penanganan",
  trend: "Tren stunting provinsi",
  scatter: "Faktor yang terkait stunting",
  change: "Perubahan prevalensi",
  heatmap: "Profil faktor risiko",
  correlation: "Korelasi dengan prevalensi stunting",
};

export function CompactDashboard({
  dashboard,
  geo,
  geoError,
  source,
  year,
  onYearChange,
  yearOptions,
  areaType,
  onAreaTypeChange,
  selectedCodes,
  onSelectedCodesChange,
  determinant,
  onDeterminantChange,
  mapMode,
  onMapModeChange,
  filteredRecords,
  visibleCodes,
  onSelectRegion,
  activeCode,
  onReset,
  onOpenReport,
  onRefresh,
}: {
  dashboard: Dashboard;
  geo: GeoCollection | null;
  geoError: boolean;
  source: DashboardSourceState;
  year: number;
  onYearChange: (year: number) => void;
  yearOptions: number[];
  areaType: "all" | AreaType;
  onAreaTypeChange: (areaType: "all" | AreaType) => void;
  selectedCodes: Set<string>;
  onSelectedCodesChange: (codes: Set<string>) => void;
  determinant: DeterminantKey;
  onDeterminantChange: (key: DeterminantKey) => void;
  mapMode: MapMode;
  onMapModeChange: (mode: MapMode) => void;
  filteredRecords: StuntingRecord[];
  visibleCodes: Set<string>;
  onSelectRegion: (code: string) => void;
  activeCode: string | null;
  onReset: () => void;
  onOpenReport: () => void;
  onRefresh: () => void;
}) {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [expanded, setExpanded] = useState<ExpandedKey | null>(null);
  const identity = dashboard.meta.identity;
  const years = availableYears(dashboard);
  const allRecords = useMemo(
    () => yearRecords(dashboard, year),
    [dashboard, year],
  );
  const previousYear = useMemo(
    () => previousSelectableYear(dashboard, year),
    [dashboard, year],
  );
  const previousRecords = useMemo(
    () => (previousYear === null ? [] : yearRecords(dashboard, previousYear)),
    [dashboard, previousYear],
  );

  const rankingMetric: RankingMetric =
    mapMode === "count"
      ? "count"
      : mapMode === "change"
        ? "change"
        : "prevalence";

  const insights = useMemo(() => {
    const trendInsights: Record<"prevalence" | "count", Insight> = {
      prevalence: insightTrend(
        dashboard,
        year,
        "prevalence",
        areaType,
        selectedCodes,
      ),
      count: insightTrend(dashboard, year, "count", areaType, selectedCodes),
    };
    return {
      map: insightMap(dashboard, year, mapMode, filteredRecords),
      ranking: insightRanking(dashboard, year, rankingMetric, filteredRecords),
      quadrant: insightQuadrant(dashboard, year, filteredRecords),
      trend: trendInsights,
    };
  }, [
    dashboard,
    year,
    mapMode,
    filteredRecords,
    rankingMetric,
    areaType,
    selectedCodes,
  ]);

  useEffect(() => {
    if (!expanded) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setExpanded(null);
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [expanded]);

  const handleSelectRegion = (code: string) => {
    if (expanded) setExpanded(null);
    onSelectRegion(code);
  };

  const row1 = "h-[396px] sm:h-[406px] xl:h-[412px] 2xl:h-[500px]";
  const row2 = "h-[385px] sm:h-[390px] xl:h-[398px] 2xl:h-[485px]";
  const row3 = "h-[420px] sm:h-[430px] xl:h-[438px] 2xl:h-[515px]";

  return (
    <div className="min-h-screen bg-paper-deep px-3 py-4 sm:px-5 sm:py-6 2xl:px-8 2xl:py-8">
      <div className="mx-auto w-full max-w-[2000px] rounded-[24px] bg-paper p-4 shadow-[0_24px_70px_-45px_rgba(24,44,43,0.4)] sm:p-7 2xl:p-10">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-teal">
              Mata Kuliah {identity.course} · {identity.group}
            </p>
            <h1 className="max-w-[54rem] text-[22px] font-bold leading-[1.15] tracking-[-0.015em] text-ink sm:text-[26px] 2xl:text-[32px]">
              Dashboard Peta Risiko Stunting Jawa Barat
            </h1>
            <p className="mt-2 text-xs font-medium text-ink-soft sm:text-sm 2xl:text-[15px]">
              {identity.group}: {identity.members.join(" · ")}
            </p>
            <p className="mt-0.5 text-[11px] text-muted sm:text-xs">
              Dosen Pengampu: {identity.lecturer}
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
          <div className="relative col-span-1 min-w-0 xl:w-auto xl:min-w-[7rem] xl:flex-1">
            <FilterSelect
              label="Tahun"
              value={String(year)}
              display={String(year)}
              options={yearOptions.map((option) => ({
                value: String(option),
                label: String(option),
                disabled: !years.includes(option),
              }))}
              onChange={(value) => onYearChange(Number(value))}
            />
          </div>
          <FilterSelect
            label="Tipe wilayah"
            value={areaType}
            display={
              areaType === "all"
                ? "Semua tipe"
                : areaType === "kabupaten"
                  ? "Kabupaten"
                  : "Kota"
            }
            options={[
              { value: "all", label: "Semua tipe" },
              { value: "kabupaten", label: "Kabupaten" },
              { value: "kota", label: "Kota" },
            ]}
            onChange={(value) => onAreaTypeChange(value as "all" | AreaType)}
            className="col-span-1 xl:w-auto xl:min-w-[8.5rem] xl:flex-1"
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
            year={year}
            areaType={areaType}
            selectedCodes={selectedCodes}
          />
        </div>

        {geoError ? (
          <p className="mt-3 rounded-xl border border-amber/25 bg-amber-soft/30 px-3 py-2 text-[10px] text-amber">
            Peta tidak dapat dimuat. Gunakan peringkat, kuadran, tabel, dan
            profil wilayah.
          </p>
        ) : null}

        <div className="mt-5 flex flex-col gap-2.5 2xl:mt-7 2xl:gap-3">
          <div className="flex flex-wrap items-stretch gap-2 2xl:gap-3">
            <div
              className={cn("min-w-0", row1)}
              style={{ flex: "2 1 520px", minWidth: "320px" }}
            >
              <StuntingMap
                geo={geo}
                year={year}
                previousYear={previousYear}
                previousRecords={previousRecords}
                regions={dashboard.regions}
                records={allRecords}
                visibleCodes={visibleCodes}
                mode={mapMode}
                onModeChange={onMapModeChange}
                onSelectRegion={handleSelectRegion}
                activeCode={activeCode}
                insight={insights.map}
                compact
                onExpand={() => setExpanded("map")}
              />
            </div>
            <div
              className={cn("min-w-0", row1)}
              style={{ flex: "1 1 300px", minWidth: "270px" }}
            >
              <RankingChart
                records={filteredRecords}
                regions={dashboard.regions}
                year={year}
                previousYear={previousYear}
                allRecords={dashboard.records}
                metric={rankingMetric}
                onSelectRegion={handleSelectRegion}
                activeCode={activeCode}
                insight={insights.ranking}
                compact
                onExpand={() => setExpanded("ranking")}
              />
            </div>
            <div
              className={cn("min-w-0", row1)}
              style={{ flex: "1.15 1 340px", minWidth: "290px" }}
            >
              <QuadrantChart
                records={filteredRecords}
                allRecords={allRecords}
                regions={dashboard.regions}
                year={year}
                onSelectRegion={handleSelectRegion}
                activeCode={activeCode}
                insight={insights.quadrant}
                compact
                onExpand={() => setExpanded("quadrant")}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-stretch gap-2 2xl:gap-3">
            <div
              className={cn("min-w-0", row2)}
              style={{ flex: "1.3 1 400px", minWidth: "300px" }}
            >
              <TrendChart
                dashboard={dashboard}
                year={year}
                onYearChange={onYearChange}
                areaType={areaType}
                selectedCodes={selectedCodes}
                regions={dashboard.regions}
                insights={insights.trend}
                compact
                onExpand={() => setExpanded("trend")}
              />
            </div>
            <div
              className={cn("min-w-0", row2)}
              style={{ flex: "1.3 1 400px", minWidth: "300px" }}
            >
              <DeterminantScatter
                dashboard={dashboard}
                year={year}
                determinant={determinant}
                onDeterminantChange={onDeterminantChange}
                regions={dashboard.regions}
                areaType={areaType}
                selectedCodes={selectedCodes}
                onSelectRegion={handleSelectRegion}
                activeCode={activeCode}
                compact
                onExpand={() => setExpanded("scatter")}
              />
            </div>
            <div
              className={cn("min-w-0", row2)}
              style={{ flex: "1 1 300px", minWidth: "280px" }}
            >
              <ChangeChart
                dashboard={dashboard}
                year={year}
                areaType={areaType}
                selectedCodes={selectedCodes}
                regions={dashboard.regions}
                compact
                onExpand={() => setExpanded("change")}
                onSelectRegion={handleSelectRegion}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-stretch gap-2 2xl:gap-3">
            <div
              className={cn("min-w-0", row3)}
              style={{ flex: "1.25 1 480px", minWidth: "320px" }}
            >
              <ProfileHeatmap
                dashboard={dashboard}
                year={year}
                regions={dashboard.regions}
                visibleCodes={visibleCodes}
                onSelectRegion={handleSelectRegion}
                activeCode={activeCode}
                compact
                onExpand={() => setExpanded("heatmap")}
              />
            </div>
            <div
              className={cn("min-w-0", row3)}
              style={{ flex: "1 1 400px", minWidth: "300px" }}
            >
              <CorrelationChart
                dashboard={dashboard}
                compact
                onExpand={() => setExpanded("correlation")}
              />
            </div>
          </div>
        </div>

        <GlossaryNote className="mt-4 border-t border-line-soft pt-3" />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-line-soft pt-3 text-[10.5px] text-muted">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>12 dataset · 27 kab/kota · panel utama 2019–2024</span>
            <button
              type="button"
              onClick={onOpenReport}
              className="font-semibold text-teal hover:underline"
            >
              Baca metodologi &amp; kualitas data →
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRefresh}
              className="font-medium text-ink-soft hover:text-teal hover:underline"
            >
              Muat ulang data
            </button>
            <DataSourcePill source={source} />
          </div>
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
          <div className="relative flex h-[94vh] w-full max-w-[1700px] flex-col rounded-2xl bg-paper p-2 shadow-2xl">
            <div className="flex items-center justify-between px-1 pb-2">
              <p className="text-sm font-semibold text-ink">
                Perbesar chart · {EXPANDED_TITLE[expanded]}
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
              <div className="h-full min-h-0">
                {expanded === "map" ? (
                  <StuntingMap
                    geo={geo}
                    year={year}
                    previousYear={previousYear}
                    previousRecords={previousRecords}
                    regions={dashboard.regions}
                    records={allRecords}
                    visibleCodes={visibleCodes}
                    mode={mapMode}
                    onModeChange={onMapModeChange}
                    onSelectRegion={handleSelectRegion}
                    activeCode={activeCode}
                    insight={insights.map}
                    compact
                    fullscreen
                  />
                ) : expanded === "ranking" ? (
                  <RankingChart
                    records={filteredRecords}
                    regions={dashboard.regions}
                    year={year}
                    previousYear={previousYear}
                    allRecords={dashboard.records}
                    metric={rankingMetric}
                    onSelectRegion={handleSelectRegion}
                    activeCode={activeCode}
                    insight={insights.ranking}
                    compact
                    fullscreen
                  />
                ) : expanded === "quadrant" ? (
                  <QuadrantChart
                    records={filteredRecords}
                    allRecords={allRecords}
                    regions={dashboard.regions}
                    year={year}
                    onSelectRegion={handleSelectRegion}
                    activeCode={activeCode}
                    insight={insights.quadrant}
                    compact
                    fullscreen
                  />
                ) : expanded === "trend" ? (
                  <TrendChart
                    dashboard={dashboard}
                    year={year}
                    onYearChange={onYearChange}
                    areaType={areaType}
                    selectedCodes={selectedCodes}
                    regions={dashboard.regions}
                    insights={insights.trend}
                    compact
                    fullscreen
                  />
                ) : expanded === "scatter" ? (
                  <DeterminantScatter
                    dashboard={dashboard}
                    year={year}
                    determinant={determinant}
                    onDeterminantChange={onDeterminantChange}
                    regions={dashboard.regions}
                    areaType={areaType}
                    selectedCodes={selectedCodes}
                    onSelectRegion={handleSelectRegion}
                    activeCode={activeCode}
                    compact
                    fullscreen
                  />
                ) : expanded === "change" ? (
                  <ChangeChart
                    dashboard={dashboard}
                    year={year}
                    areaType={areaType}
                    selectedCodes={selectedCodes}
                    regions={dashboard.regions}
                    compact
                    fullscreen
                    onSelectRegion={handleSelectRegion}
                  />
                ) : expanded === "heatmap" ? (
                  <ProfileHeatmap
                    dashboard={dashboard}
                    year={year}
                    regions={dashboard.regions}
                    visibleCodes={visibleCodes}
                    onSelectRegion={handleSelectRegion}
                    activeCode={activeCode}
                    compact
                    fullscreen
                  />
                ) : (
                  <CorrelationChart dashboard={dashboard} compact fullscreen />
                )}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
