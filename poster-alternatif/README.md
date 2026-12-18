# Poster A3 Alternatif — Stunting Balita Jawa Barat 2024

Versi alternatif poster A3 portrait (297 × 420 mm) dengan pendekatan desain berbeda dari `poster/`: **dark masthead / laporan editorial** dengan hero gelap, kartu KPI putih yang menumpuk tepi hero, aksen coral–amber, kartu chart bergaris atas berwarna, serta susunan bento **Peta 7 / Peringkat 5** dan **Tren 5 / Prioritas 7**.

## Isi folder

| File | Keterangan |
|---|---|
| `index.html` | Poster alternatif final mandiri (CSS + inline SVG + font ter-embed, tanpa CDN). |
| `preview-a3.png` | Pratinjau resolusi tinggi (2244 × 3174 px). |
| `stunting-jabar-poster-a3.pdf` | Hasil cetak PDF A3 portrait 1 halaman. |
| `generate_poster.py` | Generator poster alternatif; memakai ulang data, helper, QR, dan font dari `poster/generate_poster.py`. |

## Perbedaan dengan versi utama (`poster/`)

- Tema terang-cream-grid diganti **hero hijau gelap penuh** + latar krem bertitik halus dan panel rekomendasi coral.
- Header 3 baris diganti judul 2 baris besar dengan aksen emas/salmon, metadata mata kuliah/kelompok/dosen di hero.
- KPI berwarna gelap diganti **kartu putih ber-border atas warna** yang menumpuk tepi bawah hero.
- Panel pertanyaan menjadi panel gelap kontras; kartu chart bersudut tegas dengan offset shadow dan garis aksen per chart.
- Susunan chart ditukar: Tren (5 kolom) di kiri dan Prioritas Penanganan lebar (7 kolom) di kanan; batang peringkat memakai aksen coral.
- Warna batang tren **seragam teal** (2015–2024; 2014 dan 2025 yang tidak lengkap dikeluarkan dari chart) dengan garis tren crimson dan label 2024.

## Cara mencetak

1. Buka `poster-alternatif/index.html` di Chrome/Edge lalu **Ctrl + P** (atau buka PDF-nya).
2. Pilih **A3**, **Portrait**, margins **None**, scale **100%**, aktifkan **Background graphics**.
3. Cetak atau **Save as PDF** — hasil tepat 1 halaman.

## Regenerasi

Dari root repo:

```powershell
python poster-alternatif/generate_poster.py
```

Generator membaca snapshot `apps/web/public/data/dashboard.json`, GeoJSON `apps/web/public/geo/jabar-kabkota.geojson`, dan font Inter dari `apps/web/node_modules`. QR code memakai pustaka Python `qrcode` bila terpasang.

## Tautan

- Dashboard: <https://stunting-jabar.vercel.app/>
- Repositori: <https://github.com/YogiFadliSujila/stunting-jabar>

Sumber data: Open Data Jawa Barat (12 dataset, 2014–2025) dan geoBoundaries gbOpen IDN ADM2 2020 (CC BY 3.0 IGO). Snapshot: 18 Desember 2026.
