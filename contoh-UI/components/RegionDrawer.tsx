import { useEffect, useMemo, useRef } from 'react'
import { ArrowDownRight, ArrowUpRight, X } from 'lucide-react'
import type { Dashboard, Lens } from '../lib/types'
import {
  METRICS,
  formatMetric,
  lensBurden,
  lensPrevalence,
  median,
  provinceLensPrevalence,
  provinceValue,
  regionSnapshot,
  yearRecords,
} from '../lib/metrics'
import { quadrantFor, QUADRANTS, regionNarrative } from '../lib/insights'
import { fmtCompact, fmtPct, fmtRatio } from '../lib/format'
import { cn } from '../lib/cn'
import { Badge, Sparkline } from './ui'

const KEY_INDICATORS = [
  'sanitasi',
  'asi',
  'bblr',
  'fe3Coverage',
  'k1',
  'k4',
  'k6',
  'posyanduActivePct',
  'bidanPer1000',
  'nakesPer10k',
] as const

export function RegionDrawer({
  dashboard,
  code,
  year,
  lens,
  onClose,
}: {
  dashboard: Dashboard
  code: string | null
  year: number
  lens: Lens
  onClose: () => void
}) {
  const closeRef = useRef<HTMLButtonElement | null>(null)
  const snapshot = useMemo(() => (code ? regionSnapshot(dashboard, code, year, lens) : null), [dashboard, code, year, lens])
  const allRecords = useMemo(() => yearRecords(dashboard, year), [dashboard, year])

  useEffect(() => {
    if (!code) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const timer = window.setTimeout(() => closeRef.current?.focus(), 40)
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKey)
    return () => {
      document.body.style.overflow = previous
      window.clearTimeout(timer)
      document.removeEventListener('keydown', handleKey)
    }
  }, [code, onClose])

  if (!code || !snapshot) return null

  const { region, record, province, rank, total } = snapshot
  const prevalence = lensPrevalence(record, lens)
  const burden = lensBurden(record, lens)
  const provincePrevalence = province ? provinceLensPrevalence(province, lens) : null
  const burdenValues = allRecords
    .map((entry) => lensBurden(entry, lens))
    .filter((value): value is number => value !== null && Number.isFinite(value))
  const yThreshold = median(burdenValues) ?? 0
  const quadrant =
    prevalence !== null && burden !== null && provincePrevalence !== null
      ? quadrantFor(prevalence, burden, provincePrevalence, yThreshold)
      : null
  const narrative = regionNarrative(dashboard, record, year, lens)
  const years = [2019, 2020, 2021, 2022, 2023, 2024]
  const sparkValues = years.map((entry) => {
    const row = dashboard.records.find((item) => item.code === record.code && item.year === entry)
    return row ? lensPrevalence(row, lens) : null
  })

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="presentation">
      <button
        type="button"
        aria-label="Tutup profil wilayah"
        className="absolute inset-0 bg-ink/20 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="region-drawer-title"
        className="relative flex h-full w-full max-w-[29rem] flex-col border-l border-line bg-paper shadow-2xl shadow-ink/25"
      >
        <div className="flex items-start justify-between gap-3 border-b border-line px-5 pb-4 pt-5">
          <div>
            <div className="mb-1 flex items-center gap-2">
              <Badge tone={region.type === 'kota' ? 'amber' : 'teal'}>{region.type === 'kota' ? 'Kota' : 'Kabupaten'}</Badge>
              <span className="tnum text-[10px] text-muted">{region.code}</span>
            </div>
            <h3 id="region-drawer-title" className="font-display text-2xl font-bold leading-tight tracking-[-0.02em] text-ink">
              {region.shortName}
            </h3>
            <p className="mt-1 text-[10px] text-muted">Profil risiko stunting · {year}</p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-line bg-white/60 text-ink-soft transition-colors hover:bg-white hover:text-ink"
            aria-label="Tutup"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="eyebrow mb-1">Angka stunting {lens === 'survey' ? 'survei' : 'program'}</p>
              <p className="tnum font-display text-4xl font-bold leading-none text-ink">{fmtPct(prevalence)}</p>
              <p className="mt-1 text-[10px] text-muted">
                {rank ? `Peringkat ${rank} dari ${total}` : 'Peringkat tidak tersedia'} · Jabar {fmtPct(provincePrevalence)}
              </p>
            </div>
            <Sparkline values={sparkValues} width={126} height={36} stroke="#0f6b66" />
          </div>

          {quadrant ? (
            <div className="mt-3 flex items-center gap-2">
              <span
                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold text-white"
                style={{ backgroundColor: QUADRANTS[quadrant].color }}
              >
                {QUADRANTS[quadrant].label}
              </span>
              <span className="text-[10px] text-muted">{QUADRANTS[quadrant].description}</span>
            </div>
          ) : null}

          <div className="mt-4 grid grid-cols-2 gap-2">
            <div className="rounded-lg border border-line-soft bg-white/45 p-2.5">
              <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-muted">Estimasi beban</p>
              <p className="tnum mt-1 text-sm font-bold text-ink">{fmtCompact(record.estimatedBurden)}</p>
              <p className="text-[9px] text-muted">balita</p>
            </div>
            <div className="rounded-lg border border-line-soft bg-white/45 p-2.5">
              <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-muted">Terdata e-PPGBM</p>
              <p className="tnum mt-1 text-sm font-bold text-ink">{fmtCompact(record.recordedCount)}</p>
              <p className="text-[9px] text-muted">rasio {fmtRatio(record.recordingRatio)}</p>
            </div>
          </div>

          <div className="mt-5">
            <div className="mb-2 flex items-center justify-between">
              <p className="eyebrow">Faktor yang paling lemah</p>
              <span className="text-[9px] text-muted">z arah-terkoreksi</span>
            </div>
            <div className="space-y-2">
              {narrative.gaps.length ? (
                narrative.gaps.map((gap) => {
                  const provinceMetric = provinceValue(province, gap.key)
                  const width = Math.min(100, Math.max(4, ((gap.adjusted ?? 0) / 2.5) * 100))
                  return (
                    <div key={gap.key} className="rounded-lg border border-line-soft bg-white/40 p-2.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-[11px] font-semibold text-ink">{METRICS[gap.key].shortLabel}</span>
                        <span className="tnum text-[10px] text-ink-soft">
                          {formatMetric(gap.raw, gap.key)}{' '}
                          <span className="text-muted">vs {formatMetric(provinceMetric, gap.key)} Jabar</span>
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line-soft">
                        <div className="h-full rounded-full bg-coral" style={{ width: `${width}%` }} />
                      </div>
                      <p className="mt-1 text-[9px] text-muted">
                        {gap.adjusted !== null && gap.adjusted > 0
                          ? 'Lebih buruk dibanding rata-rata wilayah pada tahun ini.'
                          : 'Relatif dekat dengan rata-rata wilayah.'}
                      </p>
                    </div>
                  )
                })
              ) : (
                <p className="text-[10px] text-muted">Tidak ada determinan dengan nilai yang cukup.</p>
              )}
            </div>
          </div>

          {narrative.strengths.length ? (
            <p className="mt-3 text-[10px] leading-relaxed text-muted">
              Relatif lebih baik: <span className="font-semibold text-ink-soft">{narrative.strengths.map((entry) => METRICS[entry.key].shortLabel).join(', ')}</span>.
            </p>
          ) : null}

          <div className="mt-5">
            <p className="eyebrow mb-2">Indikator kunci</p>
            <div className="overflow-hidden rounded-lg border border-line-soft">
              <table className="w-full text-left text-[10px]">
                <thead className="bg-white/45 text-[8.5px] uppercase tracking-[0.1em] text-muted">
                  <tr>
                    <th className="px-2 py-1.5 font-semibold">Indikator</th>
                    <th className="px-2 py-1.5 text-right font-semibold">Wilayah</th>
                    <th className="px-2 py-1.5 text-right font-semibold">Jabar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-soft">
                  {KEY_INDICATORS.map((key) => {
                    const value = record[key]
                    const provinceMetric = provinceValue(province, key)
                    const delta =
                      value !== null && provinceMetric !== null ? value - provinceMetric : null
                    const good = delta === null ? null : METRICS[key].higherIsBetter ? delta >= 0 : delta <= 0
                    return (
                      <tr key={key} className="bg-white/20">
                        <td className="px-2 py-1.5 text-ink-soft">{METRICS[key].shortLabel}</td>
                        <td className="tnum px-2 py-1.5 text-right font-semibold text-ink">{formatMetric(value, key)}</td>
                        <td className="tnum px-2 py-1.5 text-right text-muted">
                          {formatMetric(provinceMetric, key)}
                          {delta !== null ? (
                            <span
                              className={cn(
                                'ml-1 inline-flex items-center text-[8px]',
                                good ? 'text-teal' : 'text-coral',
                              )}
                            >
                              {good ? <ArrowUpRight className="h-2.5 w-2.5" /> : <ArrowDownRight className="h-2.5 w-2.5" />}
                            </span>
                          ) : null}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <p className="mt-1 text-[8.5px] leading-relaxed text-muted">
              Panah menunjukkan arah terhadap Jabar, bukan signifikansi statistik. Nilai wilayah bisa kosong karena data
              tidak tersedia.
            </p>
          </div>

          <div className="mt-5">
            <p className="eyebrow mb-1.5">Rekomendasi awal</p>
            <ul className="space-y-1.5">
              {narrative.recommendations.map((recommendation) => (
                <li key={recommendation} className="flex gap-1.5 text-[10px] leading-relaxed text-ink-soft">
                  <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-teal" />
                  {recommendation}
                </li>
              ))}
            </ul>
          </div>

          <p className="mt-5 border-t border-line-soft pt-2 text-[8.5px] leading-relaxed text-muted">
            Profil ini dihasilkan dari aturan data, bukan diagnosis individual. Prevalensi dan beban berasal dari sumber
            yang berbeda; lihat Metodologi untuk definisi, bobot, dan keterbatasan.
          </p>
        </div>
      </aside>
    </div>
  )
}
