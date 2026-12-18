# Ringkasan Analisis Data Eksploratif (EDA)
## Stunting Balita di Jawa Barat, 2014–2025

**Fokus analisis:** stunting balita di 27 kabupaten/kota Provinsi Jawa Barat, dengan **panel utama 2019–2024** dan **tahun 2025 ditampilkan terpisah** karena indikasi masalah kualitas data.

**Keluaran pendukung:**
- Notebook: `notebooks/01_wrangling.ipynb`, `notebooks/02_eda.ipynb`
- Data bersih: `data/processed/`
- Gambar: `reports/figures/`
- Tabel: `reports/tables/`

---

## 1. Ruang lingkup dan seleksi dataset

Dari 22 file awal, **12 file dipertahankan** di `data/raw/` dan **10 file dieliminasi** dengan dipindahkan ke `data/excluded/` (isi file tidak diubah). Alasan lengkap per file tercatat di `data/processed/metadata_dataset.csv`.

**12 file yang dianalisis (14 seri sumber + 1 seri turunan):**

| Kelompok | Indikator | File |
|---|---|---|
| Inti stunting & status gizi | Jumlah balita stunting | `jumlah_balita_stunting_berdasarkan_kabupaten_kota_di.csv` |
| Inti stunting & status gizi | Persentase balita stunting | `od_17148_persentase_balita_stunting__kabupatenkota_v3.csv` |
| Inti stunting & status gizi | Balita pendek, kurus, gizi kurang | `od_17107_jml_balita__kategori_balita_gizi_buruk_v5.csv` |
| Inti stunting & status gizi | Balita kurang gizi BB/U | `od_17474_jml_balita_kurang_gizi_dengan_indeks_bbu_brdsrkn_k_v1.csv` |
| Determinan langsung | BBLR | `od_17554_persentase_bayi_berat_badan_lahir_rendah_bblr_brds_v2.csv` |
| Determinan langsung | ASI eksklusif | `od_17369_persentase_pemberian_air_susu_ibu_asi_eksklusif_pa_v3.csv` |
| Determinan langsung | IMD | `od_17558_persentase_bayi_menerima_inisiasi_menyusui_dini_im_v3.csv` |
| Determinan langsung | Sanitasi layak | `od_17398_persentase_keluarga_dengan_akses_sanitasi_layak_ja_v1.csv` |
| Determinan langsung | Kasus diare balita | `od_17577_jml_kasus_diare_pada_balita_dilayani_brdsrkn_kabup_v1.csv` |
| Layanan & kapasitas gizi | Posyandu aktif | `od_17390_jumlah_posyandu_aktif_berdasarkan_kabupatenkota_v3.csv` |
| Layanan & kapasitas gizi | Total posyandu | `od_18539_jml_pos_pelayanan_terpadu_posyandu_brdsrkn_kabupat_v1.csv` |
| Layanan & kapasitas gizi | Tenaga kesehatan gizi | `17167_jumlah_tenaga_kesehatan_gizi_berdasarkan_kabupa.csv` |

**10 file yang dieliminasi:** kunjungan ibu hamil K1/K4/K6, persalinan di fasyankes, tablet zat besi ibu hamil, jumlah balita ditimbang (keputusan analis), jumlah ibu hamil, perkiraan ibu hamil komplikasi, jumlah bayi baru lahir, jumlah bayi <6 bulan penerima ASI eksklusif (duplikasi konstruk), jumlah puskesmas, dan jumlah bidan.

**Cakupan panel:**

| Periode | Cakupan | Keterangan |
|---|---|---|
| 2014–2018 | Bervariasi menurut indikator | Tren jangka panjang; 2014 memiliki 2 daerah di-flag pada stunting |
| **2019–2024** | **Lengkap 12 file** | **Panel utama: 27 kab/kota × 6 tahun = 162 observasi kab/kota-tahun** |
| 2025 | 10 dari 12 file | Ditampilkan terpisah; prevalensi 2025 dan seri `od_17107` belum tersedia |

---

## 2. Wrangling dan kualitas data

### 2.1 Ringkasan pembersihan

| Aspek | Hasil |
|---|---|
| File digunakan / dieliminasi | 12 / 10 file |
| Master wilayah | 27 kab/kota (18 kabupaten, 9 kota) |
| Seri indikator | 14 seri sumber + 1 seri turunan (rasio posyandu aktif) |
| `tidy_long.csv` | 3.321 baris (3.132 baris sumber + 189 baris turunan) |
| `panel_kabupaten_tahun.csv` | 324 baris (27 kab/kota × 12 tahun, 2014–2025) |
| Duplikat kunci | 0 di tidy, 0 di panel |
| Flag kualitas | 122 baris: 91 sel sumber + 31 sel turunan |

Aturan pembersihan utama (nilai mentah selalu dipertahankan di `nilai_mentah` dan `nilai_teks_asli`; detail di `data/processed/log_anomali.csv`):

1. **Koma desimal:** 24 baris sanitasi 2024 dinormalkan ke titik sebelum dikonversi numerik.
2. **Desimal bergeser (×1000):** empat nilai `od_17474` 2024 dikoreksi dan ditandai: Kabupaten Garut 14,962 → 14.962; Karawang 5,964 → 5.964; Bekasi 5,845 → 5.845; Bandung Barat 8,001 → 8.001.
3. **Persentase di luar 0–100:** 7 sel dikosongkan dari `nilai_analisis` (ASI 4, IMD 1, sanitasi 2).
4. **Nol mencurigakan:** 21 sel dikosongkan (stunting 4 — 2 jumlah dan 2 persentase, BBLR 8, tenaga gizi 4, sanitasi 2, ASI 1, posyandu aktif 2019 2).
5. **Outlier ekstrem:** BBLR Kota Banjar 2021 (21%) dan total posyandu Kabupaten Cirebon 2019 (3 unit) dikosongkan.
6. **Rasio posyandu aktif/total:** dikosongkan bila komponen tidak valid (Kabupaten Cirebon 2019; posyandu aktif nol di Sukabumi dan Kota Cirebon 2019) atau rasio >1 (Kabupaten Kuningan 2021: 1.346 aktif / 1.136 total).
7. **Tahun 2025:** sanitasi (27 daerah = 100), posyandu aktif (27 daerah turun drastis, 5 nol), dan IMD (3 daerah turun >30 poin) ditandai dan dikosongkan dari `nilai_analisis`; nilai mentah tetap tersedia untuk audit.

Pada panel utama 2019–2024, **20 dari 2.268 sel sumber** dikosongkan karena flag (BBLR 9, ASI 3, sanitasi 3, posyandu aktif 2, IMD 1, tenaga gizi 1, total posyandu 1); 4 sel rasio posyandu juga dikosongkan. Sebaran cakupan nilai valid per indikator dan tahun disajikan pada Gambar 1.

![Cakupan nilai valid per indikator dan tahun](figures/fig01_cakupan_nilai_valid.png)

### 2.2 Catatan penting: tumpang tindih seri `od_17107`

Pemeriksaan konsistensi antarindikator menemukan bahwa tiga kategori pada `od_17107` tidak konsisten sepanjang waktu:

| Kategori `od_17107` | Kecocokan dengan seri lain | Implikasi |
|---|---|---|
| `BALITA PENDEK` | Identik dengan jumlah stunting resmi pada 2022–2024 (81/81), tetapi hanya 12/81 pada 2019–2021 | Tidak dipakai sebagai outcome; hanya pembanding |
| `BALITA KURUS` | Identik dengan balita kurang gizi BB/U (`od_17474`) pada 2021–2024 setelah koreksi 2024; berbeda pada 2019–2020 | Tidak dapat diperlakukan sebagai wasting independen; pembanding |
| `BALITA GIZI KURANG` | Identik dengan `od_17474` pada 2019–2020 (54/54), berbeda pada 2021–2024 | Pembanding; bukan indikator utama |

Karena itu, **korelasi inti menggunakan `balita_kurang_gizi_bbu` (BB/U) saja** sebagai indikator komorbiditas gizi, bukan ketiga kategori `od_17107`. Prevalensi stunting memakai persentase resmi `od_17148`, bukan hasil hitung ulang dari jumlah/ditimbang (dan `od_17108` memang sudah dieliminasi).

---

## 3. Tren stunting 2014–2025

![Tren stunting balita Jawa Barat 2014–2025](figures/fig03_tren_stunting.png)

| Tahun | Total balita stunting | Daerah valid | Median prevalensi (%) | Mean (%) |
|---:|---:|---:|---:|---:|
| 2014 | 371.989* | 25 | 10,43* | 10,95 |
| 2015 | 324.665 | 27 | 9,72 | 10,47 |
| 2016 | 336.139 | 27 | 9,94 | 10,13 |
| 2017 | 263.972 | 27 | 9,39 | 9,61 |
| 2018 | 224.525 | 27 | 7,91 | 8,94 |
| 2019 | 226.436 | 27 | 7,60 | 8,05 |
| 2020 | 276.069 | 27 | 10,23 | 9,98 |
| 2021 | 206.514 | 27 | 5,90 | 7,30 |
| 2022 | 180.042 | 27 | 4,78 | 6,03 |
| 2023 | 132.625 | 27 | 3,40 | 4,90 |
| 2024 | 152.048 | 27 | 3,58 | 5,44 |
| 2025 | 190.241 | 27 | — | — |

\*2014: Sumedang dan Indramayu bernilai 0 pada jumlah dan persentase sehingga di-flag; total/median 2014 hanya dari 25 daerah valid.

**Interpretasi:**
- **2014–2023 menurun tajam.** Total balita stunting turun 59,1% dari 2015 (324.665) ke 2023 (132.625); median prevalensi turun dari 9,72% ke 3,40% (−6,32 poin). Pada 2019–2023, total turun 41,4% dan median turun 4,20 poin.
- **Lonjakan 2020** (total 276.069; median 10,23%) diikuti penurunan tajam 2021. Pola ini perlu dibaca hati-hati karena kemungkinan gangguan pelaporan masa pandemi.
- **Pembalikan arah 2024–2025.** Total naik 14,6% pada 2024 (132.625 → 152.048) dan kembali naik 25,1% pada 2025 (152.048 → 190.241; 26 dari 27 daerah naik). Median prevalensi 2024 juga naik tipis dari 3,40% ke 3,58% (+0,18 poin; +5,3% relatif).
- **Prevalensi 2025 belum tersedia**, sehingga kenaikan jumlah 2025 belum dapat dipisahkan antara kenaikan prevalensi, perubahan cakupan, atau perbaikan pelaporan.

---

## 4. Determinan dan layanan gizi, 2019–2024

![Tren determinan dan layanan 2019–2024](figures/fig04_tren_determinan_2019_2024.png)

| Indikator (agregasi) | 2019 | 2024 | Perubahan | n valid 2019 → 2024 |
|---|---:|---:|---:|---|
| BBLR (median %) | 3,00 | 3,27 | +0,27 poin (+9,0%) | 27 → 26 |
| ASI eksklusif (median %) | 66,60 | 80,36 | +13,76 poin (+20,7%) | 26 → 27 |
| IMD (median %) | 85,84 | 87,27 | +1,43 poin (+1,7%) | 27 → 27 |
| Sanitasi layak (median %) | 77,50 | 95,78 | +18,28 poin (+23,6%) | 24 → 27 |
| Rasio posyandu aktif (median) | 0,658 | 1,000 | +0,342 (+52,0%) | 24 → 27 |
| Tenaga kesehatan gizi (total) | 2.043 | 3.036 | +993 (+48,6%) | 27 → 27 |
| Balita kurang gizi BB/U (total) | 166.195 | 182.833 | +16.638 (+10,0%) | 27 → 27 |
| Kasus diare balita (total) | 384.750 | 214.458 | −170.292 (−44,3%) | 27 → 27 |

**Catatan:** persentase/rasio memakai median 27 kab/kota, sedangkan jumlah memakai total. Nilai yang di-flag dikeluarkan. Penurunan kasus diare 2019–2024 (terutama 2020–2021) kemungkinan besar dipengaruhi penurunan pelaporan/akses layanan selama pandemi, bukan semata penurunan kejadian.

---

## 5. Disparitas wilayah dan prioritas 2024

![Peringkat prevalensi stunting 2024](figures/fig05_ranking_stunting_2024.png)

**Prevalensi 2024 — lima tertinggi:**

| Peringkat | Kabupaten/Kota | Prevalensi (%) | Jumlah balita stunting |
|---:|---|---:|---:|
| 1 | Kota Tasikmalaya | 17,08 | 7.190 |
| 2 | Kota Cirebon | 13,04 | 2.218 |
| 3 | Kabupaten Garut | 11,67 | 21.806 |
| 4 | Kabupaten Tasikmalaya | 9,20 | 9.686 |
| 5 | Kabupaten Sukabumi | 8,98 | 17.463 |

**Lima terendah:** Kabupaten Subang 1,60%; Kabupaten Bekasi 1,70%; Kabupaten Purwakarta 1,77%; Kabupaten Karawang 1,81%; Kabupaten Bogor 1,91%.

**Kabupaten vs Kota (2024):** median kota 5,85% (n=9) vs kabupaten 2,81% (n=18); rata-rata 6,94% vs 4,69%. Namun total balita stunting jauh lebih besar di kabupaten: **123.154 (81,0%)** vs kota **28.894 (19,0%)**.

![Heatmap prevalensi stunting 2019–2024](figures/fig06_heatmap_stunting_2019_2024.png)

![Sebaran prevalensi antar tahun dan jenis wilayah](figures/fig07_sebaran_jenis_wilayah.png)

### 5.1 Kuadran prioritas 2024

Sepuluh daerah berada di atas median untuk **prevalensi** (3,58%) sekaligus **jumlah** balita stunting (3.641):

| Kabupaten/Kota | Prevalensi 2024 (%) | Jumlah 2024 |
|---|---:|---:|
| Kota Tasikmalaya | 17,08 | 7.190 |
| Kabupaten Garut | 11,67 | 21.806 |
| Kabupaten Tasikmalaya | 9,20 | 9.686 |
| Kabupaten Sukabumi | 8,98 | 17.463 |
| Kabupaten Bandung | 8,87 | 21.362 |
| Kota Bandung | 8,85 | 8.172 |
| Kabupaten Sumedang | 7,32 | 5.120 |
| Kabupaten Kuningan | 6,08 | 4.280 |
| Kabupaten Cirebon | 5,93 | 8.910 |
| Kabupaten Bandung Barat | 4,95 | 5.827 |

![Kuadran prioritas 2024](figures/fig08_prioritas_2024.png)

**Catatan:** Kabupaten Bogor, Bekasi, dan Karawang memiliki prevalensi rendah tetapi beban absolut besar karena jumlah penduduk/balita besar; daerah seperti ini tetap penting untuk intervensi berbasis volume.

### 5.2 Perubahan 2019 → 2024

| Arah | Daerah | Perubahan |
|---|---|---:|
| Turun terbesar | Kabupaten Pangandaran | 21,67% → 1,95% (−19,72 poin) |
| Turun terbesar | Kabupaten Indramayu | 15,39% → 2,49% (−12,90 poin) |
| Turun terbesar | Kota Bekasi | 10,69% → 2,89% (−7,80 poin) |
| Turun terbesar | Kota Cimahi | 9,06% → 2,76% (−6,30 poin) |
| Turun terbesar | Kabupaten Tasikmalaya | 15,06% → 9,20% (−5,86 poin) |
| Naik terbesar | Kabupaten Garut | 4,80% → 11,67% (+6,87 poin) |
| Naik terbesar | Kota Tasikmalaya | 10,95% → 17,08% (+6,13 poin) |
| Naik terbesar | Kota Bandung | 6,53% → 8,85% (+2,32 poin) |
| Naik terbesar | Kota Cirebon | 11,21% → 13,04% (+1,83 poin) |
| Naik terbesar | Kabupaten Bandung | 7,32% → 8,87% (+1,55 poin) |

Kenaikan pada 2024 terutama terjadi di **Kota Tasikmalaya** (8,11% → 17,08%; +8,97 poin), Kota Bandung (+3,86 poin), Kabupaten Bandung (+3,16 poin), Kota Sukabumi (+2,78 poin), dan Kabupaten Garut (+2,05 poin).

---

## 6. Hubungan antarindikator

Korelasi memakai **Spearman** pada panel 2019–2024 (pairwise complete; n = 153–162). `stunting_jumlah` tidak disertakan karena sangat dipengaruhi ukuran wilayah; tiga seri `od_17107` juga tidak disertakan karena tumpang tindih.

![Matriks korelasi Spearman](figures/fig09_korelasi_spearman.png)

| Indikator | n | ρ dengan prevalensi stunting | p-value | Arah |
|---|---:|---:|---:|---|
| BBLR | 153 | **+0,216** | 0,007 | Positif, lemah |
| Balita kurang gizi BB/U | 162 | **+0,207** | 0,008 | Positif, lemah |
| Tenaga kesehatan gizi | 161 | **−0,183** | 0,020 | Negatif, sangat lemah |
| Kasus diare balita | 162 | −0,121 | 0,124 | Tidak signifikan |
| Sanitasi layak | 159 | −0,110 | 0,167 | Tidak signifikan |
| IMD | 161 | −0,089 | 0,262 | Tidak signifikan |
| Rasio posyandu aktif | 158 | −0,048 | 0,552 | Tidak signifikan |
| ASI eksklusif | 159 | −0,038 | 0,637 | Tidak signifikan |

![Scatter determinan terpilih vs prevalensi stunting](figures/fig10_scatter_determinan.png)

**Temuan dan kehati-hatian interpretasi:**
- **BBLR dan balita kurang gizi BB/U** adalah dua determinan yang paling konsisten berasosiasi positif dengan prevalensi stunting, meskipun kekuatannya lemah.
- **Tenaga kesehatan gizi** berasosiasi negatif lemah dan signifikan pada panel utama, tetapi **tidak signifikan pada 2022–2024** (ρ = −0,121; p = 0,281). Karena indikator ini berupa jumlah absolut, korelasi negatif dapat mencerminkan daerah berpenduduk besar yang memiliki lebih banyak tenaga gizi sekaligus prevalensi stunting lebih rendah, bukan efek protektif langsung.
- **ASI eksklusif, IMD, sanitasi, diare, dan rasio posyandu aktif** tidak menunjukkan asosiasi kuat dan stabil secara cross-sectional. Untuk diare, jumlah kasus absolut sangat dipengaruhi ukuran wilayah dan pelaporan.

### 6.1 Sensitivitas dan lag sederhana

| Indikator | ρ utama 2019–2024 | ρ 2022–2024 | ρ mentah 2019–2024 |
|---|---:|---:|---:|
| BBLR | **0,216** (p=0,007) | **0,348** (p=0,003) | 0,216 (p=0,006) |
| Balita kurang gizi BB/U | **0,207** (p=0,008) | **0,361** (p=0,001) | 0,220 (p=0,005) |
| Tenaga kesehatan gizi | −0,183 (p=0,020) | −0,121 (p=0,281) | −0,196 (p=0,012) |
| Kasus diare balita | −0,121 (p=0,124) | −0,136 (p=0,227) | −0,121 (p=0,124) |
| Sanitasi layak | −0,110 (p=0,167) | 0,022 (p=0,848) | −0,098 (p=0,215) |
| IMD | −0,089 (p=0,262) | −0,016 (p=0,886) | −0,075 (p=0,340) |
| Rasio posyandu aktif | −0,048 (p=0,552) | −0,080 (p=0,476) | −0,062 (p=0,435) |
| ASI eksklusif | −0,038 (p=0,637) | 0,044 (p=0,699) | −0,042 (p=0,594) |

![Sensitivitas korelasi](figures/fig12_sensitivitas_korelasi.png)

**Lag sederhana** (determinan tahun t → prevalensi stunting tahun t+1; gabungan 2022→2023 dan 2023→2024):
- BBLR: ρ = **0,455** (p = 0,001; n = 47)
- Balita kurang gizi BB/U: ρ = **0,301** (p = 0,027; n = 54)
- Indikator lain: |ρ| ≤ 0,22 dan tidak signifikan pada α = 5%.

Ini adalah analisis eksploratif ekologis; **tidak dapat menetapkan kausalitas**. Namun konsistensi arah BBLR dan BBU di berbagai spesifikasi memperkuat keduanya sebagai kandidat prioritas untuk analisis lanjutan.

---

## 7. Tahun 2025: perbandingan terpisah dan indikasi masalah kualitas

![Perbandingan 2025 terpisah](figures/fig11_2025_terpisah.png)

| Indikator (agregasi) | 2024 | 2025 | Status |
|---|---:|---:|---|
| Jumlah balita stunting (total) | 152.048 | 190.241 | +25,1%; 26/27 daerah naik |
| Persentase stunting (median) | 3,58% | — | Tidak tersedia |
| Balita kurang gizi BB/U (total) | 182.833 | 168.685 | −7,7% |
| BBLR (median) | 3,27% | 3,47% | +0,20 poin |
| ASI eksklusif (median) | 80,36% | 87,55% | +7,19 poin |
| IMD (median) | 87,27% | 94,76%* | 3 daerah turun drastis dan di-flag |
| Sanitasi layak (median) | 95,78% | 100,00% (mentah) | 27/27 = 100; di-flag |
| Kasus diare balita (total) | 214.458 | 192.073 | −10,4% |
| Posyandu aktif (total) | 52.226 | 9.590 (mentah) | −81,6%; 5 daerah nol; di-flag |
| Rasio posyandu aktif (median) | 1,00 | 0,12 (mentah) | di-flag |
| Total posyandu (total) | 53.405 | 53.764 | +0,7% |
| Tenaga kesehatan gizi (total) | 3.036 | 3.082 | +1,5% |

\* Median IMD 2025 dari 24 daerah valid; median mentah 27 daerah = 94,55%.

**Indikasi masalah 2025:**
1. **Sanitasi layak = 100% di 27 kab/kota** — sangat tidak wajar dibanding sebaran 2024 (34,56–100%; median 95,78%) dan seluruh deret 2014–2024; di-flag sebagai indikasi placeholder.
2. **Posyandu aktif turun 81,6%** (52.226 → 9.590), dengan 5 daerah bernilai nol dan rasio mentah median turun dari 1,00 ke 0,12; semua nilai 2025 di-flag.
3. **IMD tiga daerah turun >30 poin:** Kota Cimahi (91,97 → 15,02), Kabupaten Bandung Barat (97,51 → 27,01), Kota Tasikmalaya (85,07 → 46,50); dikosongkan dari `nilai_analisis`.
4. **Jumlah stunting naik di 26/27 daerah.** Kenaikan ekstrem: Kota Cimahi 810 → 3.604 (+344,9%), Kota Bogor 1.588 → 4.516 (+184,4%), Kabupaten Ciamis 1.689 → 4.514 (+167,3%). Satu-satunya daerah turun adalah Kota Tasikmalaya (7.190 → 5.789; −19,5%). Tanpa prevalensi 2025, kenaikan ini belum dapat dimaknai sebagai kenaikan prevalensi riil.

---

## 8. Sintesis

1. **Stunting menurun substansial 2014–2023, tetapi 2024–2025 menunjukkan pembalikan arah.** Median prevalensi turun dari 7,60% (2019) ke 3,40% (2023) lalu 3,58% (2024); total balita stunting naik 14,6% pada 2024 dan 25,1% pada 2025.
2. **Ketimpangan wilayah tinggi.** Kota Tasikmalaya (17,08%), Kota Cirebon (13,04%), dan Kabupaten Garut (11,67%) memiliki prevalensi tertinggi pada 2024. Sepuluh daerah berada di kuadran prioritas (prevalensi dan beban absolut sama-sama di atas median).
3. **BBLR dan balita kurang gizi BB/U** adalah determinan yang paling konsisten berasosiasi positif dengan stunting (ρ = 0,22 dan 0,21 pada panel utama; menguat pada 2022–2024 dan analisis lag).
4. **Faktor perlindungan dan layanan belum menunjukkan asosiasi kuat/stabil secara cross-sectional.** Keterbatasan denominator dan sifat ekologis data membatasi interpretasi, terutama untuk indikator berbasis jumlah absolut (diare, tenaga gizi).
5. **Data 2025 belum dapat digabung ke tren utama.** Prevalensi 2025 belum tersedia; sanitasi, posyandu aktif, dan IMD di tiga daerah menunjukkan anomali besar.

### Keterbatasan
- Data agregat kab/kota (ekologis); korelasi bukan hubungan kausal individu.
- Panel 27 kab/kota × 6 tahun (162 observasi) dengan observasi berulang dalam daerah yang sama; kekuatan statistik terbatas untuk asosiasi lemah.
- Tidak semua determinan memiliki denominator populasi balita; beberapa indikator berupa jumlah absolut.
- Nilai yang di-flag dikosongkan dari analisis utama; analisis sensitivitas dengan nilai mentah disajikan, tetapi kualitas pelaporan sumber tetap membatasi.
- Tahun 2025 belum memiliki prevalensi stunting dan sebagian indikator tidak tersedia atau rusak.

### Rekomendasi
1. **Verifikasi sumber** untuk angka 2024–2025 yang melonjak (Kota Tasikmalaya, Kota Cimahi, Kota Bogor, Kabupaten Ciamis) dan untuk indikator 2025 yang di-flag.
2. **Prioritaskan 10 daerah kuadran prioritas**, dengan perhatian khusus pada pencegahan BBLR dan penanganan balita kurang gizi BB/U.
3. **Lengkapi denominator** (jumlah balita, sasaran posyandu, cakupan penimbangan) sebelum menilai efektivitas layanan berbasis jumlah absolut.
4. **Analisis lanjutan** disarankan memakai model data panel/spasial dengan efek daerah dan tahun, serta uji lag yang lebih panjang; tahun 2025 jangan dicampur tanpa koreksi kualitas.

---

## 9. Daftar keluaran

| Lokasi | Isi |
|---|---|
| `data/raw/` | 12 CSV yang dianalisis |
| `data/excluded/` | 10 CSV yang dieliminasi (tidak diubah) |
| `data/processed/master_wilayah.csv` | Master 27 kab/kota |
| `data/processed/metadata_dataset.csv` | Katalog 22 dataset: status, alasan, lokasi |
| `data/processed/metadata_indikator.csv` | 15 seri indikator: definisi, peran, cakupan, jumlah flag |
| `data/processed/tidy_long.csv` | Data panjang 3.321 baris dengan nilai mentah, analisis, flag |
| `data/processed/panel_kabupaten_tahun.csv` | Panel lebar 324 baris (27 kab/kota × 2014–2025) |
| `data/processed/log_anomali.csv` | 122 baris sel yang di-flag beserta tindakan dan alasan |
| `reports/validasi_wrangling.json` | Ringkasan validasi otomatis |
| `reports/figures/` | 12 gambar PNG |
| `reports/tables/` | 15 tabel ringkasan CSV |
| `notebooks/01_wrangling.ipynb` | Notebook wrangling dan validasi |
| `notebooks/02_eda.ipynb` | Notebook EDA dengan narasi dan output |
| `src/wrangling.py`, `src/eda.py` | Pipeline yang dapat dijalankan ulang |
