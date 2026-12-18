import { useMemo } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Database,
  LayoutDashboard,
  Map as MapIcon,
  MapPinned,
  ShieldCheck,
} from "lucide-react";
import type {
  Dashboard,
  GeoCollection,
  MapMode,
  AreaType,
  DeterminantKey,
  Insight,
  StuntingRecord,
} from "../lib/types";
import type { DashboardSourceState } from "../lib/dashboardSource";
import {
  availableYears,
  filterRecords,
  formatFieldValue,
  previousSelectableYear,
  yearRecords,
} from "../lib/metrics";
import {
  insightMap,
  insightQuadrant,
  insightRanking,
  insightTrend,
  overviewFacts,
  type RankingMetric,
} from "../lib/storytelling";
import { fmtDate as formatDate } from "../lib/format";
import { FilterSelect } from "./FilterSelect";
import { RegionMultiSelect } from "./RegionMultiSelect";
import { Badge, DataSourcePill, Section, EmptyState, GlossaryNote } from "./ui";
import { CompactKpis } from "./CompactKpis";
import { StuntingMap } from "./StuntingMap";
import { RankingChart } from "./RankingChart";
import { QuadrantChart } from "./QuadrantChart";
import { TrendChart } from "./TrendChart";
import { DeterminantScatter } from "./DeterminantScatter";
import { ChangeChart } from "./ChangeChart";
import { ProfileHeatmap } from "./ProfileHeatmap";
import { CorrelationChart } from "./CorrelationChart";
import { QualityPanel } from "./QualityPanel";
import { Methodology } from "./Methodology";
import { DataTable } from "./DataTable";

const NAV = [
  { href: "#ringkasan", label: "Ringkasan" },
  { href: "#prioritas", label: "Prioritas" },
  { href: "#tren", label: "Tren" },
  { href: "#determinan", label: "Determinan" },
  { href: "#kualitas", label: "Kualitas data" },
  { href: "#metodologi", label: "Metodologi" },
];

function FactCard({
  fact,
}: {
  fact: { title: string; body: string; tone: string };
}) {
  const tone =
    fact.tone === "warning"
      ? "border-amber/25 bg-amber-soft/25"
      : fact.tone === "positive"
        ? "border-teal/20 bg-teal-soft/25"
        : fact.tone === "critical"
          ? "border-coral/25 bg-coral-soft/25"
          : "border-line-soft bg-white/35";
  return (
    <div className={`rounded-xl border p-3 ${tone}`}>
      <p className="text-[9px] font-bold uppercase tracking-[0.13em] text-muted">
        {fact.title}
      </p>
      <p className="mt-1.5 text-[10.5px] leading-relaxed text-ink-soft">
        {fact.body}
      </p>
    </div>
  );
}

function YearNote({ year, dashboard }: { year: number; dashboard: Dashboard }) {
  const note = dashboard.quality.yearNotes.find((entry) => entry.year === year);
  if (!note) return null;
  return (
    <div className="mt-4 flex flex-col gap-2 rounded-xl border border-amber/25 bg-amber-soft/30 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-2">
        <AlertTriangle
          className="mt-0.5 h-4 w-4 shrink-0 text-amber"
          aria-hidden="true"
        />
        <p className="text-[10.5px] leading-relaxed text-ink-soft">
          <span className="font-bold text-ink">
            {year} · {note.title}.
          </span>{" "}
          {note.body}
        </p>
      </div>
      <a
        href="#metodologi"
        className="inline-flex shrink-0 items-center gap-1 text-[9.5px] font-semibold text-amber hover:underline"
      >
        Baca catatan <ArrowRight className="h-3 w-3" />
      </a>
    </div>
  );
}

export function ReportView({
  dashboard,
  geo,
  geoError,
  source,
  year,
  onYearChange,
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
  onCompact,
  onRefresh,
}: {
  dashboard: Dashboard;
  geo: GeoCollection | null;
  geoError: boolean;
  source: DashboardSourceState;
  year: number;
  onYearChange: (year: number) => void;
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
  onCompact: () => void;
  onRefresh: () => void;
}) {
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
      facts: overviewFacts(dashboard, year, areaType, selectedCodes),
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

  const sourceBadge = (
    <div className="flex flex-wrap items-center gap-1.5">
      <Badge>{year}</Badge>
      <Badge tone="neutral">{filteredRecords.length} wilayah</Badge>
      <Badge tone="sage">
        {mapMode === "count"
          ? "beban"
          : mapMode === "priority"
            ? "prioritas"
            : mapMode === "change"
              ? "perubahan"
              : "prevalensi"}
      </Badge>
    </div>
  );

  return (
    <>
      <header className="mx-auto max-w-[1440px] px-4 pt-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between border-b border-line pb-4">
          <a href="#ringkasan" className="group flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-ink text-paper">
              <MapPinned className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="leading-tight">
              <span className="block text-[11px] font-bold uppercase tracking-[0.16em] text-ink">
                Peta Risiko
              </span>
              <span className="block text-[10px] font-medium text-muted">
                Stunting Jawa Barat
              </span>
            </span>
          </a>

          <nav
            className="hidden items-center gap-5 lg:flex"
            aria-label="Navigasi bagian"
          >
            {NAV.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="text-[11px] font-semibold text-ink-soft transition-colors hover:text-teal"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onCompact}
              className="inline-flex items-center gap-1 rounded-full border border-teal/20 bg-teal-soft/50 px-2.5 py-1 text-[10px] font-semibold text-teal transition-colors hover:bg-teal-soft"
            >
              <LayoutDashboard className="h-3 w-3" aria-hidden="true" />
              Tampilan ringkas
            </button>
            <a
              href="#metodologi"
              className="inline-flex items-center gap-1.5 rounded-full border border-amber/25 bg-amber-soft/60 px-2.5 py-1 text-[10px] font-semibold text-amber transition-colors hover:bg-amber-soft"
            >
              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
              Catatan data
            </a>
          </div>
        </div>

        <div className="grid gap-8 py-9 lg:grid-cols-[1.55fr_0.45fr] lg:items-end lg:py-12">
          <div>
            <p className="eyebrow mb-3">
              Tugas Visualisasi Data (2026) - Kelompok 4
            </p>
            <h1 className="max-w-4xl font-display text-[2.6rem] font-bold leading-[0.98] tracking-[-0.035em] text-ink sm:text-6xl lg:text-[4.6rem]">
              Peta <span className="italic text-teal">Risiko</span> Stunting
              <span className="block text-ink/85">Jawa Barat</span>
            </h1>
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <Badge tone="teal">
                <Database className="h-3 w-3" aria-hidden="true" />
                12 dataset
              </Badge>
              <Badge>2019–2024</Badge>
              <Badge>27 wilayah</Badge>
              <Badge tone="amber">2025 terpisah</Badge>
            </div>
          </div>

          <aside className="card p-4 sm:p-5">
            <p className="eyebrow mb-3">Cara membaca</p>
            <div className="space-y-3">
              {[
                {
                  title: "Prevalensi ≠ beban",
                  body: "Persentase tinggi belum tentu jumlah kasus besar. Prioritas berubah saat keduanya dipetakan.",
                },
                {
                  title: "Asosiasi ≠ sebab",
                  body: "Hanya 27 wilayah per tahun. Korelasi dipakai untuk memilih pertanyaan, bukan membuktikan sebab-akibat.",
                },
                {
                  title: "2025 ≠ tren utama",
                  body: "Prevalensi 2025 belum tersedia dan beberapa indikator di-flag; tahun 2025 dibaca terpisah.",
                },
              ].map((item, index) => (
                <div key={item.title} className="flex gap-2.5">
                  <span className="tnum mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-line bg-white/60 text-[10px] font-bold text-teal">
                    {index + 1}
                  </span>
                  <div>
                    <p className="text-[11px] font-bold text-ink">
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-[10.5px] leading-relaxed text-muted">
                      {item.body}
                    </p>
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-4 flex flex-wrap items-center gap-2 border-t border-line-soft pt-2 text-[9.5px] leading-relaxed text-muted">
              <span>Snapshot {formatDate(dashboard.meta.generatedAt)}</span>
              <DataSourcePill source={source} />
              <button
                type="button"
                onClick={onRefresh}
                className="font-semibold text-teal hover:underline"
              >
                Muat ulang
              </button>
            </p>
          </aside>
        </div>
      </header>

      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-white/65 p-3">
          <FilterSelect
            label="Tahun"
            value={String(year)}
            display={String(year)}
            options={dashboard.meta.selectableYears.map((option) => ({
              value: String(option),
              label: String(option),
            }))}
            onChange={(value) => onYearChange(Number(value))}
            className="w-[7.5rem] flex-1 sm:flex-none"
          />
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
            className="w-[9.5rem] flex-1 sm:flex-none"
          />
          <div className="min-w-[14rem] flex-[1.3]">
            <RegionMultiSelect
              regions={dashboard.regions}
              selected={selectedCodes}
              onChange={onSelectedCodesChange}
            />
          </div>
          <button
            type="button"
            onClick={onReset}
            className="ml-auto inline-flex h-12 items-center gap-1.5 rounded-full border border-line-soft bg-white px-4 text-xs font-medium text-ink-soft transition-colors hover:text-teal"
          >
            Reset filter
          </button>
        </div>
      </div>

      <main className="mx-auto max-w-[1440px] px-4 pb-16 sm:px-6 lg:px-8">
        <YearNote year={year} dashboard={dashboard} />

        <Section
          id="ringkasan"
          kicker="01 · Ringkasan"
          title="Di mana risiko menumpuk?"
          description="Prevalensi stunting, beban absolut, dan daerah prioritas pada tahun terpilih. Semua angka provinsi adalah median atau total 27 kab/kota dan tidak terbobot."
          aside={sourceBadge}
          className="mt-8"
        >
          <CompactKpis
            dashboard={dashboard}
            year={year}
            areaType={areaType}
            selectedCodes={selectedCodes}
          />
          <div className="mt-4 grid gap-4 xl:grid-cols-[1.55fr_0.85fr]">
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
              onSelectRegion={onSelectRegion}
              activeCode={activeCode}
              insight={insights.map}
            />
            <RankingChart
              records={filteredRecords}
              regions={dashboard.regions}
              year={year}
              previousYear={previousYear}
              allRecords={dashboard.records}
              metric={rankingMetric}
              onSelectRegion={onSelectRegion}
              activeCode={activeCode}
              insight={insights.ranking}
            />
          </div>
          {geoError ? (
            <p className="mt-2 flex items-center gap-1.5 text-[10px] text-amber">
              <AlertTriangle className="h-3.5 w-3.5" /> Peta tidak dapat dimuat.
              Gunakan peringkat, tabel, dan profil wilayah.
            </p>
          ) : null}
          <div className="mt-3 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
            {insights.facts.map((fact) => (
              <FactCard key={fact.title} fact={fact} />
            ))}
          </div>
        </Section>

        <Section
          id="prioritas"
          kicker="02 · Prioritas"
          title="Prevalensi tinggi, beban besar, atau keduanya?"
          description="Wilayah dengan persentase tinggi belum tentu memiliki jumlah kasus terbesar. Kuadran memisahkan dua dimensi yang sering tercampur dalam satu peringkat; grafik perubahan menunjukkan siapa yang naik atau turun."
          aside={
            <Badge tone="coral">
              <MapIcon className="h-3 w-3" /> {year}
            </Badge>
          }
        >
          <div className="grid gap-4 xl:grid-cols-2">
            <QuadrantChart
              records={filteredRecords}
              allRecords={allRecords}
              regions={dashboard.regions}
              year={year}
              onSelectRegion={onSelectRegion}
              activeCode={activeCode}
              insight={insights.quadrant}
            />
            <ChangeChart
              dashboard={dashboard}
              year={year}
              areaType={areaType}
              selectedCodes={selectedCodes}
              regions={dashboard.regions}
              onSelectRegion={onSelectRegion}
            />
          </div>
        </Section>

        <Section
          id="tren"
          kicker="03 · Tren"
          title="Apakah angka bergerak, atau sumbernya berubah?"
          description="Persentase dan jumlah dibaca sebagai dua metrik berbeda. Tahun 2025 belum memiliki prevalensi dan beberapa indikatornya di-flag, sehingga tidak dicampur ke tren utama 2019–2024."
          aside={sourceBadge}
        >
          <TrendChart
            dashboard={dashboard}
            year={year}
            onYearChange={onYearChange}
            areaType={areaType}
            selectedCodes={selectedCodes}
            regions={dashboard.regions}
            insights={insights.trend}
          />
        </Section>

        <Section
          id="determinan"
          kicker="04 · Determinan"
          title="Faktor mana yang bergerak bersama stunting?"
          description="BBLR, BB/U, ASI eksklusif, IMD, sanitasi, diare, rasio posyandu, dan tenaga gizi diuji sebagai asosiasi tingkat wilayah. Korelasi dipakai untuk memilih pertanyaan, bukan membuktikan sebab."
          aside={<Badge tone="sage">asosiasi tingkat wilayah</Badge>}
        >
          <div className="grid gap-4">
            <div className="grid gap-4 xl:grid-cols-2">
              <DeterminantScatter
                dashboard={dashboard}
                year={year}
                determinant={determinant}
                onDeterminantChange={onDeterminantChange}
                regions={dashboard.regions}
                areaType={areaType}
                selectedCodes={selectedCodes}
                onSelectRegion={onSelectRegion}
                activeCode={activeCode}
              />
              <CorrelationChart dashboard={dashboard} />
            </div>
            <ProfileHeatmap
              dashboard={dashboard}
              year={year}
              regions={dashboard.regions}
              visibleCodes={visibleCodes}
              onSelectRegion={onSelectRegion}
              activeCode={activeCode}
            />
            <GlossaryNote className="rounded-xl border border-line-soft bg-white/55 px-3.5 py-2.5" />
          </div>
        </Section>

        <Section
          id="kualitas"
          kicker="05 · Kualitas data"
          title="Seberapa lengkap datanya, dan apa yang terjadi pada 2025?"
          description="Cakupan nilai valid per indikator dan tahun, diikuti ringkasan 2025 yang dipisahkan dari panel utama. Nilai yang di-flag tidak dihitung sebagai cakupan valid."
          aside={<Badge tone="amber">122 baris flag</Badge>}
        >
          <QualityPanel dashboard={dashboard} year={year} />
        </Section>

        <Section
          id="metodologi"
          kicker="06 · Metodologi"
          title="Apa yang bisa dan tidak bisa disimpulkan?"
          description="Sumber data, definisi, formula agregasi, pembersihan, keterbatasan, dan atribusi. Baca bagian ini sebelum mengutip angka untuk kebijakan."
          aside={
            <Badge tone="teal">
              <ShieldCheck className="h-3 w-3" /> transparan
            </Badge>
          }
        >
          <Methodology dashboard={dashboard} />
          <div className="mt-4">
            {filteredRecords.length ? (
              <DataTable
                dashboard={dashboard}
                records={filteredRecords}
                year={year}
                onSelectRegion={onSelectRegion}
                activeCode={activeCode}
              />
            ) : (
              <EmptyState
                title="Tidak ada wilayah pada filter ini"
                body="Pilih minimal satu kabupaten/kota untuk menampilkan tabel indikator."
              />
            )}
          </div>
        </Section>
      </main>

      <footer className="border-t border-line bg-paper-deep/35">
        <div className="mx-auto grid max-w-[1440px] gap-6 px-4 py-8 sm:px-6 lg:grid-cols-[1.2fr_0.8fr] lg:px-8">
          <div>
            <p className="font-display text-lg font-semibold tracking-[-0.02em] text-ink">
              Peta Risiko Stunting Jawa Barat
            </p>
            <p className="mt-1 max-w-xl text-[10px] leading-relaxed text-muted">
              Dashboard eksploratif untuk prevalensi stunting, beban terdata,
              determinan, dan kualitas data 27 kabupaten/kota. Angka agregat;
              bukan diagnosis individual dan bukan pengganti verifikasi metadata
              resmi.
            </p>
            <p className="mt-2 text-[10px] font-semibold text-ink-soft">
              Tugas Visualisasi Data (2026) - kelomppok 4
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Badge tone="teal">
                <ShieldCheck className="h-3 w-3" /> 27 wilayah
              </Badge>
              <Badge>12 dataset</Badge>
              <Badge tone="amber">2025 terpisah</Badge>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4 text-[10px]">
            <div>
              <p className="mb-1.5 font-bold uppercase tracking-[0.12em] text-muted">
                Sumber
              </p>
              <a
                href="https://opendata.jabarprov.go.id/"
                target="_blank"
                rel="noreferrer"
                className="block text-ink-soft hover:text-teal hover:underline"
              >
                Open Data Jawa Barat
              </a>
              <a
                href="https://www.geoboundaries.org/"
                target="_blank"
                rel="noreferrer"
                className="mt-1 block text-ink-soft hover:text-teal hover:underline"
              >
                geoBoundaries (batas wilayah)
              </a>
            </div>
            <div>
              <p className="mb-1.5 font-bold uppercase tracking-[0.12em] text-muted">
                Baca
              </p>
              <a
                href="#metodologi"
                className="block text-ink-soft hover:text-teal hover:underline"
              >
                Metodologi
              </a>
              <a
                href="#kualitas"
                className="mt-1 block text-ink-soft hover:text-teal hover:underline"
              >
                Kualitas data
              </a>
              <button
                type="button"
                onClick={onCompact}
                className="mt-1 flex items-center gap-1 text-left text-ink-soft hover:text-teal hover:underline"
              >
                <BookOpen className="h-3 w-3" /> Tampilan ringkas
              </button>
            </div>
          </div>
        </div>
        <div className="border-t border-line-soft px-4 py-3 text-center text-[9px] text-muted sm:px-6 lg:px-8">
          Data indikator: Open Data Jawa Barat · Batas wilayah: geoBoundaries
          gbOpen IDN ADM2 (BPS/WFP/OCHA, CC BY 3.0 IGO) · Korelasi bukan
          kausalitas.
        </div>
      </footer>
    </>
  );
}
