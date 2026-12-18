# Dashboard Stunting Balita Jawa Barat

Mata Kuliah **Visualisasi Data** · **Kelompok 4**  
Yogi Fadli Sujila · Risna Febriana · Aulia Hassanah · Azfa Mahardika · M. Rafi Rendhani  
Dosen Pengampu: **Irfan Fadil S.Kom., M.Kom.**

Dashboard eksploratif untuk memantau prevalensi stunting, beban absolut, prioritas wilayah, determinan, dan kualitas data stunting balita di 27 kabupaten/kota Jawa Barat. Tampilan diadopsi dari UI referensi `contoh-UI` (gaya editorial krem–teal, mode dashboard ringkas dan laporan panjang, ECharts) dengan **12 dataset** proyek dan **narasi insight dinamis di setiap chart**.

## Struktur repositori

```text
apps/web/                 Frontend React + Vite + TypeScript + Tailwind v4 + ECharts
  src/components/         Chart, kartu KPI, peta, drawer, panel kualitas, metodologi
  src/lib/                metrics, storytelling (insight), stats, colors, API client
  src/data/dashboard.json Snapshot bundel untuk fallback instan
  public/data/            Snapshot JSON publik (dashboard.json, quality-report.json)
  public/geo/             GeoJSON 27 kab/kota (geoBoundaries, disederhanakan)
  e2e/                    Tes Playwright
services/api/             Backend FastAPI untuk Vercel (baca-saja)
supabase/migrations/      Skema snapshot berversi + RPC + RLS
etl/load_supabase.py      Upload snapshot + CSV mentah ke Supabase & aktivasi atomik
src/                      Pipeline data Python (wrangling, EDA, builder snapshot)
data/raw/                 12 dataset yang dianalisis
data/excluded/            10 dataset yang dieliminasi
data/processed/           tidy_long, panel, metadata, log anomali, centroid
data/geo/                 GeoJSON sumber & catatan lisensi
notebooks/, reports/      Notebook & laporan EDA offline
.github/workflows/        CI dan ETL ke Supabase
contoh-UI/                UI referensi (tidak dipakai runtime)
```

## Menjalankan frontend (lokal)

```powershell
cd apps/web
npm install
npm run dev
```

Buka `http://127.0.0.1:5173`. Perilaku sumber data:

- **Pengembangan (`npm run dev`):** default memakai snapshot JSON lokal agar tidak ada request API yang gagal. Untuk terhubung ke FastAPI lokal (`uvicorn` di port 8000), jalankan `VITE_USE_API=true npm run dev` (Vite mem-proxy `/api` ke `127.0.0.1:8000`); badge footer berubah menjadi **Data API**.
- **Produksi (`npm run build` di Vercel):** frontend memanggil `/api/v1/dashboard` (rewrite ke `stunting-api`) dan otomatis fallback ke snapshot JSON bila API gagal.
- Tidak ada kunci Supabase di frontend.

Perintah lain:

```powershell
npm test            # unit test Vitest (statistik + storytelling + KPI)
npm run build       # typecheck + build produksi ke apps/web/dist
npm run test:e2e    # Playwright E2E (menjalankan dev server port 4173)
```

## Backend API Python (FastAPI)

```powershell
cd services/api
pip install -r requirements.txt
python -m uvicorn app.main:app --reload --port 8000
```

- Dokumentasi interaktif: `http://127.0.0.1:8000/api/docs`
- Endpoint: `GET /api/v1/health`, `/api/v1/dashboard`, `/api/v1/meta`, `/api/v1/quality`, `/api/v1/regions/{kode}`
- Jika `SUPABASE_URL` + `SUPABASE_ANON_KEY` di-set, API memanggil RPC `get_dashboard()`. Jika gagal/tidak di-set, API memakai snapshot lokal `services/api/data/dashboard.json`.
- Tes: `python -m pytest services/api/tests -q`

## Pipeline data & snapshot

```powershell
python src/wrangling.py          # data/processed/*
python src/eda.py                # reports/tables + reports/figures
python src/build_geo.py          # public/geo/jabar-kabkota.geojson + centroid (butuh internet)
python src/build_dashboard_data.py  # snapshot dashboard.json untuk web & API
```

`build_dashboard_data.py` menulis snapshot ke:

- `apps/web/public/data/dashboard.json` (+ `quality-report.json`)
- `apps/web/src/data/dashboard.json` (fallback bundel)
- `services/api/data/dashboard.json` (+ `quality-report.json`)

Snapshot berisi `meta`, 27 `regions` (dengan centroid), 324 `records` (27 × 2014–2025; termasuk `posyanduAktif`), `province` (12 tahun), `quality` (12 dataset, 9 jenis flag/122 baris, 11 indikator cakupan, catatan tahun, panel 2025), dan `correlations` (Spearman utama, 2022–2024, mentah, per tahun, lag).

## Supabase (project baru, region Singapura)

1. Buat project Supabase region `ap-southeast-1` (Singapore).
2. Jalankan migrasi `supabase/migrations/0001_dashboard_snapshots.sql` (via `supabase db push` atau SQL Editor). Migrasi membuat tabel `dashboard_snapshots`, RLS tertutup untuk `anon`, RPC `get_dashboard()`, `activate_dashboard()`, dan bucket privat `dashboard-raw`.
3. Isi secrets GitHub Actions: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`.
4. Jalankan ETL: `python etl/load_supabase.py` (atau workflow **ETL Snapshot to Supabase**). Uji lokal tanpa jaringan: `python etl/load_supabase.py --dry-run`.
5. Isi environment Vercel API: `SUPABASE_URL`, `SUPABASE_ANON_KEY` (publishable key), opsional `ALLOWED_ORIGINS`.

`service_role` hanya dipakai ETL/GitHub Actions, tidak pernah di Vercel API atau frontend.

## Deploy Vercel (dua project)

| Project | Root directory | Konfigurasi |
|---|---|---|
| `stunting-web` | `apps/web` | Framework Vite; `vercel.json` me-rewrite `/api/*` ke API; cache header untuk `/geo/*` dan `/data/*` |
| `stunting-api` | `services/api` | FastAPI Python Function `api/index.py`; `.python-version` 3.12; `vercel.json` maxDuration 10 detik |

Langkah:

1. Push repo ke GitHub.
2. Import repo ke Vercel dua kali dengan root directory di atas.
3. Ganti domain tujuan rewrite di `apps/web/vercel.json` (`https://stunting-api.vercel.app/api/:path*`) sesuai domain project API Anda.
4. Set region fungsi Vercel ke **Singapore (`sin1`)** untuk API, dan environment variable API.
5. Deploy. Preview frontend dapat memakai API production (baca-saja) atau API preview.

Workflow CI (`.github/workflows/ci.yml`) menjalankan pipeline Python, dry-run ETL, tes API, unit test frontend, build, dan E2E. Workflow ETL (`.github/workflows/etl.yml`) berjalan saat `workflow_dispatch` atau perubahan `data/raw/**.csv` di `main`.

## Sorotan tampilan & analitik

- **Dua mode tampilan:** Dashboard ringkas (default, 4 KPI + 8 chart + modal perbesar) dan Laporan lengkap (section 01–06 + tabel + metodologi). Tombol di kanan atas untuk berpindah.
- **4 KPI final (mengikuti filter tahun, tipe wilayah, dan checkbox wilayah):** median prevalensi stunting (3,58% pada 2024; +0,18 poin vs 2023), total balita stunting (152.048; +14,6%), daerah prioritas provinsi (10 dari 27), **jumlah posyandu aktif** (52.226 unit; **+2.974 unit** vs 2023; footer `Tahun 2023: 49.252 unit`). Contoh filter Kota 2024: median 5,85%, total 28.894 balita, 2 dari 9 daerah prioritas, 7.836 posyandu aktif (+223 unit).
- **8 chart dengan insight narasi dinamis:** peta sebaran (Prevalensi / Jumlah balita / Prioritas / Perubahan), peringkat wilayah, kuadran prioritas (warna Kabupaten/Kota, label prioritas, label kuadran, median provinsi), tren stunting, scatter determinan, perubahan prevalensi, heatmap profil faktor risiko, korelasi Spearman + sensitivitas. Insight dihitung ulang mengikuti filter tahun, tipe wilayah, wilayah terpilih, indikator, dan mode.
- **Default “Jumlah Balita”:** peta sebaran default mode **Jumlah Balita** (choropleth beban absolut, skala warna kontinu), peringkat wilayah otomatis menjadi **Peringkat jumlah balita**, dan tab tren default **Jumlah Balita**. Reset filter mengembalikan peta/peringkat ke Jumlah Balita. Tab Persentase, mode Prevalensi/Prioritas/Perubahan tetap dapat dipilih manual.
- **Tab “Jumlah Balita” pada tren = combo bar + garis:** batang total balita stunting **2015–2024** untuk scope aktif (tahun tidak lengkap 2014 dan 2025 dikeluarkan dari chart; tahun terpilih disorot) di atasnya garis tren total; jika filter wilayah aktif ditambah garis putus-putus total provinsi. Klik batang 2019–2024 mengganti filter tahun global; insight menyebut total tahun terpilih, puncak 2016 (336.139), dan terendah 2023 (132.625).
- **Glossary tampil di UI:** `BBLR = Berat Badan Lahir Rendah · IMD = Inisiasi Menyusu Dini · BB/U = Berat Badan menurut Umur` di footer dashboard ringkas, section Determinan, Methodology, tooltip, dropdown, tabel, dan drawer wilayah.
- **Peta geospasial ECharts:** choropleth 27 kab/kota (default Jumlah Balita) + mode Prevalensi, Prioritas (gelembung jumlah balita), dan Perubahan; tooltip peta tidak lagi menampilkan catatan flag indikator lain (mis. koreksi BB/U atau BBLR nol pada Kab. Garut) — flag kualitas tetap ada di drawer, tabel, dan panel Kualitas Data; klik wilayah membuka drawer profil.
- **Kuadran prioritas:** warna titik mengikuti kuadran prioritas (Prioritas `#8f2430`, Prevalensi tinggi `#d48257`, Beban tinggi `#b4731f`, Lebih rendah `#77836b`) dengan legenda 4 kategori; label prioritas, garis median provinsi, tanpa chip label kuadran di sudut plot; sumbu Y log dengan tick 500–20 rb.
- **Filter global:** tahun (2019–2024), tipe wilayah (Kabupaten/Kota), multi-pilih wilayah, reset — KPI dan seluruh insight chart mengikuti filter.
- **Kualitas data transparan:** panel cakupan nilai valid 2019–2025*, 122 baris flag, koreksi ×1000 4 nilai BB/U 2024, outlier, dan tahun 2025 dipisahkan (prevalensi belum tersedia; sanitasi 100%, posyandu aktif turun 81,6%, IMD 3 daerah turun >30 poin).
- **Narasi bukan kausalitas:** korelasi dan insight selalu menegaskan asosiasi tingkat wilayah; indikator jumlah absolut diberi catatan ukuran wilayah.

## Catatan data & lisensi

- Indikator: **Open Data Jawa Barat** (12 dataset dipertahankan; 10 dataset dieliminasi dan dipindahkan ke `data/excluded/`; alasan di `data/processed/metadata_dataset.csv`).
- Batas wilayah: **geoBoundaries gbOpen IDN ADM2 (2020)**, sumber BPS/WFP/OCHA, lisensi **CC BY 3.0 IGO**; detail di `data/geo/SUMBER_DAN_LISENSI.txt`.
- Tiga seri `od_17107` hanya pembanding karena tumpang tindih dengan seri resmi stunting/BBU; tidak dipakai di chart utama.
- Angka agregat provinsi adalah median/total 27 kab/kota, tidak terbobot; `od_17108` (balita ditimbang) dieliminasi sehingga tidak ada denominator populasi balita.

## Laporan, pratinjau UI & notebook EDA

- `reports/ui-preview/` — `01-dashboard-ringkas.png`, `02-peta-prioritas.png`, `03-laporan-lengkap.png`, `04-profil-wilayah.png`, `05-tampilan-seluler.png`, `06-tren-jumlah-combo.png`, `07-filter-kota-kpi.png`, `08-laporan-prioritas.png`, `09-kuadran-ringkas.png`
- `reports/ringkasan_eda.md` — laporan EDA lengkap
- `notebooks/01_wrangling.ipynb`, `notebooks/02_eda.ipynb` — notebook sudah dieksekusi
- `reports/figures/` (12 PNG), `reports/tables/` (15 CSV), `reports/validasi_wrangling.json`

## Status verifikasi

- Unit test frontend (Vitest): 23 tes lulus (statistik, Spearman/p-value, KPI default & filter Kota/satu wilayah/kosong, combo tren, kuadran, storytelling, profil wilayah).
- E2E (Playwright): 6 skenario lulus (tampilan ringkas + KPI + glossary + insight, ganti mode peta & tahun, tab Jumlah combo + klik batang mengganti tahun, laporan + kualitas 2025 + drawer, filter tipe & checkbox wilayah memperbarui KPI, tampilan seluler tanpa overflow).
- API (pytest): 4 tes lulus (health, envelope + ETag/304, meta/quality/region).
- Build produksi frontend: lulus (`tsc --noEmit && vite build`); ETL loader lolos `--dry-run`.
