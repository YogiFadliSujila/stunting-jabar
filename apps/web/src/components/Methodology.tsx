import type { ReactNode } from "react";
import {
  AlertTriangle,
  BookOpen,
  Database,
  Scale,
  ShieldCheck,
  Users,
} from "lucide-react";
import type { Dashboard } from "../lib/types";
import { fmtNumber } from "../lib/format";
import { Badge } from "./ui";

function Detail({
  title,
  icon,
  open = false,
  children,
}: {
  title: string;
  icon: ReactNode;
  open?: boolean;
  children: ReactNode;
}) {
  return (
    <details
      open={open}
      className="group rounded-xl border border-line-soft bg-white/55 px-4 py-3 open:bg-white/80"
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-xs font-bold text-ink">
        <span className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-teal-soft/70 text-teal">
            {icon}
          </span>
          {title}
        </span>
        <span className="text-[10px] font-medium text-muted transition-transform group-open:rotate-45">
          +
        </span>
      </summary>
      <div className="mt-3 text-[11px] leading-relaxed text-ink-soft">
        {children}
      </div>
    </details>
  );
}

export function Methodology({ dashboard }: { dashboard: Dashboard }) {
  const { quality, meta } = dashboard;
  const totalFlags = quality.flags.reduce(
    (total, flag) => total + flag.count,
    0,
  );
  return (
    <div className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-3">
        {[
          {
            title: "Prevalensi ≠ beban",
            body: "Persentase tinggi belum tentu jumlah kasus besar. Kuadran prioritas memisahkan kedua dimensi.",
          },
          {
            title: "Asosiasi ≠ sebab",
            body: "Hanya 27 wilayah per tahun. Korelasi dipakai untuk memilih pertanyaan, bukan membuktikan sebab-akibat.",
          },
          {
            title: "2025 ≠ tren utama",
            body: "Prevalensi 2025 belum tersedia dan beberapa indikator di-flag; tahun 2025 dibaca terpisah dari panel 2019–2024.",
          },
        ].map((item, index) => (
          <div key={item.title} className="card-quiet flex gap-2.5 p-3.5">
            <span className="tnum mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-line bg-white/70 text-[10px] font-bold text-teal">
              {index + 1}
            </span>
            <div>
              <p className="text-[11.5px] font-bold text-ink">{item.title}</p>
              <p className="mt-0.5 text-[10.5px] leading-relaxed text-muted">
                {item.body}
              </p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-2.5">
        <Detail
          title="1. Sumber data dan peran"
          icon={<Database className="h-3.5 w-3.5" />}
          open
        >
          <p>
            Dashboard memakai <b>12 dataset</b> Open Data Jawa Barat dan
            mengeliminasi 10 dataset yang tidak sejalan dengan fokus stunting
            balita (layanan hulu ibu hamil, denominator demografi, fasilitas
            umum, dan duplikasi konstruk). Tidak ada data survei SSGI/SKI,
            K1/K4/K6, Fe3, bidan, atau estimasi beban di dashboard ini.
          </p>
          <div className="mt-3 overflow-x-auto rounded-lg border border-line-soft">
            <table className="w-full min-w-[560px] text-left text-[10px]">
              <thead className="bg-paper-deep/50 text-[8.5px] uppercase tracking-[0.1em] text-muted">
                <tr>
                  <th className="px-2.5 py-1.5 font-semibold">Dataset</th>
                  <th className="px-2.5 py-1.5 font-semibold">Peran</th>
                  <th className="px-2.5 py-1.5 font-semibold">Tahun</th>
                  <th className="px-2.5 py-1.5 text-right font-semibold">
                    Baris
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-soft">
                {quality.datasets.map((dataset) => (
                  <tr key={dataset.id} className="bg-white/25">
                    <td className="px-2.5 py-1.5">
                      <span className="font-semibold text-ink">
                        {dataset.label}
                      </span>
                      <span
                        className="mt-0.5 block max-w-[18rem] truncate text-[8.5px] text-muted"
                        title={dataset.file}
                      >
                        {dataset.file}
                      </span>
                    </td>
                    <td className="px-2.5 py-1.5 text-muted">{dataset.role}</td>
                    <td className="tnum px-2.5 py-1.5 text-muted">
                      {dataset.years[0]}–{dataset.years[1]}
                    </td>
                    <td className="tnum px-2.5 py-1.5 text-right text-muted">
                      {fmtNumber(dataset.rows, 0)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Detail>

        <Detail
          title="2. Definisi, formula, dan agregasi"
          icon={<Scale className="h-3.5 w-3.5" />}
        >
          <ul className="list-disc space-y-1.5 pl-4">
            <li>
              <b>Singkatan:</b> <b>BBLR</b> = Berat Badan Lahir Rendah;{" "}
              <b>IMD</b> = Inisiasi Menyusu Dini; <b>BB/U</b> = Berat Badan
              menurut Umur. <i>Balita kurang gizi BB/U</i> berarti berat badan
              kurang menurut umur (underweight).
            </li>
            <li>
              <b>Prevalensi stunting</b> = persentase balita stunting dari
              dataset <code>od_17148</code>; <b>jumlah balita stunting</b> dari
              dataset jumlah balita stunting. Keduanya bukan angka survei
              SSGI/SKI.
            </li>
            <li>
              <b>Agregat provinsi</b> adalah <b>median</b> (untuk
              persentase/rasio) atau <b>total</b> (untuk jumlah) dari 27
              kab/kota, <b>tidak terbobot</b>—tidak ada bobot populasi balita di
              dashboard ini.
            </li>
            <li>
              <b>KPI mengikuti filter:</b> saat filter tipe wilayah/checkbox
              wilayah aktif, KPI 1–2 dan 4 dihitung dari wilayah terfilter
              (delta terhadap tahun sebelumnya pada wilayah yang sama).{" "}
              <b>Jumlah posyandu aktif</b> = total posyandu aktif wilayah
              terfilter (nilai valid); <b>rasio posyandu aktif</b> = posyandu
              aktif dibagi total posyandu.
            </li>
            <li>
              <b>Daerah prioritas</b> = wilayah terfilter yang prevalensi dan
              jumlah balita stunting-nya sama-sama di atas median 27 kab/kota
              pada tahun terpilih (ambang provinsi tetap, konsisten dengan peta
              dan kuadran).
            </li>
            <li>
              <b>z arah-terkoreksi</b> pada heatmap: z-score indikator yang
              dibalik bila semakin tinggi semakin baik (ASI, IMD, sanitasi,
              posyandu aktif), sehingga nilai positif selalu berarti kondisi
              lebih buruk.
            </li>
            <li>
              <b>Korelasi</b> memakai koefisien peringkat Spearman (ρ) dengan
              p-value aproksimasi distribusi t; pasangan lengkap (pairwise
              complete). Panel utama 2019–2024, jendela 2022–2024, dan nilai
              mentah dibandingkan untuk sensitivitas.
            </li>
            <li>
              <b>Rasio posyandu aktif</b> = jumlah posyandu aktif dibagi total
              posyandu; dikosongkan bila komponen tidak valid atau rasio &gt;
              100%.
            </li>
          </ul>
        </Detail>

        <Detail
          title="3. Pembersihan data dan flag"
          icon={<AlertTriangle className="h-3.5 w-3.5" />}
        >
          <p>
            Nilai mentah tidak dihapus; nilai yang bermasalah diberi flag dan
            dikosongkan dari nilai analisis. Total{" "}
            <b>{totalFlags} baris flag</b> tercatat di panel kualitas data.
            Ringkasan per jenis flag:
          </p>
          <div className="mt-3 space-y-2">
            {quality.flags.map((flag) => (
              <div
                key={flag.code}
                className="rounded-lg border border-line-soft bg-white/50 p-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10.5px] font-semibold text-ink">
                    {flag.label}
                  </span>
                  <Badge tone="amber">{flag.count} baris</Badge>
                </div>
                {flag.examples.length ? (
                  <p className="mt-1 text-[9.5px] text-muted">
                    Contoh: {flag.examples.join("; ")}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
          <ul className="mt-3 list-disc space-y-1.5 pl-4">
            <li>
              Empat nilai balita kurang gizi BB/U 2024 (Garut 14,962; Karawang
              5,964; Bekasi 5,845; Bandung Barat 8,001) dikoreksi ×1000 dan
              tetap ditandai.
            </li>
            <li>
              Persentase di luar 0–100% (ASI, IMD, sanitasi), nol mencurigakan
              (stunting 2014, BBLR, sanitasi, ASI, posyandu, tenaga gizi), dan
              outlier ekstrem (BBLR Kota Banjar 2021 = 21%; total posyandu
              Kabupaten Cirebon 2019 = 3 unit) dikosongkan.
            </li>
            <li>
              Tiga seri <code>od_17107</code> (balita pendek, kurus, gizi
              kurang) tidak dipakai sebagai indikator independen karena tumpang
              tindih dengan seri resmi stunting/BBU; dashboard memakai seri
              resmi.
            </li>
            <li>
              Data 2025: sanitasi 100% di 27 daerah, posyandu aktif turun 81,6%
              (5 daerah nol), dan IMD tiga daerah turun &gt;30 poin ditandai
              serta dikosongkan dari nilai analisis.
            </li>
          </ul>
        </Detail>

        <Detail
          title="4. Keterbatasan"
          icon={<ShieldCheck className="h-3.5 w-3.5" />}
        >
          <ul className="list-disc space-y-1.5 pl-4">
            {quality.caveats.map((caveat) => (
              <li key={caveat}>{caveat}</li>
            ))}
          </ul>
        </Detail>

        <Detail
          title="5. Catatan tahun"
          icon={<AlertTriangle className="h-3.5 w-3.5" />}
        >
          <div className="grid gap-2.5 sm:grid-cols-2">
            {quality.yearNotes.map((note) => (
              <div
                key={note.year}
                className="rounded-lg border border-amber/25 bg-amber-soft/25 p-3"
              >
                <p className="flex items-center gap-2 text-[10.5px] font-bold text-ink">
                  <span className="tnum rounded-full bg-white/70 px-2 py-0.5 text-[9px] text-amber">
                    {note.year}
                  </span>
                  {note.title}
                </p>
                <p className="mt-1.5 text-[10px] leading-relaxed text-ink-soft">
                  {note.body}
                </p>
              </div>
            ))}
          </div>
        </Detail>

        <Detail
          title="6. Atribusi dan lisensi"
          icon={<BookOpen className="h-3.5 w-3.5" />}
        >
          <div className="flex flex-wrap items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-ink text-paper">
              <Users className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold text-ink">
                Tugas Visualisasi Data (2026) - Kelompok 4
              </p>
            </div>
          </div>
          <div className="mt-3 border-t border-line-soft pt-3">
            <p className="font-semibold text-ink">Sumber dan lisensi</p>
            <ul className="mt-1 list-disc space-y-1 pl-4 text-[10.5px]">
              <li>
                Data indikator: <b>Open Data Jawa Barat</b>{" "}
                (opendata.jabarprov.go.id), 12 dataset yang dipertahankan.
              </li>
              <li>
                Batas wilayah: <b>geoBoundaries gbOpen IDN ADM2 (2020)</b>,
                sumber BPS/WFP/OCHA, lisensi CC BY 3.0 IGO.
              </li>
              <li>
                Dashboard ini adalah karya akademik; angka agregat bukan
                diagnosis individual dan bukan pengganti verifikasi metadata
                resmi.
              </li>
            </ul>
            <ul className="mt-2 list-disc space-y-1 pl-4 text-[10px] leading-relaxed text-muted">
              {meta.sourceNotes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          </div>
        </Detail>
      </div>
    </div>
  );
}
