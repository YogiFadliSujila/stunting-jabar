import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle, ArrowRight, Database, Map, ShieldCheck } from 'lucide-react'
import type {
  AreaType,
  Dashboard,
  DeterminantKey,
  GeoCollection,
  Lens,
  MapMode,
} from './lib/types'
import {
  availableYears,
  DETERMINANT_GROUPS,
  filterRecords,
  getProvinceYear,
  lensLabel,
  thresholdValue,
  yearRecords,
} from './lib/metrics'
import { useDashboardData } from './lib/useDashboardData'
import { overviewFacts } from './lib/insights'
import { Header } from './components/Header'
import { CompactDashboard } from './components/CompactDashboard'
import { FilterBar } from './components/FilterBar'
import { KpiCards } from './components/KpiCards'
import { StuntingMap } from './components/StuntingMap'
import { RankingChart } from './components/RankingChart'
import { QuadrantChart } from './components/QuadrantChart'
import { TrendChart } from './components/TrendChart'
import { DataGapChart } from './components/DataGapChart'
import { DeterminantScatter } from './components/DeterminantScatter'
import { ProfileHeatmap } from './components/ProfileHeatmap'
import { AncStageChart } from './components/AncStageChart'
import { Methodology } from './components/Methodology'
import { DataTable } from './components/DataTable'
import { RegionDrawer } from './components/RegionDrawer'
import { Badge, Section } from './components/ui'

function YearNote({ year, dashboard }: { year: number; dashboard: Dashboard }) {
  const note = dashboard.quality.yearNotes.find((entry) => entry.year === year)
  if (!note) return null
  return (
    <div className="mt-4 flex flex-col gap-2 rounded-xl border border-amber/25 bg-amber-soft/30 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-2">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber" aria-hidden="true" />
        <p className="text-[10.5px] leading-relaxed text-ink-soft">
          <span className="font-bold text-ink">{note.title}.</span> {note.body}
        </p>
      </div>
      <a
        href="#metodologi"
        className="inline-flex shrink-0 items-center gap-1 text-[9.5px] font-semibold text-amber hover:underline"
      >
        Baca catatan <ArrowRight className="h-3 w-3" />
      </a>
    </div>
  )
}

function FactCard({ fact }: { fact: ReturnType<typeof overviewFacts>[number] }) {
  const tone =
    fact.tone === 'warning'
      ? 'border-amber/25 bg-amber-soft/25'
      : fact.tone === 'positive'
        ? 'border-teal/20 bg-teal-soft/25'
        : 'border-line-soft bg-white/35'
  return (
    <div className={`rounded-xl border p-3 ${tone}`}>
      <p className="text-[9px] font-bold uppercase tracking-[0.13em] text-muted">{fact.title}</p>
      <p className="mt-1.5 text-[11px] leading-relaxed text-ink-soft">{fact.body}</p>
    </div>
  )
}

function Footer() {
  return (
    <footer className="border-t border-line bg-paper-deep/35">
      <div className="mx-auto grid max-w-[1440px] gap-6 px-4 py-8 sm:px-6 lg:grid-cols-[1.2fr_0.8fr] lg:px-8">
        <div>
          <p className="font-display text-lg font-semibold tracking-[-0.02em] text-ink">Peta Risiko Stunting Jawa Barat</p>
          <p className="mt-1 max-w-xl text-[10px] leading-relaxed text-muted">
            Dashboard eksploratif untuk prevalensi survei, beban terdata, dan determinan hulu–hilir. Angka agregat
            kabupaten/kota; bukan diagnosis individual dan bukan pengganti verifikasi metadata resmi.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Badge tone="teal">
              <ShieldCheck className="h-3 w-3" /> 27 wilayah
            </Badge>
            <Badge>16 dataset</Badge>
            <Badge tone="amber">2 lensa data</Badge>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4 text-[10px]">
          <div>
            <p className="mb-1.5 font-bold uppercase tracking-[0.12em] text-muted">Sumber</p>
            <a
              href="https://opendata.jabarprov.go.id/"
              target="_blank"
              rel="noreferrer"
              className="block text-ink-soft hover:text-teal hover:underline"
            >
              Open Data Jawa Barat
            </a>
            <a
              href="https://tanahair.indonesia.go.id/"
              target="_blank"
              rel="noreferrer"
              className="mt-1 block text-ink-soft hover:text-teal hover:underline"
            >
              BIG — batas wilayah
            </a>
          </div>
          <div>
            <p className="mb-1.5 font-bold uppercase tracking-[0.12em] text-muted">Baca</p>
            <a href="#metodologi" className="block text-ink-soft hover:text-teal hover:underline">
              Metodologi
            </a>
            <a href="#ringkasan" className="mt-1 block text-ink-soft hover:text-teal hover:underline">
              Kembali ke ringkasan
            </a>
          </div>
        </div>
      </div>
      <div className="border-t border-line-soft px-4 py-3 text-center text-[9px] text-muted sm:px-6 lg:px-8">
        Diolah dari data publik · jangan membandingkan level SSGI/SKI dan e-PPGBM sebagai satu seri.
      </div>
    </footer>
  )
}

export default function App() {
  const { dashboard, source } = useDashboardData()
  const [lens, setLens] = useState<Lens>(dashboard.meta.defaultLens)
  const [year, setYear] = useState(dashboard.meta.defaultYear)
  const [areaType, setAreaType] = useState<'all' | AreaType>('all')
  const [selectedCodes, setSelectedCodes] = useState<Set<string>>(
    () => new Set(dashboard.regions.map((region) => region.code)),
  )
  const regionCodesRef = useRef<Set<string>>(new Set(dashboard.regions.map((region) => region.code)))
  const [determinant, setDeterminant] = useState<DeterminantKey>(dashboard.meta.defaultDeterminant)
  const [mapMode, setMapMode] = useState<MapMode>('prevalence')
  const [selectedRegion, setSelectedRegion] = useState<string | null>(null)
  const [geo, setGeo] = useState<GeoCollection | null>(null)
  const [geoError, setGeoError] = useState(false)
  const [view, setView] = useState<'compact' | 'report'>('compact')

  useEffect(() => {
    let alive = true
    fetch(`${import.meta.env.BASE_URL}geo/jabar-kabkota.geojson`)
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        return response.json() as Promise<GeoCollection>
      })
      .then((collection) => {
        if (alive) setGeo(collection)
      })
      .catch(() => {
        if (alive) setGeoError(true)
      })
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [view])

  // Saat data Supabase masuk, pertahankan pilihan pengguna yang masih valid.
  useEffect(() => {
    const codes = new Set(dashboard.regions.map((region) => region.code))
    const previousCodes = regionCodesRef.current
    const hadAllSelected =
      previousCodes.size > 0 &&
      selectedCodes.size === previousCodes.size &&
      [...previousCodes].every((code) => selectedCodes.has(code))
    setSelectedCodes((previous) => {
      if (hadAllSelected) return new Set(codes)
      if (previous.size === 0) return previous
      const next = new Set([...previous].filter((code) => codes.has(code)))
      return next.size === previous.size ? previous : next
    })
    regionCodesRef.current = codes
    setSelectedRegion((previous) => (previous && !codes.has(previous) ? null : previous))

    const determinantKeys = new Set(DETERMINANT_GROUPS.flatMap((group) => group.keys))
    setDeterminant((previous) => (determinantKeys.has(previous) ? previous : dashboard.meta.defaultDeterminant))

    const years = availableYears(dashboard, lens)
    if (!years.length) {
      setLens(dashboard.meta.defaultLens)
      return
    }
    setYear((previous) => {
      if (years.includes(previous)) return previous
      return years.includes(dashboard.meta.defaultYear)
        ? dashboard.meta.defaultYear
        : (years[years.length - 1] ?? dashboard.meta.defaultYear)
    })
  }, [dashboard, lens])

  const lensYears = useMemo(() => availableYears(dashboard, lens), [dashboard, lens])
  const province = useMemo(
    () => getProvinceYear(dashboard, year) ?? dashboard.province.find((row) => row.year === 2023) ?? dashboard.province[0],
    [dashboard, year],
  )
  const allRecords = useMemo(() => yearRecords(dashboard, year), [dashboard, year])
  const filteredRecords = useMemo(
    () => filterRecords(dashboard, year, areaType, selectedCodes),
    [dashboard, year, areaType, selectedCodes],
  )
  const visibleCodes = useMemo(() => new Set(filteredRecords.map((record) => record.code)), [filteredRecords])
  const threshold = thresholdValue('who20', province, lens)
  const facts = useMemo(
    () => overviewFacts(dashboard, year, lens, filteredRecords),
    [dashboard, year, lens, filteredRecords],
  )

  const regionName = useCallback(
    (code: string) => dashboard.regions.find((region) => region.code === code)?.shortName ?? code,
    [dashboard.regions],
  )
  const handleSelectRegion = useCallback((code: string) => setSelectedRegion(code), [])
  const handleCloseRegion = useCallback(() => setSelectedRegion(null), [])

  const handleLensChange = (next: Lens) => {
    setLens(next)
    const nextYears = availableYears(dashboard, next)
    if (!nextYears.includes(year)) {
      setYear(
        nextYears.includes(dashboard.meta.defaultYear)
          ? dashboard.meta.defaultYear
          : (nextYears[nextYears.length - 1] ?? dashboard.meta.defaultYear),
      )
    }
  }

  const handleReset = () => {
    setLens('survey')
    setYear(dashboard.meta.defaultYear)
    setAreaType('all')
    setSelectedCodes(new Set(dashboard.regions.map((region) => region.code)))
    setDeterminant(dashboard.meta.defaultDeterminant)
    setMapMode('prevalence')
    setSelectedRegion(null)
  }

  const sourceBadge = (
    <div className="flex flex-wrap items-center gap-1.5">
      <Badge tone={lens === 'survey' ? 'teal' : 'amber'}>{lensLabel(lens)}</Badge>
      <Badge>{year}</Badge>
      <Badge tone="neutral">{filteredRecords.length} wilayah</Badge>
    </div>
  )

  return (
    <div className="min-h-screen">
      {view === 'compact' ? (
        <CompactDashboard
          dashboard={dashboard}
          geo={geo}
          lens={lens}
          onLensChange={handleLensChange}
          year={year}
          onYearChange={setYear}
          yearOptions={dashboard.meta.selectableYears}
          availableYears={lensYears}
          areaType={areaType}
          onAreaTypeChange={setAreaType}
          selectedCodes={selectedCodes}
          onSelectedCodesChange={setSelectedCodes}
          determinant={determinant}
          onDeterminantChange={setDeterminant}
          mapMode={mapMode}
          onMapModeChange={setMapMode}
          province={province}
          allRecords={allRecords}
          filteredRecords={filteredRecords}
          visibleCodes={visibleCodes}
          threshold={threshold}
          onSelectRegion={handleSelectRegion}
          activeCode={selectedRegion}
          onReset={handleReset}
        />
      ) : (
        <>
      <Header dashboard={dashboard} onCompact={() => setView('compact')} source={source} />
      <FilterBar
        lens={lens}
        onLensChange={handleLensChange}
        year={year}
        onYearChange={setYear}
        yearOptions={dashboard.meta.selectableYears}
        availableYears={lensYears}
        areaType={areaType}
        onAreaTypeChange={setAreaType}
        regions={dashboard.regions}
        selectedCodes={selectedCodes}
        onSelectedCodesChange={setSelectedCodes}
        onReset={handleReset}
      />

      <main className="mx-auto max-w-[1440px] px-4 pb-16 sm:px-6 lg:px-8">
        <YearNote year={year} dashboard={dashboard} />

        <Section
          id="ringkasan"
          kicker="01 · Ringkasan"
          title="Di mana risiko menumpuk?"
          description="Prevalensi survei, beban terdata, dan gap pencatatan pada tahun terpilih. Angka Jabar dihitung terbobot 27 wilayah, bukan rata-rata sederhana."
          aside={sourceBadge}
        >
          <KpiCards
            province={province}
            provinceSeries={dashboard.province}
            records={filteredRecords}
            lens={lens}
            year={year}
            threshold={threshold}
            thresholdMode="who20"
          />
          <div className="mt-3 grid gap-3 lg:grid-cols-[1.55fr_0.85fr]">
            <StuntingMap
              geo={geo}
              year={year}
              lens={lens}
              regions={dashboard.regions}
              records={allRecords}
              visibleCodes={visibleCodes}
              mode={mapMode}
              onModeChange={setMapMode}
              onSelectRegion={handleSelectRegion}
              activeCode={selectedRegion}
              showFlags={false}
            />
            <RankingChart
              records={filteredRecords}
              lens={lens}
              mode={mapMode}
              year={year}
              threshold={threshold}
              onSelectRegion={handleSelectRegion}
              activeCode={selectedRegion}
              showFlags={false}
              regionName={regionName}
            />
          </div>
          {geoError ? (
            <p className="mt-2 flex items-center gap-1.5 text-[10px] text-amber">
              <AlertTriangle className="h-3.5 w-3.5" /> Peta tidak dapat dimuat. Gunakan peringkat, tabel, dan profil
              wilayah.
            </p>
          ) : null}
          <div className="mt-3 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
            {facts.map((fact) => (
              <FactCard key={fact.title} fact={fact} />
            ))}
          </div>
        </Section>

        <Section
          id="prioritas"
          kicker="02 · Prioritas"
          title="Prevalensi tinggi, beban besar, atau keduanya?"
          description="Wilayah dengan persentase tinggi belum tentu memiliki jumlah kasus terbesar. Kuadran memisahkan dua dimensi yang sering tercampur dalam satu peringkat."
          aside={
            <Badge tone="coral">
              <Map className="h-3 w-3" /> {year}
            </Badge>
          }
        >
          <QuadrantChart
            records={filteredRecords}
            province={province}
            year={year}
            lens={lens}
            onSelectRegion={handleSelectRegion}
            activeCode={selectedRegion}
            showFlags={false}
            regionName={regionName}
          />
        </Section>

        <Section
          id="tren"
          kicker="03 · Tren"
          title="Apakah angka bergerak, atau sumbernya berubah?"
          description="Lensa survei dan program tidak sebanding. Lihat arah dalam masing-masing seri, lalu bandingkan dengan gap pencatatan—bukan mencampur level keduanya."
          aside={sourceBadge}
        >
          <div className="grid gap-4 lg:grid-cols-2">
            <TrendChart
              dashboard={dashboard}
              year={year}
              lens={lens}
              areaType={areaType}
              regions={dashboard.regions}
              selectedCodes={selectedCodes}
            />
            <DataGapChart
              records={filteredRecords}
              province={province}
              year={year}
              onSelectRegion={handleSelectRegion}
              activeCode={selectedRegion}
              regionName={regionName}
            />
          </div>
        </Section>

        <Section
          id="determinan"
          kicker="04 · Determinan"
          title="Faktor mana yang bergerak bersama stunting?"
          description="Sanitasi, ASI, BBLR, dan kapasitas layanan diuji sebagai asosiasi tingkat wilayah. Korelasi dipakai untuk memilih pertanyaan, bukan membuktikan sebab."
          aside={
            <Badge tone="sage">
              <Database className="h-3 w-3" /> faktor tahun yang sama
            </Badge>
          }
        >
          <div className="grid gap-4">
            <DeterminantScatter
              dashboard={dashboard}
              year={year}
              lens={lens}
              determinant={determinant}
              onDeterminantChange={setDeterminant}
              regions={dashboard.regions}
              visibleCodes={visibleCodes}
              onSelectRegion={handleSelectRegion}
              activeCode={selectedRegion}
            />
            <ProfileHeatmap
              dashboard={dashboard}
              year={year}
              lens={lens}
              visibleCodes={visibleCodes}
              onSelectRegion={handleSelectRegion}
              activeCode={selectedRegion}
            />
          </div>
        </Section>

        <Section
          id="kunjungan"
          kicker="05 · Kunjungan"
          title="Di tahap mana ibu berhenti datang?"
          description="K1, K4, dan K6 adalah cakupan layanan yang berbeda—bukan kohort ibu hamil yang sama. Nilai di atas 100% dan K4>K1 harus dibaca sebagai masalah definisi atau denominator."
          aside={<Badge tone="amber">stage coverage</Badge>}
        >
          <AncStageChart
            dashboard={dashboard}
            year={year}
            visibleCodes={visibleCodes}
            onSelectRegion={handleSelectRegion}
            activeCode={selectedRegion}
          />
        </Section>

        <Section
          id="metodologi"
          kicker="06 · Metodologi"
          title="Apa yang bisa dan tidak bisa disimpulkan?"
          description="Dua sumber hasil, formula turunan, bobot agregat, pembersihan data, dan keterbatasan. Baca bagian ini sebelum mengutip angka untuk kebijakan."
          aside={
            <Badge tone="teal">
              <ShieldCheck className="h-3 w-3" /> transparan
            </Badge>
          }
        >
          <Methodology dashboard={dashboard} />
          <div className="mt-4">
            <DataTable
              records={filteredRecords}
              year={year}
              lens={lens}
              onSelectRegion={handleSelectRegion}
              activeCode={selectedRegion}
              regionName={regionName}
            />
          </div>
        </Section>
      </main>

      <Footer />
        </>
      )}
      <RegionDrawer
        dashboard={dashboard}
        code={selectedRegion}
        year={year}
        lens={lens}
        onClose={handleCloseRegion}
      />
    </div>
  )
}
