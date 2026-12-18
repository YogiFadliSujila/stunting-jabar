"""Pipeline wrangling data stunting balita Jawa Barat.

Modul ini:
1. Mendefinisikan katalog 22 dataset (12 digunakan, 10 dieliminasi).
2. Membaca 12 dataset yang dipertahankan dari data/raw.
3. Menormalkan format angka, menandai anomali, dan menyusun tidy long + panel lebar.
4. Menulis output ke data/processed dan ringkasan validasi ke reports/.
"""

from __future__ import annotations

import json
from pathlib import Path

import numpy as np
import pandas as pd

BASE_DIR = Path(__file__).resolve().parents[1]
RAW_DIR = BASE_DIR / "data" / "raw"
EXCLUDED_DIR = BASE_DIR / "data" / "excluded"
PROCESSED_DIR = BASE_DIR / "data" / "processed"
REPORTS_DIR = BASE_DIR / "reports"
TABLES_DIR = REPORTS_DIR / "tables"

MAIN_START, MAIN_END = 2019, 2024
PANEL_YEARS = list(range(2014, 2026))


# ---------------------------------------------------------------------------
# Katalog dataset: 22 file (12 digunakan, 10 dieliminasi)
# ---------------------------------------------------------------------------
DATASET_CATALOG = [
    # --- Digunakan (12) ---
    dict(
        nama_file="jumlah_balita_stunting_berdasarkan_kabupaten_kota_di.csv",
        status="digunakan",
        kelompok="Inti stunting & status gizi",
        indikator_utama="Jumlah balita stunting",
        alasan="Dipakai sebagai outcome utama (beban absolut stunting).",
    ),
    dict(
        nama_file="od_17148_persentase_balita_stunting__kabupatenkota_v3.csv",
        status="digunakan",
        kelompok="Inti stunting & status gizi",
        indikator_utama="Persentase balita stunting",
        alasan="Dipakai sebagai outcome utama (prevalensi stunting).",
    ),
    dict(
        nama_file="od_17107_jml_balita__kategori_balita_gizi_buruk_v5.csv",
        status="digunakan",
        kelompok="Inti stunting & status gizi",
        indikator_utama="Balita pendek/kurus/gizi kurang",
        alasan=(
            "Dipakai untuk komorbiditas gizi (balita kurus); kategori balita pendek "
            "dan gizi kurang hanya sebagai pembanding karena tumpang tindih dengan seri lain."
        ),
    ),
    dict(
        nama_file="od_17474_jml_balita_kurang_gizi_dengan_indeks_bbu_brdsrkn_k_v1.csv",
        status="digunakan",
        kelompok="Inti stunting & status gizi",
        indikator_utama="Balita kurang gizi indeks BB/U",
        alasan="Dipakai sebagai komorbiditas underweight (BB/U).",
    ),
    dict(
        nama_file="od_17554_persentase_bayi_berat_badan_lahir_rendah_bblr_brds_v2.csv",
        status="digunakan",
        kelompok="Determinan langsung",
        indikator_utama="Persentase BBLR",
        alasan="Dipakai sebagai determinan langsung/risiko biologis stunting.",
    ),
    dict(
        nama_file="od_17369_persentase_pemberian_air_susu_ibu_asi_eksklusif_pa_v3.csv",
        status="digunakan",
        kelompok="Determinan langsung",
        indikator_utama="Persentase ASI eksklusif",
        alasan="Dipakai sebagai faktor perlindungan langsung pada balita.",
    ),
    dict(
        nama_file="od_17558_persentase_bayi_menerima_inisiasi_menyusui_dini_im_v3.csv",
        status="digunakan",
        kelompok="Determinan langsung",
        indikator_utama="Persentase IMD",
        alasan="Dipakai sebagai faktor perlindungan langsung pada bayi.",
    ),
    dict(
        nama_file="od_17398_persentase_keluarga_dengan_akses_sanitasi_layak_ja_v1.csv",
        status="digunakan",
        kelompok="Determinan langsung",
        indikator_utama="Persentase sanitasi layak",
        alasan="Dipakai sebagai determinan lingkungan (sanitasi layak).",
    ),
    dict(
        nama_file="od_17577_jml_kasus_diare_pada_balita_dilayani_brdsrkn_kabup_v1.csv",
        status="digunakan",
        kelompok="Determinan langsung",
        indikator_utama="Jumlah kasus diare balita dilayani",
        alasan="Dipakai sebagai determinan infeksi/penyakit pada balita.",
    ),
    dict(
        nama_file="od_17390_jumlah_posyandu_aktif_berdasarkan_kabupatenkota_v3.csv",
        status="digunakan",
        kelompok="Layanan & kapasitas gizi",
        indikator_utama="Jumlah posyandu aktif",
        alasan="Dipakai untuk layanan pemantauan gizi balita (rasio posyandu aktif).",
    ),
    dict(
        nama_file="od_18539_jml_pos_pelayanan_terpadu_posyandu_brdsrkn_kabupat_v1.csv",
        status="digunakan",
        kelompok="Layanan & kapasitas gizi",
        indikator_utama="Jumlah posyandu",
        alasan="Dipakai sebagai penyebut rasio posyandu aktif/total.",
    ),
    dict(
        nama_file="17167_jumlah_tenaga_kesehatan_gizi_berdasarkan_kabupa.csv",
        status="digunakan",
        kelompok="Layanan & kapasitas gizi",
        indikator_utama="Jumlah tenaga kesehatan gizi",
        alasan="Dipakai sebagai kapasitas tenaga gizi spesifik.",
    ),
    # --- Dieliminasi (10), sudah dipindahkan ke data/excluded ---
    dict(
        nama_file="17486_persentase_pelayanan_kesehatan_pada_ibu_hamil_b.csv",
        status="dieliminasi",
        kelompok="Layanan ibu hamil (hulu)",
        indikator_utama="Kunjungan ibu hamil K1/K4/K6",
        alasan=(
            "Layanan hulu ibu hamil, bukan kondisi balita; 139/459 nilai >100%; "
            "K4 hilang 2025 dan K6 baru mulai 2022."
        ),
    ),
    dict(
        nama_file="17520_persentase_ibu_bersalin_dengan_persalinan_di__1.csv",
        status="dieliminasi",
        kelompok="Layanan ibu hamil (hulu)",
        indikator_utama="Persalinan di fasyankes",
        alasan="Layanan hulu; satuan salah label (ORANG); 27/135 nilai >100%.",
    ),
    dict(
        nama_file="od_15938_jml_ibu_hamil_mendapatkan_tablet_zat_besi__jenis_t_v1.csv",
        status="dieliminasi",
        kelompok="Layanan ibu hamil (hulu)",
        indikator_utama="Tablet zat besi ibu hamil (FE1/FE3)",
        alasan="Intervensi hulu ibu hamil; FE1 berhenti 2018 sehingga deret tidak konsisten.",
    ),
    dict(
        nama_file="od_17108_jumlah_balita_ditimbang_berdasarkan_kabupatenkota_v4.csv",
        status="dieliminasi",
        kelompok="Pemantauan pertumbuhan",
        indikator_utama="Jumlah balita ditimbang",
        alasan=(
            "Dieliminasi atas keputusan analis: fokus pada outcome stunting dan "
            "determinan langsung; tidak dipakai untuk cakupan penimbangan."
        ),
    ),
    dict(
        nama_file="od_17485_jumlah_ibu_hamil_berdasarkan_kabupatenkota_v3.csv",
        status="dieliminasi",
        kelompok="Demografi/denominator",
        indikator_utama="Jumlah ibu hamil",
        alasan="Hanya denominator demografi, bukan indikator stunting.",
    ),
    dict(
        nama_file="od_17523_jml_perkiraan_ibu_hamil_dengan_komplikasi_bidan__k_v1.csv",
        status="dieliminasi",
        kelompok="Layanan ibu hamil (hulu)",
        indikator_utama="Perkiraan ibu hamil dengan komplikasi",
        alasan="Estimasi hulu (sekitar 20% dari jumlah ibu hamil); berhenti 2023.",
    ),
    dict(
        nama_file="od_17556_jumlah_bayi_baru_lahir_berdasarkan_kabupatenkota_v1.csv",
        status="dieliminasi",
        kelompok="Demografi/denominator",
        indikator_utama="Jumlah bayi baru lahir",
        alasan="Denominator demografi, tidak mengukur stunting.",
    ),
    dict(
        nama_file="od_17560_jml_bayi_usia_dibawah_6_bulan_penerima_asi_eksklus_v3.csv",
        status="dieliminasi",
        kelompok="Duplikasi konstruk",
        indikator_utama="Jumlah bayi <6 bulan penerima ASI eksklusif",
        alasan=(
            "Duplikasi konstruk dengan persentase ASI eksklusif; tanpa denominator; "
            "outlier 257.952 (Bandung Barat 2024)."
        ),
    ),
    dict(
        nama_file="od_17149_jumlah_puskesmas_berdasarkan_kabupatenkota_v7.csv",
        status="dieliminasi",
        kelompok="Kapasitas layanan umum",
        indikator_utama="Jumlah puskesmas",
        alasan="Fasilitas kesehatan umum, bukan layanan gizi spesifik.",
    ),
    dict(
        nama_file="od_17164_jumlah_tenaga_kebidanan_berdasarkan_kabupatenkota_v3.csv",
        status="dieliminasi",
        kelompok="Kapasitas layanan umum",
        indikator_utama="Jumlah bidan",
        alasan="Tenaga kesehatan umum/maternal, bukan tenaga gizi spesifik.",
    ),
]


# ---------------------------------------------------------------------------
# Spesifikasi seri indikator yang dipakai (14 seri sumber)
# ---------------------------------------------------------------------------
SERIES_SPECS = [
    dict(
        id_indikator="stunting_jumlah",
        nama_indikator="Jumlah balita stunting",
        file_sumber="jumlah_balita_stunting_berdasarkan_kabupaten_kota_di.csv",
        kolom_nilai="jumlah_balita_stunting",
        kolom_kategori=None,
        nilai_kategori=None,
        kategori_label="",
        tipe="count",
        satuan="ORANG",
        peran="utama",
        catatan="Outcome utama (beban absolut).",
    ),
    dict(
        id_indikator="stunting_persen",
        nama_indikator="Persentase balita stunting",
        file_sumber="od_17148_persentase_balita_stunting__kabupatenkota_v3.csv",
        kolom_nilai="persentase_balita_stunting",
        kolom_kategori=None,
        nilai_kategori=None,
        kategori_label="",
        tipe="persen",
        satuan="PERSEN",
        peran="utama",
        catatan="Outcome utama (prevalensi); berhenti di 2024.",
    ),
    dict(
        id_indikator="gizi_balita_pendek",
        nama_indikator="Jumlah balita pendek (kategori gizi buruk)",
        file_sumber="od_17107_jml_balita__kategori_balita_gizi_buruk_v5.csv",
        kolom_nilai="jumlah_balita",
        kolom_kategori="kategori_gizi_buruk",
        nilai_kategori="BALITA PENDEK",
        kategori_label="BALITA PENDEK",
        tipe="count",
        satuan="ORANG",
        peran="pembanding",
        catatan=(
            "Pembanding saja: sama dengan jumlah balita stunting resmi pada 2022-2024, "
            "tetapi berbeda pada 2019-2021. Jangan dipakai bersamaan dengan stunting_jumlah."
        ),
    ),
    dict(
        id_indikator="gizi_balita_kurus",
        nama_indikator="Jumlah balita kurus (wasting)",
        file_sumber="od_17107_jml_balita__kategori_balita_gizi_buruk_v5.csv",
        kolom_nilai="jumlah_balita",
        kolom_kategori="kategori_gizi_buruk",
        nilai_kategori="BALITA KURUS",
        kategori_label="BALITA KURUS",
        tipe="count",
        satuan="ORANG",
        peran="pembanding",
        catatan=(
            "Pembanding saja: pada 2021-2024 identik dengan balita kurang gizi BB/U (od_17474) "
            "setelah koreksi 4 nilai 2024, sehingga tidak dapat diperlakukan sebagai wasting independen; "
            "pada 2019-2020 nilainya berbeda."
        ),
    ),
    dict(
        id_indikator="gizi_balita_kurang",
        nama_indikator="Jumlah balita gizi kurang (kategori gizi buruk)",
        file_sumber="od_17107_jml_balita__kategori_balita_gizi_buruk_v5.csv",
        kolom_nilai="jumlah_balita",
        kolom_kategori="kategori_gizi_buruk",
        nilai_kategori="BALITA GIZI KURANG",
        kategori_label="BALITA GIZI KURANG",
        tipe="count",
        satuan="ORANG",
        peran="pembanding",
        catatan=(
            "Pembanding saja: sama dengan balita kurang gizi BB/U (od_17474) hanya pada "
            "2019-2020, berbeda setelahnya."
        ),
    ),
    dict(
        id_indikator="balita_kurang_gizi_bbu",
        nama_indikator="Jumlah balita kurang gizi indeks BB/U",
        file_sumber="od_17474_jml_balita_kurang_gizi_dengan_indeks_bbu_brdsrkn_k_v1.csv",
        kolom_nilai="jumlah_balita",
        kolom_kategori=None,
        nilai_kategori=None,
        kategori_label="",
        tipe="count",
        satuan="ORANG",
        peran="pendukung",
        catatan=(
            "Komorbiditas underweight (BB/U). Seri ini identik dengan BALITA GIZI KURANG pada 2019-2020 "
            "dan identik dengan BALITA KURUS pada 2021-2024 (setelah koreksi 4 nilai 2024)."
        ),
    ),
    dict(
        id_indikator="bblr_persen",
        nama_indikator="Persentase bayi berat badan lahir rendah (BBLR)",
        file_sumber="od_17554_persentase_bayi_berat_badan_lahir_rendah_bblr_brds_v2.csv",
        kolom_nilai="persentase_bblr",
        kolom_kategori=None,
        nilai_kategori=None,
        kategori_label="",
        tipe="persen",
        satuan="PERSEN",
        peran="pendukung",
        catatan="Determinan langsung/risiko biologis.",
    ),
    dict(
        id_indikator="asi_eksklusif_persen",
        nama_indikator="Persentase pemberian ASI eksklusif",
        file_sumber="od_17369_persentase_pemberian_air_susu_ibu_asi_eksklusif_pa_v3.csv",
        kolom_nilai="persentase_pemberian_asi",
        kolom_kategori=None,
        nilai_kategori=None,
        kategori_label="",
        tipe="persen",
        satuan="PERSEN",
        peran="pendukung",
        catatan="Faktor perlindungan langsung.",
    ),
    dict(
        id_indikator="imd_persen",
        nama_indikator="Persentase bayi menerima inisiasi menyusui dini (IMD)",
        file_sumber="od_17558_persentase_bayi_menerima_inisiasi_menyusui_dini_im_v3.csv",
        kolom_nilai="persentase_imd",
        kolom_kategori=None,
        nilai_kategori=None,
        kategori_label="",
        tipe="persen",
        satuan="PERSEN",
        peran="pendukung",
        catatan="Faktor perlindungan langsung.",
    ),
    dict(
        id_indikator="sanitasi_layak_persen",
        nama_indikator="Persentase keluarga dengan akses sanitasi layak",
        file_sumber="od_17398_persentase_keluarga_dengan_akses_sanitasi_layak_ja_v1.csv",
        kolom_nilai="persentase_sanitasi_layak",
        kolom_kategori=None,
        nilai_kategori=None,
        kategori_label="",
        tipe="persen",
        satuan="PERSEN",
        peran="pendukung",
        catatan="Determinan lingkungan; 24 baris 2024 memakai koma desimal.",
    ),
    dict(
        id_indikator="diare_balita",
        nama_indikator="Jumlah kasus diare pada balita dilayani",
        file_sumber="od_17577_jml_kasus_diare_pada_balita_dilayani_brdsrkn_kabup_v1.csv",
        kolom_nilai="jumlah_kasus",
        kolom_kategori=None,
        nilai_kategori=None,
        kategori_label="",
        tipe="count",
        satuan="ORANG",
        peran="pendukung",
        catatan="Determinan infeksi; satuan asli ORANG (jumlah kasus dilayani).",
    ),
    dict(
        id_indikator="posyandu_aktif",
        nama_indikator="Jumlah posyandu aktif",
        file_sumber="od_17390_jumlah_posyandu_aktif_berdasarkan_kabupatenkota_v3.csv",
        kolom_nilai="jumlah_posyandu_aktif",
        kolom_kategori=None,
        nilai_kategori=None,
        kategori_label="",
        tipe="count",
        satuan="UNIT",
        peran="pendukung",
        catatan="Layanan gizi dasar; 2025 tidak dapat dibandingkan (turun drastis).",
    ),
    dict(
        id_indikator="posyandu_total",
        nama_indikator="Jumlah posyandu",
        file_sumber="od_18539_jml_pos_pelayanan_terpadu_posyandu_brdsrkn_kabupat_v1.csv",
        kolom_nilai="jumlah_posyandu",
        kolom_kategori=None,
        nilai_kategori=None,
        kategori_label="",
        tipe="count",
        satuan="UNIT",
        peran="pendukung",
        catatan="Penyebut rasio posyandu aktif/total.",
    ),
    dict(
        id_indikator="nakes_gizi",
        nama_indikator="Jumlah tenaga kesehatan gizi",
        file_sumber="17167_jumlah_tenaga_kesehatan_gizi_berdasarkan_kabupa.csv",
        kolom_nilai="jumlah_nakes_gizi",
        kolom_kategori=None,
        nilai_kategori=None,
        kategori_label="",
        tipe="count",
        satuan="ORANG",
        peran="pendukung",
        catatan="Kapasitas tenaga gizi spesifik.",
    ),
]

DERIVED_SPEC = dict(
    id_indikator="posyandu_aktif_rasio",
    nama_indikator="Rasio posyandu aktif terhadap total posyandu",
    file_sumber="turunan: posyandu_aktif / posyandu_total",
    kolom_nilai="-",
    kolom_kategori="-",
    nilai_kategori="-",
    kategori_label="",
    tipe="rasio",
    satuan="RASIO (0-1)",
    peran="turunan",
    catatan="Dihitung dari posyandu_aktif / posyandu_total; NA bila rasio > 1 atau komponen NA.",
)

ID_ORDER = [s["id_indikator"] for s in SERIES_SPECS] + [DERIVED_SPEC["id_indikator"]]
# Variabel untuk statistik univariat (termasuk outcome beban absolut)
UNIVARIATE_VARS = [
    "stunting_persen",
    "stunting_jumlah",
    "balita_kurang_gizi_bbu",
    "bblr_persen",
    "asi_eksklusif_persen",
    "imd_persen",
    "sanitasi_layak_persen",
    "diare_balita",
    "posyandu_aktif_rasio",
    "nakes_gizi",
]
# Variabel untuk korelasi/bivariat: stunting_persen sebagai outcome; tanpa stunting_jumlah
# (beban absolut dipengaruhi ukuran populasi) dan tanpa seri pembanding 17107 yang tumpang tindih.
CORRELATION_VARS = [v for v in UNIVARIATE_VARS if v != "stunting_jumlah"]


# ---------------------------------------------------------------------------
# Utilitas
# ---------------------------------------------------------------------------
def parse_numeric(series: pd.Series) -> pd.Series:
    """Konversi string angka; koma desimal (format Indonesia) dinormalkan ke titik."""
    s = series.astype(str).str.strip()
    comma_mask = s.str.match(r"^-?\d+,\d+$")
    normalized = s.copy()
    normalized.loc[comma_mask] = normalized.loc[comma_mask].str.replace(",", ".", regex=False)
    return pd.to_numeric(normalized, errors="raise")


def jenis_wilayah(nama: str) -> str:
    return "Kota" if str(nama).upper().startswith("KOTA ") else "Kabupaten"


def _title_wilayah(nama: str) -> str:
    return " ".join(word.capitalize() for word in str(nama).split())


def load_region_master() -> pd.DataFrame:
    """Master 27 kab/kota dari file stunting (wilayah paling lengkap)."""
    df = pd.read_csv(
        RAW_DIR / "jumlah_balita_stunting_berdasarkan_kabupaten_kota_di.csv",
        dtype=str,
    )
    reg = (
        df[
            [
                "kode_provinsi",
                "nama_provinsi",
                "kode_kabupaten_kota",
                "nama_kabupaten_kota",
            ]
        ]
        .drop_duplicates()
        .sort_values("kode_kabupaten_kota")
        .reset_index(drop=True)
    )
    reg["kode_provinsi"] = reg["kode_provinsi"].str.strip()
    reg["kode_kabupaten_kota"] = reg["kode_kabupaten_kota"].str.strip()
    reg["nama_provinsi"] = reg["nama_provinsi"].str.strip()
    reg["nama_kabupaten_kota"] = reg["nama_kabupaten_kota"].str.strip()
    reg["nama_wilayah"] = reg["nama_kabupaten_kota"].map(_title_wilayah)
    reg["jenis_wilayah"] = reg["nama_kabupaten_kota"].map(jenis_wilayah)
    return reg


def _read_file_cached(fname: str, cache: dict) -> pd.DataFrame:
    if fname not in cache:
        cache[fname] = pd.read_csv(RAW_DIR / fname, dtype=str)
    return cache[fname]


def build_source_long(region_master: pd.DataFrame) -> pd.DataFrame:
    """Gabungkan 14 seri sumber menjadi tidy long (belum ada aturan pembersihan)."""
    cache: dict[str, pd.DataFrame] = {}
    frames = []
    for spec in SERIES_SPECS:
        df = _read_file_cached(spec["file_sumber"], cache).copy()
        if spec["kolom_kategori"] is not None:
            df = df[df[spec["kolom_kategori"]].astype(str).str.strip() == spec["nilai_kategori"]].copy()
        raw_text = df[spec["kolom_nilai"]].astype(str).str.strip()
        parsed = parse_numeric(raw_text)
        out = pd.DataFrame(
            {
                "kode_provinsi": df["kode_provinsi"].astype(str).str.strip(),
                "nama_provinsi": df["nama_provinsi"].astype(str).str.strip(),
                "kode_kabupaten_kota": df["kode_kabupaten_kota"].astype(str).str.strip(),
                "nama_kabupaten_kota": df["nama_kabupaten_kota"].astype(str).str.strip(),
                "tahun": df["tahun"].astype(int),
                "id_indikator": spec["id_indikator"],
                "nama_indikator": spec["nama_indikator"],
                "kategori": spec["kategori_label"],
                "tipe": spec["tipe"],
                "satuan": spec["satuan"],
                "peran": spec["peran"],
                "nilai_teks_asli": raw_text.values,
                "nilai_mentah": parsed.values,
                "sumber_file": spec["file_sumber"],
            }
        )
        frames.append(out)

    long = pd.concat(frames, ignore_index=True)
    long = long.merge(
        region_master[["kode_kabupaten_kota", "nama_wilayah", "jenis_wilayah"]],
        on="kode_kabupaten_kota",
        how="left",
        validate="many_to_one",
    )
    assert long["nama_wilayah"].notna().all(), "Ada kode kabupaten/kota yang tidak ada di master wilayah"
    long["dalam_panel_utama"] = long["tahun"].between(MAIN_START, MAIN_END)
    long["flag_kualitas"] = "valid"
    long["keterangan_flag"] = ""
    long["nilai_analisis"] = long["nilai_mentah"].astype(float)
    return long


# ---------------------------------------------------------------------------
# Aturan flag & pembersihan
# ---------------------------------------------------------------------------
FLAG_DESCRIPTIONS = {
    "valid": "Tidak ada masalah kualitas yang terdeteksi.",
    "desimal_bergeser_dikoreksi_x1000": (
        "Nilai 2024 berupa pecahan kecil (mis. 5,845) sementara tahun lain ribuan; "
        "indikasi desimal bergeser. Dikoreksi x1000 dan ditandai."
    ),
    "persentase_di_luar_rentang": "Nilai persentase di luar rentang wajar 0-100; dikosongkan dari nilai_analisis.",
    "nol_mencurigakan": (
        "Nilai nol tidak wajar untuk indikator ini (tidak konsisten dengan tahun lain/daerah lain); "
        "dikosongkan dari nilai_analisis."
    ),
    "outlier_ekstrem": "Nilai ekstrem yang tidak konsisten dengan deret/daerah lain; dikosongkan dari nilai_analisis.",
    "konstan_2025_tidak_wajar": (
        "Tahun 2025 seluruh 27 kab/kota bernilai 100 (konstan); indikasi placeholder/tidak wajar; "
        "dikosongkan dari nilai_analisis dan tidak dipakai di tren utama."
    ),
    "tidak_dapat_dibandingkan_2025": (
        "Tahun 2025 turun drastis di hampir semua kab/kota (5 di antaranya nol) sehingga tidak "
        "dapat dibandingkan dengan 2019-2024; dikosongkan dari nilai_analisis."
    ),
    "penurunan_drastis_2025": (
        "Nilai 2025 turun >30 poin persentase dari 2024 (dari >80% menjadi <50%); indikasi masalah "
        "pelaporan 2025; dikosongkan dari nilai_analisis."
    ),
    "rasio_tidak_valid": "Rasio posyandu aktif/total > 1 (tidak mungkin); dikosongkan dari nilai_analisis.",
    "komponen_tidak_valid": "Salah satu komponen rasio di-flag/tidak valid; rasio dikosongkan dari nilai_analisis.",
}

FLAG_ACTION = {
    "valid": "-",
    "desimal_bergeser_dikoreksi_x1000": "Dikoreksi x1000 (nilai_analisis = nilai_mentah x 1000); flag dipertahankan.",
    "persentase_di_luar_rentang": "Dikosongkan (NA) dari nilai_analisis.",
    "nol_mencurigakan": "Dikosongkan (NA) dari nilai_analisis.",
    "outlier_ekstrem": "Dikosongkan (NA) dari nilai_analisis.",
    "konstan_2025_tidak_wajar": "Dikosongkan (NA) dari nilai_analisis; nilai mentah tetap untuk audit 2025.",
    "tidak_dapat_dibandingkan_2025": "Dikosongkan (NA) dari nilai_analisis; nilai mentah tetap untuk audit 2025.",
    "penurunan_drastis_2025": "Dikosongkan (NA) dari nilai_analisis; nilai mentah tetap untuk audit 2025.",
    "rasio_tidak_valid": "Dikosongkan (NA) dari nilai_analisis.",
    "komponen_tidak_valid": "Dikosongkan (NA) dari nilai_analisis.",
}


def _set_flag(df: pd.DataFrame, mask: pd.Series, code: str, detail: str | None = None) -> None:
    """Terapkan flag pada baris mask; baris yang sudah punya flag non-valid tidak ditimpa."""
    idx = df.index[mask & (df["flag_kualitas"] == "valid")]
    df.loc[idx, "flag_kualitas"] = code
    df.loc[idx, "keterangan_flag"] = detail if detail is not None else FLAG_DESCRIPTIONS[code]


def apply_cleaning_rules(long: pd.DataFrame) -> pd.DataFrame:
    """Terapkan seluruh aturan pembersihan/flag secara eksplisit dan berurutan."""
    df = long.copy()
    df["nilai_analisis"] = df["nilai_mentah"].astype(float)

    # 1) Koreksi 4 nilai od_17474 tahun 2024 yang desimalnya bergeser (x1000)
    m = (
        (df["id_indikator"] == "balita_kurang_gizi_bbu")
        & (df["tahun"] == 2024)
        & (df["nilai_mentah"] < 100)
        & (df["nilai_mentah"] % 1 != 0)
    )
    assert int(m.sum()) == 4, f"Jumlah nilai desimal bergeser 17474 tidak sesuai: {int(m.sum())}"
    detail = (
        "Nilai 2024 berupa pecahan kecil (5,845-14,962) sementara tahun lain ribuan; "
        "indikasi desimal bergeser. Dikoreksi x1000 dan ditandai."
    )
    _set_flag(df, m, "desimal_bergeser_dikoreksi_x1000", detail)
    df.loc[m, "nilai_analisis"] = df.loc[m, "nilai_mentah"] * 1000

    # 2) Persentase di luar [0, 100]
    m = (df["tipe"] == "persen") & ((df["nilai_mentah"] < 0) | (df["nilai_mentah"] > 100))
    _set_flag(df, m, "persentase_di_luar_rentang")
    df.loc[m, "nilai_analisis"] = np.nan

    # 3) Special 2025: sanitasi konstan 100
    m = (df["id_indikator"] == "sanitasi_layak_persen") & (df["tahun"] == 2025)
    _set_flag(df, m, "konstan_2025_tidak_wajar")
    df.loc[m, "nilai_analisis"] = np.nan

    # 4) Special 2025: posyandu aktif tidak dapat dibandingkan (termasuk 5 nilai nol)
    m = (df["id_indikator"] == "posyandu_aktif") & (df["tahun"] == 2025)
    _set_flag(df, m, "tidak_dapat_dibandingkan_2025")
    df.loc[m, "nilai_analisis"] = np.nan

    # 5) Special 2025: IMD turun >30 poin persentase dari 2024 (hanya 3 daerah)
    imd = df[df["id_indikator"] == "imd_persen"].pivot_table(
        index="kode_kabupaten_kota", columns="tahun", values="nilai_mentah", aggfunc="first"
    )
    drop_regions = sorted(imd.index[(imd[2024] - imd[2025]) > 30].tolist())
    assert drop_regions == ["3217", "3277", "3278"], f"Daerah IMD drop tak terduga: {drop_regions}"
    m = (
        (df["id_indikator"] == "imd_persen")
        & (df["tahun"] == 2025)
        & (df["kode_kabupaten_kota"].isin(drop_regions))
    )
    detail = (
        "Nilai 2025 turun >30 poin persentase dari 2024 (Cimahi 91,97->15,02; "
        "Bandung Barat 97,51->27,01; Kota Tasikmalaya 85,07->46,50); indikasi masalah pelaporan 2025."
    )
    _set_flag(df, m, "penurunan_drastis_2025", detail)
    df.loc[m, "nilai_analisis"] = np.nan

    # 6) Outlier ekstrem yang terverifikasi
    # 6a) BBLR Kota Banjar 2021 = 21% (nilai lain <= 7,66%)
    m = (
        (df["id_indikator"] == "bblr_persen")
        & (df["kode_kabupaten_kota"] == "3279")
        & (df["tahun"] == 2021)
    )
    _set_flag(
        df,
        m,
        "outlier_ekstrem",
        "BBLR Kota Banjar 2021 = 21%, jauh di atas daerah/tahun lain (maksimum lain 7,66%); dikosongkan.",
    )
    df.loc[m, "nilai_analisis"] = np.nan

    # 6b) Total posyandu Kabupaten Cirebon 2019 = 3 unit (tidak konsisten dengan posyandu aktif 1.529)
    m = (
        (df["id_indikator"] == "posyandu_total")
        & (df["kode_kabupaten_kota"] == "3209")
        & (df["tahun"] == 2019)
    )
    _set_flag(
        df,
        m,
        "outlier_ekstrem",
        "Total posyandu Kabupaten Cirebon 2019 = 3 unit, tidak konsisten dengan posyandu aktif 1.529 dan tahun lain (~2.600); dikosongkan.",
    )
    df.loc[m, "nilai_analisis"] = np.nan

    # 7) Nol mencurigakan (semua seri sumber yang tersisa; 2025 posyandu aktif sudah ditangani)
    m = (df["nilai_mentah"] == 0) & (df["flag_kualitas"] == "valid")
    _set_flag(df, m, "nol_mencurigakan")
    df.loc[m, "nilai_analisis"] = np.nan

    return df


def add_derived_ratio(df: pd.DataFrame) -> tuple[pd.DataFrame, list[dict]]:
    """Tambahkan seri turunan rasio posyandu aktif/total ke tidy long."""
    base = df[df["id_indikator"].isin(["posyandu_aktif", "posyandu_total"])].copy()
    wide = base.pivot_table(
        index=["kode_kabupaten_kota", "tahun"],
        columns="id_indikator",
        values=["nilai_mentah", "nilai_analisis"],
        aggfunc="first",
    )
    wide.columns = [f"{a}__{b}" for a, b in wide.columns]
    wide = wide.reset_index()
    # Seri posyandu aktif baru tersedia mulai 2019; rasio mengikuti cakupan tersebut.
    wide = wide[wide["tahun"].between(2019, 2025)].reset_index(drop=True)

    raw_active = wide["nilai_mentah__posyandu_aktif"]
    raw_total = wide["nilai_mentah__posyandu_total"]
    ana_active = wide["nilai_analisis__posyandu_aktif"]
    ana_total = wide["nilai_analisis__posyandu_total"]

    wide["rasio_mentah"] = raw_active / raw_total.replace(0, np.nan)
    ratio_ana = ana_active / ana_total
    wide["rasio_analisis"] = ratio_ana
    # Rasio > 1 tidak valid (hanya mungkin jika komponen belum di-flag)
    invalid_ratio = ratio_ana > 1
    wide.loc[invalid_ratio, "rasio_analisis"] = np.nan

    # Info wilayah dari baris pertama
    region = df[["kode_kabupaten_kota", "kode_provinsi", "nama_provinsi", "nama_kabupaten_kota", "nama_wilayah", "jenis_wilayah"]].drop_duplicates("kode_kabupaten_kota")
    wide = wide.merge(region, on="kode_kabupaten_kota", how="left", validate="many_to_one")

    derived_rows = []
    for _, r in wide.iterrows():
        flag = "valid"
        ket = ""
        if pd.isna(r["nilai_analisis__posyandu_aktif"]) or pd.isna(r["nilai_analisis__posyandu_total"]):
            if r["tahun"] == 2025 and pd.isna(r["nilai_analisis__posyandu_aktif"]):
                flag = "tidak_dapat_dibandingkan_2025"
                ket = FLAG_DESCRIPTIONS[flag] + " Komponen posyandu aktif 2025 di-flag."
            else:
                flag = "komponen_tidak_valid"
                detail = "Salah satu komponen rasio tidak valid."
                if r["kode_kabupaten_kota"] == "3209" and r["tahun"] == 2019:
                    detail = "Total posyandu Kabupaten Cirebon 2019 (3 unit) di-flag outlier; rasio tidak dihitung."
                ket = detail
        elif bool(invalid_ratio.loc[r.name]):
            flag = "rasio_tidak_valid"
            ket = (
                f"Rasio posyandu aktif/total = {r['rasio_mentah']:.3f} (>1) di Kabupaten Kuningan 2021 "
                "(1.346 aktif / 1.136 total); dikosongkan."
            )
        derived_rows.append(
            {
                "kode_provinsi": r["kode_provinsi"],
                "nama_provinsi": r["nama_provinsi"],
                "kode_kabupaten_kota": r["kode_kabupaten_kota"],
                "nama_kabupaten_kota": r["nama_kabupaten_kota"],
                "nama_wilayah": r["nama_wilayah"],
                "jenis_wilayah": r["jenis_wilayah"],
                "tahun": int(r["tahun"]),
                "dalam_panel_utama": MAIN_START <= int(r["tahun"]) <= MAIN_END,
                "id_indikator": DERIVED_SPEC["id_indikator"],
                "nama_indikator": DERIVED_SPEC["nama_indikator"],
                "kategori": DERIVED_SPEC["kategori_label"],
                "tipe": DERIVED_SPEC["tipe"],
                "satuan": DERIVED_SPEC["satuan"],
                "peran": DERIVED_SPEC["peran"],
                "nilai_teks_asli": f"{int(r['nilai_mentah__posyandu_aktif'])}/{int(r['nilai_mentah__posyandu_total'])}",
                "nilai_mentah": float(r["rasio_mentah"]) if pd.notna(r["rasio_mentah"]) else np.nan,
                "nilai_analisis": float(r["rasio_analisis"]) if pd.notna(r["rasio_analisis"]) else np.nan,
                "flag_kualitas": flag,
                "keterangan_flag": ket,
                "sumber_file": DERIVED_SPEC["file_sumber"],
            }
        )
    derived = pd.DataFrame(derived_rows)
    out = pd.concat([df, derived], ignore_index=True)
    out["sort_id"] = out["id_indikator"].map({k: i for i, k in enumerate(ID_ORDER)})
    out = out.sort_values(["sort_id", "tahun", "kode_kabupaten_kota"]).drop(columns="sort_id").reset_index(drop=True)
    return out, derived_rows


# ---------------------------------------------------------------------------
# Output turunan
# ---------------------------------------------------------------------------
def build_panel(tidy: pd.DataFrame, region_master: pd.DataFrame) -> pd.DataFrame:
    """Panel lebar: satu baris per kab/kota-tahun (2014-2025), kolom = nilai_analisis."""
    idx = pd.MultiIndex.from_product(
        [sorted(region_master["kode_kabupaten_kota"]), PANEL_YEARS],
        names=["kode_kabupaten_kota", "tahun"],
    ).to_frame(index=False)
    values = (
        tidy.pivot_table(
            index=["kode_kabupaten_kota", "tahun"],
            columns="id_indikator",
            values="nilai_analisis",
            aggfunc="first",
        )
        .reindex(columns=ID_ORDER)
        .reset_index()
    )
    panel = idx.merge(values, on=["kode_kabupaten_kota", "tahun"], how="left", validate="one_to_one")
    panel = panel.merge(
        region_master[
            [
                "kode_kabupaten_kota",
                "nama_kabupaten_kota",
                "nama_wilayah",
                "jenis_wilayah",
                "kode_provinsi",
                "nama_provinsi",
            ]
        ],
        on="kode_kabupaten_kota",
        how="left",
        validate="many_to_one",
    )
    panel["dalam_panel_utama"] = panel["tahun"].between(MAIN_START, MAIN_END)
    panel["posyandu_aktif_rasio"] = panel["posyandu_aktif_rasio"].round(4)
    front = [
        "kode_provinsi",
        "nama_provinsi",
        "kode_kabupaten_kota",
        "nama_kabupaten_kota",
        "nama_wilayah",
        "jenis_wilayah",
        "tahun",
        "dalam_panel_utama",
    ]
    panel = panel[front + ID_ORDER]
    # Urutkan kolom indikator sesuai ID_ORDER
    return panel.sort_values(["tahun", "kode_kabupaten_kota"]).reset_index(drop=True)


def build_log_anomali(tidy: pd.DataFrame) -> pd.DataFrame:
    log = tidy[tidy["flag_kualitas"] != "valid"].copy()
    log["tindakan"] = log["flag_kualitas"].map(FLAG_ACTION)
    log["alasan"] = log["keterangan_flag"]
    cols = [
        "kode_kabupaten_kota",
        "nama_kabupaten_kota",
        "nama_wilayah",
        "tahun",
        "id_indikator",
        "nama_indikator",
        "kategori",
        "nilai_teks_asli",
        "nilai_mentah",
        "nilai_analisis",
        "flag_kualitas",
        "tindakan",
        "alasan",
        "sumber_file",
    ]
    log = log[cols].sort_values(["id_indikator", "tahun", "kode_kabupaten_kota"]).reset_index(drop=True)
    return log


def build_metadata_dataset() -> pd.DataFrame:
    rows = []
    for i, item in enumerate(DATASET_CATALOG, start=1):
        loc_dir = RAW_DIR if item["status"] == "digunakan" else EXCLUDED_DIR
        path = loc_dir / item["nama_file"]
        if not path.exists():
            # fallback agar metadata tetap bisa dibuat jika posisi file berbeda
            alt = EXCLUDED_DIR / item["nama_file"] if item["status"] == "digunakan" else RAW_DIR / item["nama_file"]
            if alt.exists():
                path = alt
        df = pd.read_csv(path, dtype=str)
        years = pd.to_numeric(df["tahun"], errors="coerce").dropna().astype(int)
        rows.append(
            {
                "no": i,
                "nama_file": item["nama_file"],
                "status": item["status"],
                "kelompok": item["kelompok"],
                "indikator_utama": item["indikator_utama"],
                "alasan": item["alasan"],
                "lokasi_file": f"data/{loc_dir.name}/{item['nama_file']}",
                "jumlah_baris": len(df),
                "tahun_min": int(years.min()),
                "tahun_max": int(years.max()),
                "jumlah_tahun": int(years.nunique()),
                "jumlah_kabupaten_kota": int(df["kode_kabupaten_kota"].nunique()),
            }
        )
    return pd.DataFrame(rows)


def build_metadata_indikator(tidy_with_derived: pd.DataFrame) -> pd.DataFrame:
    rows = []
    specs = SERIES_SPECS + [DERIVED_SPEC]
    for spec in specs:
        sub = tidy_with_derived[tidy_with_derived["id_indikator"] == spec["id_indikator"]]
        rows.append(
            {
                "id_indikator": spec["id_indikator"],
                "nama_indikator": spec["nama_indikator"],
                "file_sumber": spec["file_sumber"],
                "kolom_nilai": spec["kolom_nilai"],
                "kolom_kategori": spec["kolom_kategori"] if spec["kolom_kategori"] is not None else "",
                "nilai_kategori": spec["nilai_kategori"] if spec["nilai_kategori"] is not None else "",
                "kategori": spec["kategori_label"],
                "tipe": spec["tipe"],
                "satuan": spec["satuan"],
                "peran": spec["peran"],
                "tahun_min": int(sub["tahun"].min()),
                "tahun_max": int(sub["tahun"].max()),
                "jumlah_baris": int(len(sub)),
                "jumlah_valid_analisis": int(sub["nilai_analisis"].notna().sum()),
                "jumlah_flag": int((sub["flag_kualitas"] != "valid").sum()),
                "catatan": spec["catatan"],
            }
        )
    return pd.DataFrame(rows)


# ---------------------------------------------------------------------------
# Validasi & main
# ---------------------------------------------------------------------------
def run_wrangling(verbose: bool = True) -> dict:
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    TABLES_DIR.mkdir(parents=True, exist_ok=True)

    raw_files = sorted(p.name for p in RAW_DIR.glob("*.csv"))
    excluded_files = sorted(p.name for p in EXCLUDED_DIR.glob("*.csv"))
    catalog_used = sorted(d["nama_file"] for d in DATASET_CATALOG if d["status"] == "digunakan")
    catalog_excluded = sorted(d["nama_file"] for d in DATASET_CATALOG if d["status"] == "dieliminasi")
    assert raw_files == catalog_used, f"File di data/raw tidak sesuai katalog: {set(raw_files) ^ set(catalog_used)}"
    assert excluded_files == catalog_excluded, f"File di data/excluded tidak sesuai katalog: {set(excluded_files) ^ set(catalog_excluded)}"
    assert len(raw_files) == 12 and len(excluded_files) == 10

    master = load_region_master()
    assert len(master) == 27, f"Master wilayah harus 27, ditemukan {len(master)}"
    assert master["kode_kabupaten_kota"].is_unique and master["nama_kabupaten_kota"].is_unique

    source_long = build_source_long(master)
    assert source_long["nilai_mentah"].notna().all(), "Ada nilai yang gagal diparse menjadi numerik"
    assert not source_long.duplicated(["id_indikator", "kode_kabupaten_kota", "tahun"]).any()

    cleaned = apply_cleaning_rules(source_long)
    tidy, _ = add_derived_ratio(cleaned)

    # Validasi hasil
    assert tidy["nilai_mentah"].notna().all(), "Nilai mentah tidak boleh kosong setelah parsing"
    assert not tidy.duplicated(["id_indikator", "kode_kabupaten_kota", "tahun"]).any()
    assert tidy["kode_kabupaten_kota"].nunique() == 27
    # Semua seri sumber lengkap 27 kab per tahun yang tersedia
    for _id, sub in tidy[tidy["id_indikator"] != "posyandu_aktif_rasio"].groupby("id_indikator"):
        counts = sub.groupby("tahun")["kode_kabupaten_kota"].nunique()
        assert (counts == 27).all(), f"Cakupan wilayah tidak lengkap untuk {_id}: {counts.to_dict()}"
    # Panel utama 2019-2024: setiap seri sumber harus punya 162 baris (27 x 6)
    main = tidy[tidy["dalam_panel_utama"]]
    for _id, sub in main[main["id_indikator"] != "posyandu_aktif_rasio"].groupby("id_indikator"):
        assert len(sub) == 162, f"Baris panel utama {_id} != 162: {len(sub)}"
        assert set(sub["tahun"].unique()) == set(range(MAIN_START, MAIN_END + 1))
    # Semua seri (termasuk turunan) cover 2019-2024
    assert (main.groupby("id_indikator").size() == 162).all(), "Panel utama 2019-2024 tidak lengkap 162 baris untuk semua seri"

    panel = build_panel(tidy, master)
    assert len(panel) == 27 * len(PANEL_YEARS) == 324
    assert not panel.duplicated(["kode_kabupaten_kota", "tahun"]).any()
    assert (panel["dalam_panel_utama"].sum() == 162)
    # Konsistensi panel vs tidy
    check = panel.melt(
        id_vars=["kode_kabupaten_kota", "tahun"],
        value_vars=ID_ORDER,
        var_name="id_indikator",
        value_name="panel_value",
    ).merge(
        tidy[["kode_kabupaten_kota", "tahun", "id_indikator", "nilai_analisis"]],
        on=["kode_kabupaten_kota", "tahun", "id_indikator"],
        how="left",
        validate="one_to_one",
    )
    ok = (
        (check["panel_value"].isna() & check["nilai_analisis"].isna())
        | np.isclose(check["panel_value"].astype(float), check["nilai_analisis"].astype(float), equal_nan=True)
    )
    # rasio dibulatkan 4 desimal di panel
    ratio_mask = check["id_indikator"] == "posyandu_aktif_rasio"
    ok_ratio = (
        (check["panel_value"].isna() & check["nilai_analisis"].isna())
        | np.isclose(check["panel_value"].astype(float), check["nilai_analisis"].astype(float), atol=5e-5, equal_nan=True)
    )
    assert bool(ok[~ratio_mask].all() and ok_ratio[ratio_mask].all()), "Panel tidak konsisten dengan tidy long"

    log = build_log_anomali(tidy)
    meta_dataset = build_metadata_dataset()
    meta_indikator = build_metadata_indikator(tidy)

    # Tulis output
    master.to_csv(PROCESSED_DIR / "master_wilayah.csv", index=False, encoding="utf-8-sig")
    meta_dataset.to_csv(PROCESSED_DIR / "metadata_dataset.csv", index=False, encoding="utf-8-sig")
    meta_indikator.to_csv(PROCESSED_DIR / "metadata_indikator.csv", index=False, encoding="utf-8-sig")
    tidy_out = tidy[
        [
            "kode_provinsi",
            "nama_provinsi",
            "kode_kabupaten_kota",
            "nama_kabupaten_kota",
            "nama_wilayah",
            "jenis_wilayah",
            "tahun",
            "dalam_panel_utama",
            "id_indikator",
            "nama_indikator",
            "kategori",
            "tipe",
            "satuan",
            "peran",
            "nilai_teks_asli",
            "nilai_mentah",
            "nilai_analisis",
            "flag_kualitas",
            "keterangan_flag",
            "sumber_file",
        ]
    ].sort_values(["tahun", "kode_kabupaten_kota", "id_indikator"]).reset_index(drop=True)
    tidy_out.to_csv(PROCESSED_DIR / "tidy_long.csv", index=False, encoding="utf-8-sig")
    panel.to_csv(PROCESSED_DIR / "panel_kabupaten_tahun.csv", index=False, encoding="utf-8-sig")
    log.to_csv(PROCESSED_DIR / "log_anomali.csv", index=False, encoding="utf-8-sig")

    # Ringkasan validasi
    source = tidy[tidy["id_indikator"] != "posyandu_aktif_rasio"]
    main_source = source[source["dalam_panel_utama"]]
    summary = {
        "raw_files": len(raw_files),
        "excluded_files": len(excluded_files),
        "master_wilayah": int(len(master)),
        "source_series": len(SERIES_SPECS),
        "total_series_with_derived": len(ID_ORDER),
        "tidy_long_rows": int(len(tidy_out)),
        "tidy_source_rows": int(len(source)),
        "tidy_derived_rows": int((tidy["id_indikator"] == "posyandu_aktif_rasio").sum()),
        "panel_rows": int(len(panel)),
        "panel_years": [int(PANEL_YEARS[0]), int(PANEL_YEARS[-1])],
        "main_panel_years": [MAIN_START, MAIN_END],
        "main_panel_kab_years": int(panel["dalam_panel_utama"].sum()),
        "main_panel_source_rows": int(len(main_source)),
        "main_panel_expected_source_rows": int(len(SERIES_SPECS) * 27 * (MAIN_END - MAIN_START + 1)),
        "flag_counts_by_code": log["flag_kualitas"].value_counts().to_dict(),
        "flag_rows_total": int(len(log)),
        "flag_source_cells": int((source["flag_kualitas"] != "valid").sum()),
        "flag_derived_cells": int(((tidy["id_indikator"] == "posyandu_aktif_rasio") & (tidy["flag_kualitas"] != "valid")).sum()),
        "raw_numeric_parse_success_pct": 100.0,
        "duplicate_keys_tidy": int(tidy.duplicated(["id_indikator", "kode_kabupaten_kota", "tahun"]).sum()),
        "duplicate_keys_panel": int(panel.duplicated(["kode_kabupaten_kota", "tahun"]).sum()),
        "main_panel_valid_counts_by_indicator": (
            main.groupby("id_indikator")["nilai_analisis"].apply(lambda s: int(s.notna().sum())).to_dict()
        ),
    }
    (REPORTS_DIR / "validasi_wrangling.json").write_text(json.dumps(summary, indent=2, ensure_ascii=False), encoding="utf-8")

    if verbose:
        print("Wrangling selesai.")
        print(f"  raw={summary['raw_files']}, excluded={summary['excluded_files']}, wilayah={summary['master_wilayah']}")
        print(f"  seri sumber={summary['source_series']}, total seri (dengan turunan)={summary['total_series_with_derived']}")
        print(f"  tidy_long={summary['tidy_long_rows']} baris, panel={summary['panel_rows']} baris")
        print(f"  panel utama {MAIN_START}-{MAIN_END}: {summary['main_panel_kab_years']} kab/kota-tahun; sumber={summary['main_panel_source_rows']} baris")
        print(f"  flag: {summary['flag_rows_total']} baris (sumber={summary['flag_source_cells']}, turunan={summary['flag_derived_cells']})")
        print("  rincian flag:", summary["flag_counts_by_code"])
    return summary


if __name__ == "__main__":
    run_wrangling()
