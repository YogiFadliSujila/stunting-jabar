# Poster A3 — Dashboard Stunting Balita Jawa Barat 2024

Folder ini berisi poster infografis A3 portrait (297 × 420 mm) dari proyek **Dashboard Stunting Balita Jawa Barat** — Kelompok 4, Mata Kuliah Visualisasi Data, Dosen Pengampu Irfan Fadil S.Kom., M.Kom.

## Isi folder

| File | Keterangan |
|---|---|
| `index.html` | Poster final mandiri (CSS + inline SVG + font ter-embed, tanpa CDN). Buka langsung di browser. |
| `preview-a3.png` | Pratinjau resolusi tinggi (2244 × 3174 px). |
| `stunting-jabar-poster-a3.pdf` | Hasil cetak PDF A3 portrait 1 halaman. |
| `generate_poster.py` | Generator poster dari snapshot data proyek + GeoJSON. |

## Cara mencetak

1. Buka `poster/index.html` di Chrome/Edge lalu **Ctrl + P** (atau buka `stunting-jabar-poster-a3.pdf`).
2. Pilih **A3**, orientasi **Portrait**.
3. Margins: **None**; Scale: **100%**; aktifkan **Background graphics**.
4. Cetak atau **Save as PDF** — hasil harus tepat 1 halaman.

Latar krem, grid, dan warna chart sudah memakai `print-color-adjust: exact` dan `@page { size: A3 portrait; margin: 0; }`.

## Regenerasi poster

Dari root repo:

```powershell
python poster/generate_poster.py
```

Generator membaca:

- `apps/web/public/data/dashboard.json` — KPI, 27 kab/kota, tren jumlah 2015–2024 (chart; 2014 dan 2025 yang tidak lengkap dikeluarkan dari chart), kuadran, kualitas data.
- `apps/web/public/geo/jabar-kabkota.geojson` — batas wilayah 27 kab/kota.
- `apps/web/node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2` — font di-embed ke HTML.

QR code dibuat otomatis dengan pustaka Python `qrcode` bila terpasang (`pip install qrcode`); tanpa pustaka tersebut poster tetap dibuat tanpa QR. Jika data snapshot berubah, jalankan ulang generator dan perbarui PDF/pratinjau bila perlu.

## Tautan

- Dashboard: <https://stunting-jabar.vercel.app/>
- Repositori: <https://github.com/YogiFadliSujila/stunting-jabar>

Sumber data: Open Data Jawa Barat (12 dataset, 2014–2025) dan geoBoundaries gbOpen IDN ADM2 2020 (CC BY 3.0 IGO). Snapshot yang dipakai: 18 Desember 2026.
