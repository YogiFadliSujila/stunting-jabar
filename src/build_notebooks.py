"""Bangun notebook 01_wrangling.ipynb dan 02_eda.ipynb (tanpa menjalankan)."""

from pathlib import Path

import nbformat as nbf

BASE = Path(__file__).resolve().parents[1]
NB_DIR = BASE / "notebooks"
NB_DIR.mkdir(exist_ok=True)


def md(text: str):
    return nbf.v4.new_markdown_cell(text.strip("\n"))


def code(text: str):
    return nbf.v4.new_code_cell(text.strip("\n"))


# ===========================================================================
# Notebook 01 — Wrangling
# ===========================================================================
cells01 = [
    md(
        """
# 01 — Wrangling Data Stunting Balita Jawa Barat

Notebook ini menjalankan dan mendokumentasikan pipeline wrangling untuk **12 dataset** yang dipertahankan dalam analisis stunting balita Jawa Barat.

- **12 file** yang dipakai berada di `data/raw/`; **10 file** yang dieliminasi sudah dipindahkan ke `data/excluded/` dan tidak dibaca pipeline. Isi file mentah tidak diubah.
- Logika lengkap berada di `src/wrangling.py`; notebook ini menjalankan pipeline dan memeriksa outputnya.
- Fokus analisis: stunting balita (outcome), determinan langsung, komplikasi gizi terkait, dan kapasitas layanan gizi.

**Output utama:** `master_wilayah.csv`, `metadata_dataset.csv`, `metadata_indikator.csv`, `tidy_long.csv`, `panel_kabupaten_tahun.csv`, `log_anomali.csv`.
"""
    ),
    code(
        """
from pathlib import Path
import json
import sys

import numpy as np
import pandas as pd
from IPython.display import display

pd.set_option('display.max_columns', 40)
pd.set_option('display.width', 180)
pd.set_option('display.max_colwidth', 70)

BASE = next(p for p in [Path.cwd(), *Path.cwd().parents] if (p / 'src' / 'wrangling.py').exists())
sys.path.insert(0, str(BASE / 'src'))
import wrangling as wr

print('BASE:', BASE)
"""
    ),
    md(
        """
## 1. Jalankan pipeline wrangling

Pipeline memverifikasi bahwa `data/raw/` berisi 12 file dan `data/excluded/` berisi 10 file sesuai katalog, membaca 12 file tersebut, menerapkan aturan pembersihan, lalu menulis output ke `data/processed/`.
"""
    ),
    code(
        """
summary = wr.run_wrangling(verbose=True)
"""
    ),
    md(
        """
## 2. Katalog dataset: 12 digunakan, 10 dieliminasi

`metadata_dataset.csv` mencatat seluruh 22 file, status, alasan, dan lokasinya. Dataset yang dieliminasi tetap terdokumentasi meskipun tidak masuk pipeline analisis.
"""
    ),
    code(
        """
meta = pd.read_csv(BASE / 'data/processed/metadata_dataset.csv')
display(meta['status'].value_counts().rename_axis('status').to_frame('jumlah_file'))
display(meta[['no', 'nama_file', 'status', 'kelompok', 'indikator_utama', 'jumlah_baris', 'tahun_min', 'tahun_max', 'jumlah_kabupaten_kota']])

print('\\nDataset yang dipindahkan ke data/excluded/:')
display(meta.loc[meta['status'] == 'dieliminasi', ['nama_file', 'kelompok', 'alasan', 'lokasi_file']].reset_index(drop=True))
"""
    ),
    md(
        """
## 3. Master wilayah

Master wilayah berisi 27 kab/kota di Provinsi Jawa Barat. Kode wilayah disimpan sebagai string 4 digit; nama wilayah ditampilkan dalam format Title Case untuk keperluan visualisasi.
"""
    ),
    code(
        """
master = pd.read_csv(BASE / 'data/processed/master_wilayah.csv', dtype={'kode_kabupaten_kota': str})
print('Shape master:', master.shape)
display(master['jenis_wilayah'].value_counts().to_frame('jumlah'))
display(master[['kode_provinsi', 'nama_provinsi', 'kode_kabupaten_kota', 'nama_wilayah', 'jenis_wilayah']].head(8))
"""
    ),
    md(
        """
## 4. Hasil tidy long dan panel lebar

- `tidy_long.csv`: satu baris per `kab/kota × tahun × indikator` (termasuk seri turunan rasio posyandu aktif), memuat nilai mentah, nilai analisis, dan flag.
- `panel_kabupaten_tahun.csv`: satu baris per `kab/kota × tahun` (2014–2025), kolom berisi `nilai_analisis`; `dalam_panel_utama=True` untuk 2019–2024.

Dengan 12 file yang dipertahankan, **semua 12 file lengkap untuk 2019–2024** (27 kab/kota × 6 tahun = 162 observasi kab/kota-tahun).
"""
    ),
    code(
        """
tidy = pd.read_csv(BASE / 'data/processed/tidy_long.csv', dtype={'kode_kabupaten_kota': str})
panel = pd.read_csv(BASE / 'data/processed/panel_kabupaten_tahun.csv', dtype={'kode_kabupaten_kota': str})
meta_ind = pd.read_csv(BASE / 'data/processed/metadata_indikator.csv')

print('tidy_long:', tidy.shape, '| panel:', panel.shape, '| seri indikator:', meta_ind['id_indikator'].nunique())
print('Panel utama 2019–2024:', int(panel['dalam_panel_utama'].sum()), 'baris kab/kota-tahun')
print('Baris sumber pada panel utama:', summary['main_panel_source_rows'])
display(panel.loc[panel['dalam_panel_utama'], ['nama_wilayah', 'tahun', 'stunting_persen', 'stunting_jumlah', 'balita_kurang_gizi_bbu', 'bblr_persen', 'asi_eksklusif_persen', 'sanitasi_layak_persen', 'posyandu_aktif_rasio']].head(6))
"""
    ),
    md(
        """
## 5. Aturan pembersihan dan contoh flag

Aturan utama yang diterapkan (nilai mentah selalu dipertahankan di `nilai_mentah` dan `nilai_teks_asli`):

1. **Koma desimal** pada 24 baris sanitasi 2024 dinormalkan ke titik sebelum dikonversi numerik.
2. **Desimal bergeser** pada 4 nilai `od_17474` 2024 (Garut, Karawang, Bekasi, Bandung Barat) dikoreksi ×1000 dan ditandai.
3. **Persentase di luar 0–100** dikosongkan dari `nilai_analisis` (ASI 4, IMD 1, sanitasi 2).
4. **Nol mencurigakan** dikosongkan dari `nilai_analisis` (stunting 4 — 2 jumlah dan 2 persentase, BBLR 8, tenaga gizi 4, sanitasi 2, ASI 1, posyandu aktif 2 pada 2019).
5. **Outlier ekstrem:** BBLR Kota Banjar 2021 (21%) dan total posyandu Kabupaten Cirebon 2019 (3 unit) dikosongkan.
6. **Rasio posyandu aktif/total** dikosongkan bila komponen tidak valid atau rasio > 1 (Kuningan 2021: 1.346 aktif / 1.136 total).
7. **Tahun 2025** ditandai dan dipisahkan: sanitasi (27 daerah = 100), posyandu aktif (turun drastis, 5 daerah nol), dan IMD (3 daerah turun >30 poin) dikosongkan dari `nilai_analisis`.
"""
    ),
    code(
        """
log = pd.read_csv(BASE / 'data/processed/log_anomali.csv', dtype={'kode_kabupaten_kota': str})

flag_ringkas = (
    log.groupby('flag_kualitas')
    .agg(jumlah_sel=('flag_kualitas', 'size'),
         indikator=('id_indikator', lambda s: ', '.join(sorted(s.unique()))))
    .sort_values('jumlah_sel', ascending=False)
)
display(flag_ringkas)

# a) contoh koma desimal -> numerik
koma = tidy[(tidy['tahun'] == 2024) & (tidy['id_indikator'] == 'sanitasi_layak_persen') & (tidy['nilai_teks_asli'].astype(str).str.contains(','))]
print(f"\\nContoh koma desimal (sanitasi 2024): {len(koma)} baris")
display(koma[['nama_wilayah', 'tahun', 'nilai_teks_asli', 'nilai_mentah', 'nilai_analisis']].head(4))

# b) koreksi 17474
print('\\nKoreksi desimal bergeser (od_17474, 2024):')
display(tidy[tidy['flag_kualitas'] == 'desimal_bergeser_dikoreksi_x1000'][['nama_wilayah', 'tahun', 'nilai_teks_asli', 'nilai_mentah', 'nilai_analisis', 'flag_kualitas']])

# c) persentase di luar rentang
print('\\nPersentase di luar 0-100:')
display(tidy[tidy['flag_kualitas'] == 'persentase_di_luar_rentang'][['nama_wilayah', 'tahun', 'id_indikator', 'nilai_mentah', 'nilai_analisis']])

# d) outlier dan rasio tidak valid
print('\\nOutlier dan rasio tidak valid:')
display(log[log['flag_kualitas'].isin(['outlier_ekstrem', 'rasio_tidak_valid'])][['nama_wilayah', 'tahun', 'id_indikator', 'nilai_teks_asli', 'nilai_mentah', 'nilai_analisis', 'flag_kualitas']])
"""
    ),
    md(
        """
## 6. Validasi hasil

Semua assertion berikut dijalankan di dalam `run_wrangling()`:

- 12 file di `data/raw/`, 10 file di `data/excluded/`, 27 kab/kota;
- tidak ada duplikat kunci `(id_indikator, kode_kabupaten_kota, tahun)` di tidy maupun `(kode_kabupaten_kota, tahun)` di panel;
- seluruh 14 seri sumber memiliki 27 kab/kota untuk setiap tahun yang tersedia;
- panel utama 2019–2024 memiliki 162 baris untuk setiap seri (14 × 162 = 2.268 baris sumber);
- panel lebar konsisten dengan `nilai_analisis` di tidy long.
"""
    ),
    code(
        """
validasi = json.loads((BASE / 'reports/validasi_wrangling.json').read_text(encoding='utf-8'))
for k in ['raw_files', 'excluded_files', 'master_wilayah', 'source_series', 'total_series_with_derived', 'tidy_long_rows', 'tidy_source_rows', 'tidy_derived_rows', 'panel_rows', 'main_panel_kab_years', 'main_panel_source_rows', 'main_panel_expected_source_rows', 'flag_rows_total', 'flag_source_cells', 'flag_derived_cells', 'duplicate_keys_tidy', 'duplicate_keys_panel']:
    print(f'{k:34s}: {validasi[k]}')

print('\\nJumlah nilai valid pada panel utama 2019–2024 per indikator (dari 162):')
valid_counts = pd.Series(validasi['main_panel_valid_counts_by_indicator']).sort_values()
display(valid_counts.to_frame('jumlah_valid'))
"""
    ),
    md(
        """
## 7. Catatan analitis penting

- **Tumpang tindih seri `od_17107`:** setelah pembersihan, `BALITA PENDEK` identik dengan jumlah balita stunting resmi pada 2022–2024 (tetapi berbeda pada 2019–2021); `BALITA KURUS` identik dengan balita kurang gizi BB/U (`od_17474`) pada 2021–2024; `BALITA GIZI KURANG` identik dengan `od_17474` pada 2019–2020. Karena itu ketiga seri `od_17107` diberi peran **pembanding** dan tidak dipakai dalam korelasi inti. Indikator komorbiditas yang dipakai adalah `balita_kurang_gizi_bbu` (BB/U).
- **Tidak ada cakupan penimbangan:** `od_17108` (balita ditimbang) dieliminasi atas keputusan analis, sehingga EDA tidak menghitung cakupan penimbangan atau prevalensi turunan dari jumlah/ditimbang. Prevalensi memakai persentase resmi `od_17148`.
- **2025 terpisah:** hanya 10 dari 12 file yang memiliki data 2025 (`od_17148` dan `od_17107` berhenti di 2024). Beberapa indikator 2025 di-flag dan dikosongkan dari `nilai_analisis`; nilai mentahnya tetap ada untuk audit.
- **2019–2024 sebagai panel utama:** empat nilai `od_17474` 2024 sudah dikoreksi ×1000; nilai yang di-flag dikosongkan dari `nilai_analisis`. Total 122 baris flag (91 sel sumber + 31 sel turunan).
"""
    ),
    md(
        """
## 8. Daftar output yang dihasilkan
"""
    ),
    code(
        """
for folder in ['data/processed', 'reports', 'reports/tables']:
    print(f'\\n{folder}/')
    for p in sorted((BASE / folder).glob('*')):
        if p.is_file():
            print(f'  - {p.name} ({p.stat().st_size/1024:.1f} KB)')
"""
    ),
]

nb01 = nbf.v4.new_notebook(cells=cells01)
nb01["metadata"] = {
    "kernelspec": {"display_name": "Python 3", "language": "python", "name": "python3"},
    "language_info": {"name": "python", "version": "3.12"},
}
nbf.write(nb01, NB_DIR / "01_wrangling.ipynb")


# ===========================================================================
# Notebook 02 — EDA
# ===========================================================================
cells02 = [
    md(
        """
# 02 — Analisis Data Eksploratif (EDA) Stunting Balita Jawa Barat

**Fokus:** stunting balita di 27 kab/kota Jawa Barat, dengan **panel utama 2019–2024** (12 file, 162 observasi kab/kota-tahun) dan **tahun 2025 ditampilkan terpisah** karena indikasi masalah kualitas data.

**Pertanyaan EDA:**
1. Bagaimana tren dan disparitas stunting antar kab/kota pada 2014–2024?
2. Bagaimana pola determinan langsung dan layanan gizi pada 2019–2024?
3. Seberapa kuat asosiasi indikator determinan/layanan dengan prevalensi stunting?
4. Kab/kota mana yang menjadi prioritas (prevalensi tinggi dan beban absolut tinggi)?
5. Apa yang perlu diperhatikan dari data 2025 dan keterbatasan data?

Seluruh fungsi analisis berada di `src/eda.py`; gambar disimpan di `reports/figures/` dan tabel di `reports/tables/`.
"""
    ),
    code(
        """
from pathlib import Path
import os
import sys

import numpy as np
import pandas as pd
from IPython.display import Image, display

# Gambar dibuat oleh src/eda.py (backend Agg) lalu ditampilkan dari file PNG.
os.environ['MPLBACKEND'] = 'Agg'

pd.set_option('display.max_columns', 40)
pd.set_option('display.width', 190)
pd.set_option('display.max_colwidth', 80)

BASE = next(p for p in [Path.cwd(), *Path.cwd().parents] if (p / 'src' / 'eda.py').exists())
sys.path.insert(0, str(BASE / 'src'))
import eda

data = eda.load_data()
panel, tidy = data['panel'], data['tidy']
TAB = BASE / 'reports' / 'tables'
FIG = BASE / 'reports' / 'figures'

# Jalankan seluruh pipeline EDA (tabel + gambar)
outs = eda.run_all(verbose=False)
print('Pipeline EDA dijalankan. Gambar:', len([k for k in outs if k.startswith('fig')]), '| tabel:', len(list(TAB.glob('*.csv'))))
"""
    ),
    md(
        """
## Ringkasan eksekutif

- **Prevalensi stunting turun, tetapi beban absolut kembali naik.** Median prevalensi antar kab/kota turun dari **7,60% (2019)** menjadi **3,40% (2023)** dan **3,58% (2024)**. Total balita stunting turun dari 226.436 (2019) ke 132.625 (2023), lalu naik ke **152.048 (2024, +14,6%)** dan **190.241 (2025, +25,1% terhadap 2024)**.
- **Ketimpangan wilayah tinggi.** Pada 2024, prevalensi tertinggi di **Kota Tasikmalaya (17,08%)**, **Kota Cirebon (13,04%)**, dan **Kabupaten Garut (11,67%)**; terendah di **Kabupaten Subang (1,60%)**. Median kota (5,85%) lebih tinggi daripada kabupaten (2,81%), tetapi 18 kabupaten menyumbang **81,0%** dari total balita stunting 2024.
- **Determinan yang paling konsisten berasosiasi dengan stunting adalah BBLR dan balita kurang gizi BB/U.** Korelasi Spearman keduanya positif lemah tetapi signifikan (BBLR ρ=0,22; BBU ρ=0,21) dan menguat pada 2022–2024 (ρ=0,35 dan 0,36). Hubungan kausal tidak dapat disimpulkan dari data ekologis ini.
- **Layanan dan faktor perlindungan belum menunjukkan asosiasi kuat secara cross-sectional.** ASI eksklusif, IMD, sanitasi, rasio posyandu aktif, diare, dan tenaga gizi memiliki |ρ| < 0,2 dengan prevalensi stunting pada panel utama; arah dan signifikansinya berubah antar jendela waktu.
- **Data 2025 belum dapat dipercaya sepenuhnya.** Total posyandu aktif turun 81,6%; sanitasi tercatat 100% di semua 27 daerah; IMD tiga daerah turun >30 poin; prevalensi stunting 2025 belum tersedia. Tahun 2025 dipisahkan dari tren utama.
"""
    ),
    md(
        """
## 1. Kualitas data & cakupan

Gambar berikut menunjukkan jumlah kab/kota dengan `nilai_analisis` valid per indikator dan tahun. Tahun 2019–2024 lengkap 162 observasi kab/kota-tahun untuk seluruh 14 seri sumber; nilai yang di-flag dikosongkan dari analisis (tetapi tetap tersedia di nilai mentah). Tahun 2025 hanya tersedia untuk 10 dari 12 file dan beberapa indikator sengaja dikosongkan.
"""
    ),
    code(
        """
flag_sum = pd.read_csv(TAB / 'tabel_ringkasan_flag.csv')
display(flag_sum)

meta_ind = pd.read_csv(BASE / 'data/processed/metadata_indikator.csv')
display(meta_ind[['id_indikator', 'peran', 'tipe', 'tahun_min', 'tahun_max', 'jumlah_baris', 'jumlah_valid_analisis', 'jumlah_flag']])

display(Image(filename=str(FIG / 'fig01_cakupan_nilai_valid.png'), width=1000))
"""
    ),
    md(
        """
**Catatan kualitas utama**

- Total **122 baris flag**: 91 sel sumber dan 31 sel turunan. Sebanyak 20 sel sumber di panel utama 2019–2024 dikosongkan (BBLR 9, ASI 3, sanitasi 3, posyandu aktif 2, IMD 1, tenaga gizi 1, total posyandu 1) dan 4 sel rasio posyandu; sisanya adalah flag tahun 2025 atau tahun di luar panel utama.
- Empat nilai `od_17474` 2024 dikoreksi ×1000 (5,845 → 5.845; 5,964 → 5.964; 8,001 → 8.001; 14,962 → 14.962) dan tetap ditandai.
- Rasio posyandu aktif ditolak untuk Kabupaten Cirebon 2019 (total posyandu = 3 unit, jelas outlier) dan Kabupaten Kuningan 2021 (1.346 aktif / 1.136 total = 1,18 > 1).
- Tiga seri `od_17107` hanya berperan sebagai pembanding karena tumpang tindih dengan seri lain: `BALITA PENDEK` identik dengan jumlah stunting resmi pada 2022–2024; `BALITA KURUS` identik dengan BB/U pada 2021–2024; `BALITA GIZI KURANG` identik dengan BB/U pada 2019–2020.
"""
    ),
    md(
        """
## 2. Statistik deskriptif & distribusi

Pada panel utama 2019–2024 (nilai valid), median prevalensi stunting 6,42% dengan rentang 1,28–21,67%. Sebaran indikator persentase (ASI, IMD, sanitasi, rasio posyandu) cenderung menceng ke kiri (menumpuk di nilai tinggi), sedangkan indikator berbasis jumlah (diare, tenaga gizi, balita kurang gizi BB/U) menceng ke kanan.
"""
    ),
    code(
        """
desc = pd.read_csv(TAB / 'tabel_statistik_deskriptif.csv')
display(desc.round(3))

display(Image(filename=str(FIG / 'fig02_distribusi_univariat.png'), width=1000))
"""
    ),
    md(
        """
## 3. Tren stunting 2014–2025

- **2014–2023:** total balita stunting turun dari 371.989 (2014; hanya 25 daerah valid karena 2 daerah di-flag) menjadi 132.625 pada 2023. Median prevalensi turun dari 10,43% (2014) ke 3,40% (2023).
- **Lonjakan 2020:** total naik ke 276.069 dan median prevalensi 10,23% — perlu dibaca hati-hati sebagai kemungkinan gangguan pelaporan masa pandemi, bukan semata perubahan biologis.
- **2024:** total naik 14,6% menjadi 152.048 dan median prevalensi naik tipis ke 3,58% (+0,18 poin; +5,3% relatif).
- **2025:** jumlah kembali naik 25,1% menjadi 190.241 (26 dari 27 daerah naik); prevalensi 2025 belum tersedia sehingga tidak dapat dipastikan apakah kenaikan jumlah mencerminkan kenaikan prevalensi, perubahan cakupan, atau perbaikan pelaporan.
"""
    ),
    code(
        """
trend = pd.read_csv(TAB / 'tabel_tren_stunting_tahunan.csv')
display(trend.round(2))

display(Image(filename=str(FIG / 'fig03_tren_stunting.png'), width=1000))
"""
    ),
    md(
        """
## 4. Tren determinan dan layanan, 2019–2024

Beberapa pola provinsi (median atau total 27 kab/kota, nilai valid):

| Indikator | 2019 | 2024 | Perubahan | Catatan |
|---|---:|---:|---:|---|
| BBLR (median) | 3,00% | 3,27% | +0,27 poin | 2024 hanya 26 daerah valid (Garut 0 di-flag) |
| ASI eksklusif (median) | 66,60% | 80,36% | +13,76 poin | 2019 hanya 26 daerah valid |
| IMD (median) | 85,84% | 87,27% | +1,43 poin | relatif stabil |
| Sanitasi layak (median) | 77,50% | 95,78% | +18,28 poin | 2019 hanya 24 daerah valid |
| Rasio posyandu aktif (median) | 0,658 | 1,000 | +52,0% | 2019 hanya 24 daerah valid |
| Tenaga kesehatan gizi (total) | 2.043 | 3.036 | +48,6% | naik konsisten |
| Balita kurang gizi BB/U (total) | 166.195 | 182.833 | +10,0% | setelah koreksi 4 nilai 2024 |
| Kasus diare balita (total) | 384.750 | 214.458 | -44,3% | kemungkinan dipengaruhi pelaporan/COVID-19 |
"""
    ),
    code(
        """
change = pd.read_csv(TAB / 'tabel_perubahan_provinsi_2019_2024.csv')
display(change.round(2))

display(Image(filename=str(FIG / 'fig04_tren_determinan_2019_2024.png'), width=1000))
"""
    ),
    md(
        """
## 5. Disparitas wilayah dan prioritas 2024

**Prevalensi 2024 — lima tertinggi:** Kota Tasikmalaya 17,08%; Kota Cirebon 13,04%; Kabupaten Garut 11,67%; Kabupaten Tasikmalaya 9,20%; Kabupaten Sukabumi 8,98%.

**Lima terendah:** Kabupaten Subang 1,60%; Kabupaten Bekasi 1,70%; Kabupaten Purwakarta 1,77%; Kabupaten Karawang 1,81%; Kabupaten Bogor 1,91%.

**Kabupaten vs Kota (2024):** median kota 5,85% (n=9) vs kabupaten 2,81% (n=18); rata-rata 6,94% vs 4,69%. Namun total balita stunting jauh lebih besar di kabupaten (123.154 atau 81,0%) dibanding kota (28.894).
"""
    ),
    code(
        """
rank24 = pd.read_csv(TAB / 'tabel_ranking_stunting_2024.csv', dtype={'kode_kabupaten_kota': str})
tampil = ['peringkat', 'nama_wilayah', 'jenis_wilayah', 'stunting_persen', 'stunting_jumlah', 'bblr_persen', 'asi_eksklusif_persen', 'sanitasi_layak_persen', 'posyandu_aktif_rasio']
display(rank24[tampil].head(8))
display(rank24[tampil].tail(5))

display(Image(filename=str(FIG / 'fig05_ranking_stunting_2024.png'), width=850))
display(Image(filename=str(FIG / 'fig06_heatmap_stunting_2019_2024.png'), width=800))
display(Image(filename=str(FIG / 'fig07_sebaran_jenis_wilayah.png'), width=1000))
"""
    ),
    md(
        """
### Kuadran prioritas 2024

Sepuluh daerah berada di atas median untuk **prevalensi** (3,58%) sekaligus **jumlah** balita stunting (3.641): Kota Tasikmalaya, Kabupaten Garut, Kabupaten Tasikmalaya, Kabupaten Sukabumi, Kabupaten Bandung, Kota Bandung, Kabupaten Sumedang, Kabupaten Kuningan, Kabupaten Cirebon, dan Kabupaten Bandung Barat. Sepuluh daerah ini menjadi kandidat prioritas jika ukuran prioritas adalah kombinasi prevalensi dan beban absolut.
"""
    ),
    code(
        """
prio = pd.read_csv(TAB / 'tabel_prioritas_2024.csv', dtype={'kode_kabupaten_kota': str})
display(prio.loc[prio['prioritas'], ['peringkat', 'nama_wilayah', 'jenis_wilayah', 'stunting_persen', 'stunting_jumlah', 'kuadran']])
display(Image(filename=str(FIG / 'fig08_prioritas_2024.png'), width=950))
"""
    ),
    md(
        """
### Perubahan 2019 → 2024

Penurunan terbesar: Kabupaten Pangandaran (-19,72 poin; 21,67% → 1,95%), Indramayu (-12,90 poin), Kota Bekasi (-7,80 poin), Kota Cimahi (-6,30 poin), Kabupaten Tasikmalaya (-5,86 poin).

Kenaikan terbesar: Kabupaten Garut (+6,87 poin; 4,80% → 11,67%), Kota Tasikmalaya (+6,13 poin), Kota Bandung (+2,32 poin), Kota Cirebon (+1,83 poin), Kabupaten Bandung (+1,55 poin).

Kenaikan 2024 terutama didorong oleh **Kota Tasikmalaya** (8,11% → 17,08%, +8,97 poin), Kota Bandung (+3,86 poin), Kabupaten Bandung (+3,16 poin), Kota Sukabumi (+2,78 poin), dan Kabupaten Garut (+2,05 poin).
"""
    ),
    code(
        """
reg_change = pd.read_csv(TAB / 'tabel_perubahan_stunting_2019_2024.csv', dtype={'kode_kabupaten_kota': str})
cols = ['nama_wilayah', 'jenis_wilayah', 'persen_2019', 'persen_2024', 'selisih_poin', 'perubahan_persen', 'jumlah_2019', 'jumlah_2024']
print('Penurunan terbesar 2019→2024:')
display(reg_change[cols].head(5).round(2))
print('Kenaikan terbesar 2019→2024:')
display(reg_change[cols].tail(5).iloc[::-1].round(2))
"""
    ),
    md(
        """
## 6. Hubungan antarindikator

Korelasi memakai **Spearman** pada panel 2019–2024 (pairwise complete; n = 153–162). `stunting_jumlah` tidak dimasukkan karena sangat dipengaruhi ukuran wilayah; tiga seri `od_17107` juga tidak dimasukkan karena tumpang tindih.

**Temuan utama:**
- **BBLR** (ρ = 0,216; p = 0,007) dan **balita kurang gizi BB/U** (ρ = 0,207; p = 0,008) berasosiasi positif lemah dengan prevalensi stunting.
- **Tenaga kesehatan gizi** berasosiasi negatif lemah (ρ = -0,183; p = 0,020), tetapi menjadi tidak signifikan pada 2022–2024 (ρ = -0,121; p = 0,281). Indikator ini berbasis jumlah absolut sehingga dipengaruhi ukuran wilayah.
- **ASI eksklusif, IMD, sanitasi layak, diare, dan rasio posyandu aktif** memiliki asosiasi sangat lemah dan tidak signifikan pada panel utama (|ρ| ≤ 0,12).
- **Sensitivitas:** pada 2022–2024, BBLR (ρ = 0,348) dan BBU (ρ = 0,361) menguat dan tetap signifikan; hasil dengan nilai mentah juga mirip (BBLR 0,216; BBU 0,220). Ini menunjukkan sinyal BBLR dan BBU relatif robust terhadap aturan flag, sementara indikator lain tidak stabil.
- **Lag sederhana 2022→2023 dan 2023→2024:** BBLR (ρ gabungan = 0,455; p = 0,001; n = 47) dan BBU (ρ = 0,301; p = 0,027; n = 54) tetap positif. Ini eksploratif, bukan bukti kausalitas.
"""
    ),
    code(
        """
corr = pd.read_csv(TAB / 'tabel_korelasi_dengan_stunting.csv')
display(corr.round(4))

display(Image(filename=str(FIG / 'fig09_korelasi_spearman.png'), width=900))
display(Image(filename=str(FIG / 'fig10_scatter_determinan.png'), width=1000))
"""
    ),
    code(
        """
lag = pd.read_csv(TAB / 'tabel_korelasi_lag.csv')
display(lag[['variabel', 'nama_indikator', 'rho_gabungan_2022_2024', 'p_gabungan', 'n_gabungan', 'rho_2021_2022', 'rho_2022_2023', 'rho_2023_2024']].round(3))

sens = pd.read_csv(TAB / 'tabel_sensitivitas_korelasi.csv')
display(sens[['variabel', 'nama_indikator', 'n_utama', 'rho_utama_2019_2024', 'p_utama', 'n_2022_2024', 'rho_2022_2024', 'p_2022_2024', 'n_mentah', 'rho_mentah_2019_2024', 'p_mentah']].round(4))

display(Image(filename=str(FIG / 'fig12_sensitivitas_korelasi.png'), width=950))
"""
    ),
    md(
        """
## 7. Tahun 2025 (ditampilkan terpisah)

Tahun 2025 **tidak dimasukkan ke tren utama**. Alasannya: prevalensi stunting 2025 belum tersedia; hanya 10 dari 12 file yang memiliki data 2025; dan beberapa indikator menunjukkan pola yang sangat tidak wajar.

| Indikator | 2024 | 2025 | Status |
|---|---:|---:|---|
| Jumlah balita stunting (total) | 152.048 | 190.241 | +25,1%; 26/27 daerah naik |
| Balita kurang gizi BB/U (total) | 182.833 | 168.685 | -7,7% |
| BBLR (median) | 3,27% | 3,47% | +0,20 poin |
| ASI eksklusif (median) | 80,36% | 87,55% | +7,19 poin |
| IMD (median) | 87,27% | 94,76%* | 3 daerah turun drastis dan di-flag |
| Sanitasi layak (mentah) | 95,78% | 100,00% | 27/27 = 100; di-flag |
| Posyandu aktif (total, mentah) | 52.226 | 9.590 | -81,6%; 5 daerah nol; di-flag |
| Rasio posyandu aktif (median mentah) | 1,00 | 0,12 | di-flag |
| Total posyandu (total) | 53.405 | 53.764 | +0,7% (stabil) |
| Tenaga kesehatan gizi (total) | 3.036 | 3.082 | +1,5% |

Catatan: median IMD 2025 dihitung dari 24 daerah yang valid; median mentah 27 daerah = 94,55%.

Tiga daerah dengan penurunan IMD >30 poin pada 2025: **Kota Cimahi** (91,97 → 15,02), **Kabupaten Bandung Barat** (97,51 → 27,01), dan **Kota Tasikmalaya** (85,07 → 46,50). Nilai-nilai ini dikosongkan dari `nilai_analisis` dan ditandai di `log_anomali.csv`.
"""
    ),
    code(
        """
q25 = pd.read_csv(TAB / 'tabel_2024_vs_2025.csv')
display(q25[['id_indikator', 'nama_indikator', 'agregasi', 'nilai_2024', 'nilai_2025_analisis', 'nilai_2025_mentah', 'perubahan_persen_analisis', 'status_2025']].round(3))
display(Image(filename=str(FIG / 'fig11_2025_terpisah.png'), width=1000))
"""
    ),
    md(
        """
## 8. Sintesis, keterbatasan, dan rekomendasi

### Temuan kunci
1. **Stunting menurun secara substansial 2014–2023**, tetapi **2024–2025 menunjukkan pembalikan arah** pada jumlah absolut (2024 +14,6%; 2025 +25,1%) dan sedikit kenaikan median prevalensi 2024. Perlu verifikasi apakah kenaikan 2024–2025 merupakan perubahan nyata atau akibat perubahan cakupan/pelaporan.
2. **Konsentrasi geografis:** prevalensi tertinggi di Kota Tasikmalaya, Kota Cirebon, dan Kabupaten Garut; beban absolut terbesar di Kabupaten Garut, Kabupaten Bandung, Kabupaten Sukabumi, dan Kabupaten Tasikmalaya. Sepuluh daerah berada di kuadran prioritas.
3. **BBLR dan balita kurang gizi BB/U** adalah dua determinan yang paling konsisten berasosiasi positif dengan stunting, baik pada panel utama, jendela 2022–2024, maupun analisis lag sederhana.
4. **Determinan perlindungan dan layanan (ASI, IMD, sanitasi, posyandu, tenaga gizi, diare)** belum menunjukkan asosiasi yang kuat dan stabil secara cross-sectional. Diare dan tenaga gizi diukur sebagai jumlah absolut sehingga sangat dipengaruhi ukuran wilayah; ketiadaan denominator (mis. jumlah balita) membatasi interpretasi.
5. **Kualitas data 2025 tidak merata:** sanitasi, posyandu aktif, dan IMD di tiga daerah menunjukkan anomali besar; 2025 harus dilaporkan sebagai indikasi awal, bukan kelanjutan tren utama.

### Keterbatasan
- Data agregat kab/kota (ekologis); korelasi tidak dapat ditafsirkan sebagai hubungan kausal individu.
- Hanya 27 kab/kota × 6 tahun (162 observasi); kekuatan statistik untuk korelasi lemah terbatas, dan observasi berulang dalam daerah yang sama tidak independen.
- Tidak semua determinan memiliki denominator populasi balita; beberapa indikator berupa jumlah absolut.
- Nilai yang di-flag dikosongkan dari analisis utama; hasil sensitivitas dengan nilai mentah disajikan, tetapi tetap bergantung pada kualitas pelaporan sumber.
- Tahun 2025 belum memiliki prevalensi stunting dan beberapa indikator tidak tersedia/rusak.

### Rekomendasi
1. Verifikasi langsung ke sumber Dinas Kesehatan/Open Data Jabar untuk angka 2024–2025 yang melonjak (Kota Tasikmalaya, Kota Cimahi, Kota Bogor, Kabupaten Ciamis) dan untuk indikator 2025 yang di-flag.
2. Prioritaskan program pada 10 daerah kuadran prioritas, dengan perhatian khusus pada pencegahan BBLR dan penanganan balita kurang gizi BB/U.
3. Lengkapi denominator populasi (jumlah balita, sasaran posyandu) sebelum menilai efektivitas layanan berbasis jumlah absolut.
4. Untuk analisis lanjutan, gunakan model data panel/spasial dengan efek daerah dan tahun serta uji lag yang lebih panjang; jangan mencampur 2025 tanpa koreksi kualitas.
"""
    ),
    code(
        """
print('Gambar yang dihasilkan:')
for p in sorted(FIG.glob('*.png')):
    print(' -', p.name)
print('\\nTabel yang dihasilkan:')
for p in sorted(TAB.glob('*.csv')):
    print(' -', p.name)
"""
    ),
]

nb02 = nbf.v4.new_notebook(cells=cells02)
nb02["metadata"] = {
    "kernelspec": {"display_name": "Python 3", "language": "python", "name": "python3"},
    "language_info": {"name": "python", "version": "3.12"},
}
nbf.write(nb02, NB_DIR / "02_eda.ipynb")
print("Notebook ditulis:", NB_DIR / "01_wrangling.ipynb", NB_DIR / "02_eda.ipynb")
