import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { AreaType, DeterminantKey, GeoCollection, MapMode } from './lib/types'
import { availableYears, filterRecords } from './lib/metrics'
import { useDashboardData } from './lib/useDashboardData'
import { CompactDashboard } from './components/CompactDashboard'
import { ReportView } from './components/ReportView'
import { RegionDrawer } from './components/RegionDrawer'

export default function App() {
  const { dashboard, source, refresh } = useDashboardData()
  const [view, setView] = useState<'compact' | 'report'>('compact')
  const [year, setYear] = useState(dashboard.meta.defaultYear)
  const [areaType, setAreaType] = useState<'all' | AreaType>('all')
  const [selectedCodes, setSelectedCodes] = useState<Set<string>>(() => new Set(dashboard.regions.map((region) => region.code)))
  const [determinant, setDeterminant] = useState<DeterminantKey>(dashboard.meta.defaultDeterminant)
  const [mapMode, setMapMode] = useState<MapMode>('prevalence')
  const [selectedRegion, setSelectedRegion] = useState<string | null>(null)
  const [geo, setGeo] = useState<GeoCollection | null>(null)
  const [geoError, setGeoError] = useState(false)
  const codesRef = useRef<Set<string>>(new Set(dashboard.regions.map((region) => region.code)))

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

  // Saat data (API/snapshot) berubah, pertahankan pilihan pengguna yang masih valid.
  useEffect(() => {
    const validCodes = new Set(dashboard.regions.map((region) => region.code))
    const previousCodes = codesRef.current
    const hadAllSelected =
      previousCodes.size > 0 &&
      selectedCodes.size === previousCodes.size &&
      [...previousCodes].every((code) => selectedCodes.has(code))
    setSelectedCodes((previous) => {
      if (hadAllSelected) return new Set(validCodes)
      if (previous.size === 0) return previous
      const next = new Set([...previous].filter((code) => validCodes.has(code)))
      return next.size === previous.size ? previous : next
    })
    codesRef.current = validCodes
    setSelectedRegion((previous) => (previous && !validCodes.has(previous) ? null : previous))

    const determinantKeys: DeterminantKey[] = ['bblr', 'underweightBBU', 'asi', 'imd', 'sanitasi', 'posyanduActiveRatio', 'diarrheaCases', 'nakesGizi']
    setDeterminant((previous) => (determinantKeys.includes(previous) ? previous : dashboard.meta.defaultDeterminant))
    const years = availableYears(dashboard)
    setYear((previous) => (years.includes(previous) ? previous : dashboard.meta.defaultYear))
    // Sengaja hanya bereaksi pada perubahan dashboard; pilihan pengguna dikelola di state terpisah.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dashboard])

  const filteredRecords = useMemo(
    () => filterRecords(dashboard, year, areaType, selectedCodes),
    [dashboard, year, areaType, selectedCodes],
  )
  const visibleCodes = useMemo(() => new Set(filteredRecords.map((record) => record.code)), [filteredRecords])

  const handleYearChange = useCallback((next: number) => {
    setYear(next)
    if (next <= 2019) setMapMode((previous) => (previous === 'change' ? 'prevalence' : previous))
  }, [])

  const handleReset = useCallback(() => {
    setYear(dashboard.meta.defaultYear)
    setAreaType('all')
    setSelectedCodes(new Set(dashboard.regions.map((region) => region.code)))
    setDeterminant(dashboard.meta.defaultDeterminant)
    setMapMode('prevalence')
    setSelectedRegion(null)
  }, [dashboard])

  const handleSelectRegion = useCallback((code: string) => setSelectedRegion(code), [])
  const handleCloseRegion = useCallback(() => setSelectedRegion(null), [])

  return (
    <div className="min-h-screen">
      {view === 'compact' ? (
        <CompactDashboard
          dashboard={dashboard}
          geo={geo}
          geoError={geoError}
          source={source}
          year={year}
          onYearChange={handleYearChange}
          yearOptions={dashboard.meta.years}
          areaType={areaType}
          onAreaTypeChange={setAreaType}
          selectedCodes={selectedCodes}
          onSelectedCodesChange={setSelectedCodes}
          determinant={determinant}
          onDeterminantChange={setDeterminant}
          mapMode={mapMode}
          onMapModeChange={setMapMode}
          filteredRecords={filteredRecords}
          visibleCodes={visibleCodes}
          onSelectRegion={handleSelectRegion}
          activeCode={selectedRegion}
          onReset={handleReset}
          onOpenReport={() => setView('report')}
          onRefresh={refresh}
        />
      ) : (
        <ReportView
          dashboard={dashboard}
          geo={geo}
          geoError={geoError}
          source={source}
          year={year}
          onYearChange={handleYearChange}
          areaType={areaType}
          onAreaTypeChange={setAreaType}
          selectedCodes={selectedCodes}
          onSelectedCodesChange={setSelectedCodes}
          determinant={determinant}
          onDeterminantChange={setDeterminant}
          mapMode={mapMode}
          onMapModeChange={setMapMode}
          filteredRecords={filteredRecords}
          visibleCodes={visibleCodes}
          onSelectRegion={handleSelectRegion}
          activeCode={selectedRegion}
          onReset={handleReset}
          onCompact={() => setView('compact')}
          onRefresh={refresh}
        />
      )}
      <RegionDrawer dashboard={dashboard} code={selectedRegion} year={year} onClose={handleCloseRegion} />
    </div>
  )
}
