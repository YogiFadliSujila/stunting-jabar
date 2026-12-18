import type { ReactNode } from 'react'
import { AlertTriangle, BookOpen, ChevronDown, Database, Download, Scale } from 'lucide-react'
import type { Dashboard } from '../lib/types'
import { fmtDate, fmtNumber } from '../lib/format'
import { Badge, ChartCard } from './ui'

function downloadMetadata(dashboard: Dashboard) {
  const payload = {
    meta: dashboard.meta,
    quality: dashboard.quality,
    regions: dashboard.regions,
    province: dashboard.province,
  }
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'metadata-stunting-jabar.json'
  link.click()
  URL.revokeObjectURL(url)
}

function Detail({
  title,
  icon,
  children,
  open = false,
}: {
  title: string
  icon: ReactNode
  children: ReactNode
  open?: boolean
}) {
  return (
    <details className="group border-b border-line py-3" open={open}>
      <summary className="flex cursor-pointer list-none items-center gap-2 text-[12px] font-bold text-ink [&::-webkit-details-marker]:hidden">
        <span className="text-teal">{icon}</span>
        <span className="flex-1">{title}</span>
        <ChevronDown className="h-3.5 w-3.5 text-muted transition-transform group-open:rotate-180" />
      </summary>
      <div className="mt-3 text-[11px] leading-relaxed text-ink-soft">{children}</div>
    </details>
  )
}

export function Methodology({ dashboard }: { dashboard: Dashboard }) {
  const { quality, meta } = dashboard

  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-[1.15fr_0.85fr]">
      <div className="card min-w-0 p-4 sm:p-5">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <p className="eyebrow mb-1 flex items-center gap-1.5">
              <BookOpen className="h-3 w-3" /> Metodologi & kualitas data
            </p>
            <h3 className="font-display text-xl font-bold leading-tight text-ink">Cara angka ini dibaca</h3>
          </div>
          <button
            type="button"
            onClick={() => downloadMetadata(dashboard)}
            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-line bg-white/60 px-2 py-1.5 text-[9.5px] font-semibold text-muted transition-colors hover:text-teal"
          >
            <Download className="h-3 w-3" /> Metadata
          </button>
        </div>

        <div className="rounded-lg border border-amber/25 bg-amber-soft/30 p-3">
          <p className="flex items-center gap-1.5 text-[10px] font-bold text-amber">
            <AlertTriangle className="h-3.5 w-3.5" /> Dua angka yang mirip namanya, berbeda 14–17 poin
          </p>
          <p className="mt-1.5 text-[10px] leading-relaxed text-ink-soft">
            Prevalensi survei (SSGI/SKI, Kemenkes) dan prevalensi program (e-PPGBM, Dinas Kesehatan) tidak boleh
            dipertukarkan. Pada 2022, rata-rata e-PPGBM sekitar 6% sementara SSGI sekitar 20%; pada 2023, e-PPGBM 4,9%
            dan SSGI/SKI 21,5%. Dashboard memakai survei sebagai lensa prevalensi utama dan e-PPGBM sebagai lensa
            pencatatan.
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {[
              { label: 'Rata-rata SSGI/SKI 2023', value: '21,5%', tone: 'teal' as const },
              { label: 'Rata-rata e-PPGBM 2023', value: '4,9%', tone: 'amber' as const },
            ].map((item) => (
              <div key={item.label} className="rounded-md bg-white/55 px-2 py-1.5">
                <p className="text-[8px] uppercase tracking-[0.1em] text-muted">{item.label}</p>
                <p className="tnum mt-0.5 text-sm font-bold text-ink">{item.value}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-2">
          <Detail title="1. Sumber data dan peran" icon={<Database className="h-3.5 w-3.5" />} open>
            <p>
              Dashboard menggabungkan 16 dataset pada kunci <span className="font-semibold">kode_kabupaten_kota + tahun</span>.
              Nama wilayah tidak dipakai sebagai kunci karena Bandung, Bogor, Bekasi, Cirebon, Sukabumi, dan Tasikmalaya
              memiliki versi kabupaten dan kota.
            </p>
            <div className="mt-2 min-w-0 overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-[9.5px]">
                <thead className="border-b border-line text-[8px] uppercase tracking-[0.08em] text-muted">
                  <tr>
                    <th className="py-1.5 pr-2 font-semibold">Dataset</th>
                    <th className="px-2 py-1.5 font-semibold">Institusi</th>
                    <th className="px-2 py-1.5 font-semibold">Tahun</th>
                    <th className="px-2 py-1.5 text-right font-semibold">Baris</th>
                    <th className="px-2 py-1.5 text-right font-semibold">Kosong</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-soft">
                  {quality.datasets.map((dataset) => {
                    const regionCounts = Object.values(dataset.regionsPerYear)
                    const minRegions = Math.min(...regionCounts)
                    const maxRegions = Math.max(...regionCounts)
                    return (
                      <tr key={dataset.id}>
                        <td className="py-1.5 pr-2 text-ink">{dataset.label}</td>
                        <td className="px-2 py-1.5 text-muted">{dataset.institution}</td>
                        <td className="tnum px-2 py-1.5 text-muted">
                          {dataset.years[0]}–{dataset.years[1]}
                          <span className="block text-[8px]">
                            {minRegions === maxRegions ? `${maxRegions} wilayah/th` : `${minRegions}–${maxRegions} wilayah/th`}
                          </span>
                        </td>
                        <td className="tnum px-2 py-1.5 text-right text-muted">{fmtNumber(dataset.rows)}</td>
                        <td className="tnum px-2 py-1.5 text-right text-muted">{fmtNumber(dataset.missingValues)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-[9px] text-muted">
              Dataset tablet Fe memiliki dua nilai dimensi (FE1/FE3); FE1 hanya tersedia sampai 2018, sehingga analisis
              2019+ memakai FE3. Kunjungan memakai K1/K4/K6; K6 baru tersedia mulai 2022.
            </p>
          </Detail>

          <Detail title="2. Formula dan bobot agregat" icon={<Scale className="h-3.5 w-3.5" />}>
            <ul className="space-y-1.5">
              <li><span className="font-semibold text-ink">Estimasi beban</span> = prevalensi survei × balita ditimbang.</li>
              <li><span className="font-semibold text-ink">Rasio pencatatan</span> = kasus terdata e-PPGBM ÷ estimasi beban.</li>
              <li><span className="font-semibold text-ink">Cakupan Fe3</span> = FE3 ÷ ibu hamil × 100.</li>
              <li><span className="font-semibold text-ink">Diare per 1.000</span> = kasus diare ÷ balita ditimbang × 1.000.</li>
              <li><span className="font-semibold text-ink">Posyandu aktif</span> = posyandu aktif ÷ total posyandu × 100, hanya jika 0 &lt; aktif ≤ total.</li>
              <li><span className="font-semibold text-ink">Bidan per 1.000</span> = bidan ÷ ibu hamil × 1.000.</li>
              <li><span className="font-semibold text-ink">Nakes gizi per 10.000</span> = nakes gizi ÷ balita ditimbang × 10.000.</li>
            </ul>
            <p className="mt-2">
              Agregat Jabar memakai rata-rata terbobot, bukan rata-rata sederhana 27 persentase. Bobot: balita ditimbang
              untuk prevalensi dan sanitasi; ibu hamil untuk Fe/K1/K4/K6/bidan; bayi lahir untuk BBLR/ASI (fallback balita
              ditimbang); rasio jumlah untuk diare, posyandu, dan nakes. Dua denominator balita ditimbang yang ekstrem
              pada 2021 diimputasi dari tahun tetangga untuk agregat.
            </p>
          </Detail>

          <Detail title="3. Waktu dan korelasi" icon={<Scale className="h-3.5 w-3.5" />}>
            <p>
              Jendela analisis gabungan adalah 2019, 2021, 2022, dan 2023. Prevalensi survei tidak tersedia pada 2020;
              2024 tersedia tetapi sebagian determinan/denominator belum lengkap. Tahun pada filter adalah tahun hasil;
              faktor risiko dan angka stunting dibaca pada tahun yang sama.
            </p>
            <p className="mt-1.5">
              Korelasi memakai Spearman pada titik wilayah-tahun. Ini bukan hubungan sebab-akibat dan tidak boleh
              disimpulkan ke tingkat individu. Jumlah 27 wilayah per tahun membuat korelasi per tahun tidak stabil;
              karena itu scatter menyediakan mode gabungan dan menampilkan ρ per tahun.
            </p>
          </Detail>

          <Detail title="4. Pembersihan data" icon={<AlertTriangle className="h-3.5 w-3.5" />}>
            <p>
              Nilai nol pada BBLR, sanitasi, dan nakes gizi diperlakukan sebagai tidak tersedia; nilai persentase di atas
              100% dikeluarkan dari rasio turunan. K1/K4/K6 di atas 100% tetap ditampilkan sebagai cakupan, tetapi
              K4&gt;K1 tidak dihitung sebagai drop-out. Angka desimal koma dinormalisasi saat ingest.
            </p>
          </Detail>

          <Detail title="5. Keterbatasan" icon={<AlertTriangle className="h-3.5 w-3.5" />}>
            <ul className="space-y-1.5">
              {quality.caveats.map((caveat) => (
                <li key={caveat} className="flex gap-1.5">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-coral" />
                  {caveat}
                </li>
              ))}
            </ul>
          </Detail>

          <Detail title="6. Atribusi dan lisensi" icon={<BookOpen className="h-3.5 w-3.5" />}>
            <p>
              Sumber data: Open Data Provinsi Jawa Barat (Dinas Kesehatan dan Kementerian Kesehatan), diakses dan diolah
              ulang. Batas wilayah: Badan Informasi Geospasial (BIG) edisi 2026 Semester 1 melalui repo
              dmxsan/indonesia-admin-boundaries, disederhanakan untuk tampilan web; atribusi BIG wajib dipertahankan.
            </p>
            <p className="mt-1.5">
              Data adalah agregat kabupaten/kota dan tidak menggantikan verifikasi metadata resmi. Angka survei dan
              program memiliki definisi, denominator, dan proses pencatatan yang berbeda.
            </p>
            <p className="mt-1.5 text-[9px] text-muted">
              Dibuat {fmtDate(meta.generatedAt)} · {meta.regionCount} wilayah · sumber utama Open Data Jabar.
            </p>
          </Detail>
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-3">
        <ChartCard
          title="Catatan tahun"
          subtitle="Perubahan yang mengubah cara membaca tren"
          caption="Catatan ini tampil sebagai konteks, bukan alasan untuk menyembunyikan data."
        >
          <div className="space-y-2">
            {quality.yearNotes.map((note) => (
              <div key={note.year} className="rounded-lg border border-line-soft bg-white/40 p-2.5">
                <div className="flex items-center gap-2">
                  <Badge tone={note.year === 2023 ? 'amber' : note.year === 2020 ? 'coral' : 'neutral'}>{note.year}</Badge>
                  <p className="text-[10px] font-bold text-ink">{note.title}</p>
                </div>
                <p className="mt-1 text-[9.5px] leading-relaxed text-muted">{note.body}</p>
              </div>
            ))}
          </div>
        </ChartCard>

        <ChartCard title="Prinsip interpretasi" subtitle="Tiga pagar sebelum menarik kesimpulan">
          <div className="space-y-2">
            {[
              'Bandingkan wilayah pada tahun yang sama, bukan level absolut antar-sumber.',
              'Gunakan prevalensi untuk risiko dan jumlah untuk beban; keduanya menjawab pertanyaan berbeda.',
              'Jadikan korelasi sebagai pemilih hipotesis. Verifikasi dengan data individu atau desain evaluasi.',
            ].map((text, index) => (
              <div key={text} className="flex gap-2">
                <span className="tnum mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-line bg-white/60 text-[9px] font-bold text-teal">
                  {index + 1}
                </span>
                <p className="text-[10px] leading-relaxed text-ink-soft">{text}</p>
              </div>
            ))}
          </div>
        </ChartCard>

        <div className="card p-4">
          <p className="eyebrow mb-1">Sitasi singkat</p>
          <p className="text-[9.5px] leading-relaxed text-muted">
            Peta Risiko Stunting Jawa Barat. Diolah dari Open Data Jabar (Dinas Kesehatan; Kementerian Kesehatan) dan
            batas wilayah BIG. Akses {fmtDate(meta.generatedAt)}.
          </p>
        </div>
      </div>
    </div>
  )
}
