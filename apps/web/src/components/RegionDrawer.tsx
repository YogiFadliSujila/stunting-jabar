import { useEffect, useMemo, useRef } from 'react'
import { ArrowDownRight, ArrowUpRight, X } from 'lucide-react'
import type { Dashboard, FieldKey, ProvinceYear } from '../lib/types'
import {
  FIELD_META,
  HEATMAP_KEYS,
  QUADRANTS,
  fieldLabelLong,
  formatFieldValue,
  previousSelectableYear,
  provinceValue,
  quadrantForRecord,
  regionSnapshot,
  thresholdsFor,
  yearRecords,
} from '../lib/metrics'
import { regionNarrative } from '../lib/storytelling'
import { cn } from '../lib/cn'
import { fmtCompact, fmtNumber, fmtPct, fmtRatio } from '../lib/format'
import { Badge, FlagBadge, GlossaryNote, Sparkline } from './ui'

const KEY_INDICATORS: FieldKey[] = [
  'stuntingPrevalence',
  'stuntingCount',
  'underweightBBU',
  'bblr',
  'asi',
  'imd',
  'sanitasi',
  'diarrheaCases',
  'posyanduActiveRatio',
  'nakesGizi',
]

function formatValue(key: FieldKey, value: number | null): string {
  if (key === 'posyanduActiveRatio') return fmtRatio(value, 1)
  if (key === 'stuntingCount' || key === 'underweightBBU' || key === 'diarrheaCases' || key === 'nakesGizi') {
    return fmtNumber(value, 0)
  }
  return formatFieldValue(key, value)
}

function provinceComparison(province: ProvinceYear | null, key: FieldKey): number | null {
  if (!province) return null
  if (key === 'stuntingPrevalence') return province.medianPrevalence
  if (key === 'stuntingCount') return province.totalCount
  return provinceValue(province, key)
}

export function RegionDrawer({
  dashboard,
  code,
  year,
  onClose,
}: {
  dashboard: Dashboard
  code: string | null
  year: number
  onClose: () => void
}) {
  const closeRef = useRef<HTMLButtonElement | null>(null)
  const snapshot = useMemo(() => (code ? regionSnapshot(dashboard, code, year) : null), [dashboard, code, year])
  const narrative = useMemo(() => (code ? regionNarrative(dashboard, code, year) : null), [dashboard, code, year])
  const allYear = useMemo(() => yearRecords(dashboard, year), [dashboard, year])
  const prevYear = useMemo(() => previousSelectableYear(dashboard, year), [dashboard, year])

  useEffect(() => {
    if (!code) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const timer = window.setTimeout(() => closeRef.current?.focus(), 40)
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKey)
    return () => {
      document.body.style.overflow = previousOverflow
      window.clearTimeout(timer)
      document.removeEventListener('keydown', handleKey)
    }
  }, [code, onClose])

  if (!code || !snapshot || !narrative) return null

  const { region, record, province, rank, total, flags, previous, sparkValues } = snapshot
  const thresholds = thresholdsFor(allYear)
  const quadrant = quadrantForRecord(record, thresholds)
  const prevalenceDelta =
    record.stuntingPrevalence !== null && previous?.stuntingPrevalence !== null && previous !== null
      ? record.stuntingPrevalence - previous.stuntingPrevalence
      : null
  const countDeltaPct =
    record.stuntingCount !== null && previous?.stuntingCount !== null && previous !== null && previous.stuntingCount
      ? ((record.stuntingCount - previous.stuntingCount) / previous.stuntingCount) * 100
      : null
  const flagLabels = dashboard.quality.flagLabels
  const years = dashboard.meta.selectableYears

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
        className="relative flex h-full w-full max-w-[30rem] flex-col border-l border-line bg-paper shadow-2xl shadow-ink/25"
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
              <p className="eyebrow mb-1">Prevalensi stunting</p>
              <p className="tnum font-display text-4xl font-bold leading-none text-ink">{fmtPct(record.stuntingPrevalence, 2)}</p>
              <p className="mt-1 text-[10px] text-muted">
                {rank ? `Peringkat ${rank} dari ${total}` : 'Peringkat tidak tersedia'} · median Jabar{' '}
                {fmtPct(province?.medianPrevalence, 2)}
              </p>
              {prevalenceDelta !== null && prevYear !== null ? (
                <span
                  className={cn(
                    'mt-1.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold',
                    prevalenceDelta <= 0 ? 'bg-teal-soft/70 text-teal' : 'bg-coral-soft/70 text-coral',
                  )}
                >
                  {prevalenceDelta <= 0 ? <ArrowDownRight className="h-3 w-3" /> : <ArrowUpRight className="h-3 w-3" />}
                  {prevalenceDelta > 0 ? '+' : '−'}
                  {fmtNumber(Math.abs(prevalenceDelta), 2)} poin vs {prevYear}
                </span>
              ) : null}
            </div>
            <div className="text-right">
              <Sparkline values={sparkValues} width={126} height={36} stroke="#0f6b66" />
              <p className="mt-0.5 text-[8.5px] text-muted">2019–2024</p>
            </div>
          </div>

          {quadrant ? (
            <div className="mt-3 flex items-start gap-2">
              <span
                className="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold text-white"
                style={{ backgroundColor: QUADRANTS[quadrant].color }}
              >
                {QUADRANTS[quadrant].label}
              </span>
              <span className="text-[10px] leading-relaxed text-muted">{QUADRANTS[quadrant].description} (ambang median 27 daerah).</span>
            </div>
          ) : null}

          <div className="mt-4 grid grid-cols-2 gap-2">
            <div className="rounded-lg border border-line-soft bg-white/45 p-2.5">
              <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-muted">Jumlah balita stunting</p>
              <p className="tnum mt-1 text-sm font-bold text-ink">{fmtNumber(record.stuntingCount, 0)}</p>
              <p className="text-[9px] text-muted">
                {countDeltaPct !== null && prevYear !== null
                  ? `${countDeltaPct > 0 ? '+' : '−'}${fmtNumber(Math.abs(countDeltaPct), 1)}% vs ${prevYear}`
                  : 'Tidak ada pembanding'}
              </p>
            </div>
            <div className="rounded-lg border border-line-soft bg-white/45 p-2.5">
              <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-muted">Rasio posyandu aktif</p>
              <p className="tnum mt-1 text-sm font-bold text-ink">{fmtRatio(record.posyanduActiveRatio, 1)}</p>
              <p className="text-[9px] text-muted">median Jabar {fmtRatio(province?.posyanduActiveRatio, 1)}</p>
            </div>
          </div>

          {flags.length ? (
            <div className="mt-4 rounded-xl border border-amber/25 bg-amber-soft/30 p-3">
              <p className="eyebrow mb-2 text-amber">Catatan kualitas data {year}</p>
              <div className="flex flex-wrap gap-1.5">
                {flags.map((flag) => (
                  <FlagBadge key={flag} label={flagLabels[flag] ?? flag} />
                ))}
              </div>
              <p className="mt-2 text-[9.5px] leading-relaxed text-muted">
                Nilai terkait flag dikosongkan dari analisis; angka di atas adalah nilai yang valid. Lihat Metodologi untuk aturan lengkap.
              </p>
            </div>
          ) : null}

          <div className="mt-5">
            <div className="mb-2 flex items-center justify-between">
              <p className="eyebrow">Faktor yang paling lemah</p>
              <span className="text-[9px] text-muted">z arah-terkoreksi</span>
            </div>
            <div className="space-y-2">
              {narrative.gaps.length ? (
                narrative.gaps.map((gap) => {
                  const width = Math.min(100, Math.max(8, (gap.adjusted / 2.5) * 100))
                  return (
                    <div key={gap.key} className="rounded-lg border border-line-soft bg-white/40 p-2.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-[11px] font-semibold text-ink">{fieldLabelLong(gap.key)}</span>
                        <span className="tnum text-[10px] text-ink-soft">
                          {formatValue(gap.key, gap.raw)} <span className="text-muted">vs {formatValue(gap.key, gap.provinceMedian)} Jabar</span>
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line-soft">
                        <div className="h-full rounded-full bg-coral" style={{ width: `${width}%` }} />
                      </div>
                      <p className="mt-1 text-[9px] text-muted">
                        Lebih buruk dibanding median wilayah pada tahun ini (z = +{fmtNumber(gap.adjusted, 2)}).
                      </p>
                    </div>
                  )
                })
              ) : (
                <p className="text-[10px] text-muted">Tidak ada determinan yang menonjol lebih buruk dari median wilayah.</p>
              )}
            </div>
          </div>

          {narrative.strengths.length ? (
            <p className="mt-3 text-[10px] leading-relaxed text-muted">
              Relatif lebih baik:{' '}
              <span className="font-semibold text-ink-soft">
                {narrative.strengths.map((entry) => fieldLabelLong(entry.key)).join(', ')}
              </span>
              .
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
                    const meta = FIELD_META[key]
                    const value = record[key]
                    const provinceVal = provinceComparison(province, key)
                    const isCount = meta.kind === 'count'
                    const delta = value !== null && provinceVal !== null ? value - provinceVal : null
                    const good = delta === null || isCount ? null : meta.higherIsBetter ? delta >= 0 : delta <= 0
                    return (
                      <tr key={key} className="bg-white/20">
                        <td className="px-2 py-1.5 text-ink-soft">
                          {fieldLabelLong(key)}
                          {isCount ? <span className="ml-1 text-[8px] text-muted">(total Jabar)</span> : null}
                        </td>
                        <td className="tnum px-2 py-1.5 text-right font-semibold text-ink">{formatValue(key, value)}</td>
                        <td className="tnum px-2 py-1.5 text-right text-muted">
                          {formatValue(key, provinceVal)}
                          {delta !== null && good !== null ? (
                            <span
                              className={cn('ml-1 inline-flex items-center text-[8px]', good ? 'text-teal' : 'text-coral')}
                              title={good ? 'Lebih baik dari pembanding Jabar' : 'Lebih buruk dari pembanding Jabar'}
                            >
                              {delta > 0 ? <ArrowUpRight className="h-2.5 w-2.5" /> : <ArrowDownRight className="h-2.5 w-2.5" />}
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
              Panah menunjukkan arah terhadap pembanding Jabar (median untuk persentase/rasio, total untuk jumlah absolut), bukan
              signifikansi statistik. Indikator jumlah absolut dipengaruhi ukuran wilayah.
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

          <GlossaryNote className="mt-5 border-t border-line-soft pt-3" />
          <p className="mt-2 border-t border-line-soft pt-2 text-[8.5px] leading-relaxed text-muted">
            Profil ini dihasilkan dari aturan data, bukan diagnosis individual. Selalu periksa definisi, flag kualitas, dan keterbatasan
            di bagian Metodologi sebelum mengutip angka.
          </p>
        </div>
      </aside>
    </div>
  )
}
