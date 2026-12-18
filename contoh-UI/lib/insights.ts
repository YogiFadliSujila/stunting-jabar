import { fmtCompact, fmtNumber, fmtPct, fmtRatio } from './format'
import {
  METRICS,
  DETERMINANT_KEYS,
  lensPrevalence,
  provinceLensBurden,
  provinceLensPrevalence,
  topGaps,
  yearRecords,
} from './metrics'
import type { Dashboard, DeterminantKey, Lens, StuntingRecord } from './types'

export type QuadrantKey = 'priority' | 'prevalence' | 'burden' | 'monitor'

export const QUADRANTS: Record<
  QuadrantKey,
  { label: string; short: string; description: string; color: string }
> = {
  priority: {
    label: 'Prioritas utama',
    short: 'Prioritas',
    description: 'Angka stunting dan jumlah kasus sama-sama tinggi.',
    color: '#9f2d35',
  },
  prevalence: {
    label: 'Angka tinggi',
    short: 'Angka tinggi',
    description: 'Angka stunting tinggi, tetapi jumlah kasus relatif lebih sedikit.',
    color: '#c47a1e',
  },
  burden: {
    label: 'Kasus banyak',
    short: 'Kasus banyak',
    description: 'Jumlah kasus besar, meskipun angka stunting tidak setinggi itu.',
    color: '#256b6b',
  },
  monitor: {
    label: 'Perlu dipantau',
    short: 'Pantau',
    description: 'Angka dan jumlah kasus relatif lebih rendah.',
    color: '#7c8175',
  },
}

export function quadrantFor(
  prevalence: number,
  burden: number,
  prevalenceThreshold: number,
  burdenThreshold: number,
): QuadrantKey {
  if (prevalence >= prevalenceThreshold && burden >= burdenThreshold) return 'priority'
  if (prevalence >= prevalenceThreshold) return 'prevalence'
  if (burden >= burdenThreshold) return 'burden'
  return 'monitor'
}

export function determinantLabel(key: DeterminantKey): string {
  return METRICS[key].label
}

export function regionNarrative(
  dashboard: Dashboard,
  record: StuntingRecord,
  year: number,
  lens: Lens,
): {
  headline: string
  paragraphs: string[]
  recommendations: string[]
  gaps: Array<{ key: DeterminantKey; raw: number | null; adjusted: number | null }>
  strengths: Array<{ key: DeterminantKey; raw: number | null; adjusted: number | null }>
} {
  const all = yearRecords(dashboard, year)
  const province = dashboard.province.find((row) => row.year === year)
  const region = dashboard.regions.find((entry) => entry.code === record.code)
  const prevalence = lensPrevalence(record, lens)
  const burden = lens === 'survey' ? record.estimatedBurden : record.recordedCount
  const provincePrevalence = province ? provinceLensPrevalence(province, lens) : null
  const provinceBurden = province ? provinceLensBurden(province, lens) : null
  const ranked = all
    .filter((entry) => lensPrevalence(entry, lens) !== null)
    .sort((a, b) => (lensPrevalence(b, lens) ?? 0) - (lensPrevalence(a, lens) ?? 0))
  const rank = ranked.findIndex((entry) => entry.code === record.code) + 1

  const gaps = topGaps(record, all, DETERMINANT_KEYS, 3)
  const strengths = topGaps(record, all, DETERMINANT_KEYS, DETERMINANT_KEYS.length)
    .sort((a, b) => (a.adjusted ?? 0) - (b.adjusted ?? 0))
    .slice(0, 2)

  const headline = `${region?.shortName ?? record.code}: angka stunting ${fmtPct(prevalence)}${
    rank ? ` (peringkat ${rank} dari ${ranked.length})` : ''
  }, ${lens === 'survey' ? 'perkiraan' : 'tercatat'} ${fmtCompact(burden)} balita.`

  const paragraphs: string[] = []

  if (prevalence !== null && provincePrevalence !== null) {
    const diff = prevalence - provincePrevalence
    paragraphs.push(
      `Angka stunting ${fmtNumber(Math.abs(diff), 1)} poin ${
        diff >= 0 ? 'di atas' : 'di bawah'
      } rata-rata Jabar (${fmtPct(provincePrevalence)}).`,
    )
  }

  if (lens === 'survey') {
    paragraphs.push(
      `Perkiraan jumlah kasus ${fmtCompact(record.estimatedBurden)} balita, sementara kasus tercatat program ${fmtCompact(
        record.recordedCount,
      )} (${fmtRatio(record.recordingRatio)} dari perkiraan). Pencatatan ini indikatif, bukan cakupan resmi.`,
    )
  } else if (provinceBurden !== null) {
    paragraphs.push(
      `Jumlah kasus tercatat ${fmtCompact(record.recordedCount)} balita. Angka ini berasal dari program dan tidak dapat dibandingkan langsung dengan angka survei.`,
    )
  }

  if (gaps.length) {
    const gapText = gaps
      .map((gap) => {
        const raw = gap.raw !== null ? METRICS[gap.key].unit === '%' ? fmtPct(gap.raw) : METRICS[gap.key].label : ''
        return `${METRICS[gap.key].shortLabel}${raw ? ` (${raw})` : ''}`
      })
      .join(', ')
    paragraphs.push(`Faktor yang paling lemah dibanding daerah lain: ${gapText}.`)
  }

  if (strengths.length) {
    paragraphs.push(
      `Faktor yang relatif lebih baik: ${strengths
        .map((strength) => METRICS[strength.key].shortLabel)
        .join(', ')}.`,
    )
  }

  if (record.flags.includes('anc_drop_invalid')) {
    paragraphs.push(
      'Catatan: K4 lebih tinggi dari K1. Urutan kunjungan tidak konsisten, sehingga drop-out K1→K4 tidak dihitung untuk wilayah ini.',
    )
  }

  if (record.flags.includes('timbang_outlier')) {
    paragraphs.push(
      'Catatan: denominator balita ditimbang tidak wajar. Agregat memakai imputasi tahun tetangga; nilai mentah tetap ditandai.',
    )
  }

  if (prevalence !== null && prevalence >= 20 && record.sanitasi !== null && province?.sanitasi !== null) {
    const sanitasiGap = record.sanitasi - (province?.sanitasi ?? 0)
    if (sanitasiGap >= 0) {
      paragraphs.push(
        'Angka stunting tetap tinggi meskipun sanitasi relatif baik. Ini bukan berarti sanitasi tidak penting; periksa faktor lain dan kualitas pencatatan sebelum menyimpulkan.',
      )
    }
  }

  const recommendations: string[] = []
  if (prevalence !== null && provincePrevalence !== null && prevalence >= provincePrevalence) {
    recommendations.push(
      'Prioritaskan intervensi sensitif dan spesifik di wilayah ini, lalu validasi data by name by address.',
    )
  } else {
    recommendations.push(
      'Pertahankan pemantauan rutin dan fokus pada determinan yang masih tertinggal, bukan menambah program baru secara masif.',
    )
  }
  if (record.recordingRatio !== null && record.recordingRatio < 0.2) {
    recommendations.push(
      'Pencatatan kasus rendah: audit data, jumlah balita yang dihitung, dan pelaporan posyandu sebelum menetapkan target.',
    )
  }
  if (gaps.length) {
    recommendations.push(
      `Periksa kualitas dan jangkauan layanan untuk ${gaps
        .slice(0, 2)
        .map((gap) => METRICS[gap.key].shortLabel.toLowerCase())
        .join(' dan ')}.`,
    )
  }

  return { headline, paragraphs, recommendations, gaps, strengths }
}

export function overviewFacts(
  dashboard: Dashboard,
  year: number,
  lens: Lens,
  records: StuntingRecord[],
): Array<{ title: string; body: string; tone: 'neutral' | 'warning' | 'positive' }> {
  const province = dashboard.province.find((row) => row.year === year)
  if (!province) return []
  const prevalence = provinceLensPrevalence(province, lens)
  const burden = provinceLensBurden(province, lens)
  const above20 = records.filter((record) => (lensPrevalence(record, lens) ?? 0) >= 20).length
  const gapRows = records
    .filter((record) => record.recordingRatio !== null)
    .sort((a, b) => (a.recordingRatio ?? 0) - (b.recordingRatio ?? 0))
  const lowestGap = gapRows.slice(0, 3)
  const facts: Array<{ title: string; body: string; tone: 'neutral' | 'warning' | 'positive' }> = []

  facts.push({
    title: lens === 'survey' ? 'Prevalensi survei Jabar' : 'Prevalensi program Jabar',
    body: `${fmtPct(prevalence)} pada ${year}. ${
      lens === 'survey'
        ? 'Angka ini berasal dari SSGI/SKI dan berbeda level dengan e-PPGBM.'
        : 'Angka ini berasal dari pencatatan e-PPGBM dan tidak sebanding langsung dengan survei.'
    }`,
    tone: 'neutral',
  })

  facts.push({
    title: 'Beban dan pencatatan',
    body:
      lens === 'survey'
        ? `Estimasi ${fmtCompact(burden)} balita, terdata ${fmtCompact(province.recordedCount)} (${fmtRatio(
            province.recordingRatio,
          )}). Selisih ini menunjukkan ruang validasi data, bukan hanya beban gizi.`
        : `Terdata ${fmtCompact(burden)} balita pada ${year}. Bandingkan dengan estimasi survei untuk melihat gap pencatatan.`,
    tone: 'warning',
  })

  facts.push({
    title: 'Wilayah di atas ambang',
    body: `${above20} dari ${records.length} wilayah yang tampil memiliki prevalensi ≥20% (kategori WHO tinggi).`,
    tone: above20 > 0 ? 'warning' : 'positive',
  })

  if (lens === 'survey' && lowestGap.length) {
    facts.push({
      title: 'Rasio terdata/estimasi terendah',
      body: lowestGap
        .map((record) => {
          const region = dashboard.regions.find((entry) => entry.code === record.code)
          return `${region?.shortName ?? record.code} (${fmtRatio(record.recordingRatio)})`
        })
        .join('; '),
      tone: 'warning',
    })
  }

  return facts
}
