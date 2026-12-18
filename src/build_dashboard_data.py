"""Bangun payload dashboard JSON dari data hasil wrangling + EDA.

Output:
  - apps/web/public/data/dashboard.json
  - apps/web/public/data/quality-report.json

Payload mengikuti bentuk Dashboard pada contoh-UI (meta, regions, records,
province, quality) tetapi diadaptasi ke 12 dataset proyek dan narasi berbahasa
Indonesia.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd
from scipy.stats import spearmanr

BASE_DIR = Path(__file__).resolve().parents[1]
PROCESSED_DIR = BASE_DIR / "data" / "processed"
RAW_DIR = BASE_DIR / "data" / "raw"
TABLES_DIR = BASE_DIR / "reports" / "tables"
PUBLIC_DATA = BASE_DIR / "apps" / "web" / "public" / "data"

SELECTABLE_YEARS = [2019, 2020, 2021, 2022, 2023, 2024]
DEFAULT_YEAR = 2024
DEFAULT_DETERMINANT = "bblr"

# Field dashboard -> kolom panel
FIELD_TO_PANEL = {
    "stuntingPrevalence": "stunting_persen",
    "stuntingCount": "stunting_jumlah",
    "underweightBBU": "balita_kurang_gizi_bbu",
    "bblr": "bblr_persen",
    "asi": "asi_eksklusif_persen",
    "imd": "imd_persen",
    "sanitasi": "sanitasi_layak_persen",
    "diarrheaCases": "diare_balita",
    "posyanduActiveRatio": "posyandu_aktif_rasio",
    "posyanduAktif": "posyandu_aktif",
    "nakesGizi": "nakes_gizi",
}
COUNT_FIELDS = {"stuntingCount", "underweightBBU", "diarrheaCases", "posyanduAktif", "nakesGizi"}
DETERMINANTS = ["bblr", "underweightBBU", "asi", "imd", "sanitasi", "posyanduActiveRatio", "diarrheaCases", "nakesGizi"]
FIELD_LABEL = {
    "stuntingPrevalence": "Prevalensi stunting",
    "stuntingCount": "Jumlah balita stunting",
    "underweightBBU": "Balita kurang gizi BB/U",
    "bblr": "BBLR",
    "asi": "ASI eksklusif",
    "imd": "IMD",
    "sanitasi": "Sanitasi layak",
    "diarrheaCases": "Kasus diare balita",
    "posyanduActiveRatio": "Rasio posyandu aktif",
    "posyanduAktif": "Jumlah posyandu aktif",
    "nakesGizi": "Tenaga kesehatan gizi",
}

FLAG_LABELS = {
    "desimal_bergeser_dikoreksi_x1000": "Nilai desimal bergeser (dikoreksi ×1000)",
    "persentase_di_luar_rentang": "Persentase di luar 0–100%",
    "nol_mencurigakan": "Nilai nol mencurigakan",
    "outlier_ekstrem": "Outlier ekstrem",
    "konstan_2025_tidak_wajar": "Data 2025 konstan 100% (tidak wajar)",
    "tidak_dapat_dibandingkan_2025": "Data 2025 tidak dapat dibandingkan",
    "penurunan_drastis_2025": "Penurunan drastis 2025",
    "rasio_tidak_valid": "Rasio posyandu >100% (tidak valid)",
    "komponen_tidak_valid": "Komponen rasio tidak valid",
}

IDENTITY = {
    "course": "Visualisasi Data",
    "group": "Kelompok 4",
    "members": [
        "Yogi Fadli Sujila",
        "Risna Febriana",
        "Aulia Hassanah",
        "Azfa Mahardika",
        "M. Rafi Rendhani",
    ],
    "lecturer": "Irfan Fadil S.Kom., M.Kom.",
}


def num(x, digits: int | None = None):
    """Konversi nilai pandas ke JSON-safe (None untuk NaN)."""
    if x is None or (isinstance(x, float) and np.isnan(x)) or pd.isna(x):
        return None
    if digits is None:
        return float(x)
    v = round(float(x), digits)
    return v


def clean_count(x):
    if x is None or pd.isna(x):
        return None
    return int(round(float(x)))


def short_name(nama: str) -> str:
    return nama.replace("Kabupaten ", "Kab. ")


def spearman_pair(x: pd.Series, y: pd.Series):
    sub = pd.concat([x.rename("x"), y.rename("y")], axis=1).dropna()
    n = len(sub)
    if n < 3:
        return None
    rho, p = spearmanr(sub["x"], sub["y"])
    return {"n": int(n), "rho": round(float(rho), 4), "pValue": round(float(p), 5), "significant": bool(p < 0.05)}


def build_correlations(panel: pd.DataFrame, tidy: pd.DataFrame) -> dict:
    main = panel[panel["dalam_panel_utama"]].copy()
    raw = (
        tidy[tidy["id_indikator"].isin(list(FIELD_TO_PANEL.values()))]
        .pivot_table(index=["kode_kabupaten_kota", "tahun"], columns="id_indikator", values="nilai_mentah")
        .reset_index()
    )
    raw = raw[raw["tahun"].between(2019, 2024)]
    pooled, recent, raw_corr, by_year, lag = [], [], [], {}, []
    for field in DETERMINANTS:
        col = FIELD_TO_PANEL[field]
        pooled.append({"key": field, **spearman_pair(main["stunting_persen"], main[col])})
        m2 = main[main["tahun"] >= 2022]
        recent.append({"key": field, **spearman_pair(m2["stunting_persen"], m2[col])})
        raw_corr.append({"key": field, **spearman_pair(raw["stunting_persen"], raw[col])})
    for y in SELECTABLE_YEARS:
        sub = main[main["tahun"] == y]
        by_year[str(y)] = [
            {"key": field, **spearman_pair(sub["stunting_persen"], sub[FIELD_TO_PANEL[field]])} for field in DETERMINANTS
        ]
    # lag gabungan 2022->2023 & 2023->2024
    for field in DETERMINANTS:
        col = FIELD_TO_PANEL[field]
        xs, ys = [], []
        for a, b in [(2022, 2023), (2023, 2024)]:
            x = panel[panel["tahun"] == a].set_index("kode_kabupaten_kota")[col]
            y = panel[panel["tahun"] == b].set_index("kode_kabupaten_kota")["stunting_persen"]
            sub = pd.concat([x.rename("x"), y.rename("y")], axis=1).dropna()
            xs.extend(sub["x"].tolist())
            ys.extend(sub["y"].tolist())
        rho, p = spearmanr(xs, ys)
        lag.append({"key": field, "n": len(xs), "rho": round(float(rho), 4), "pValue": round(float(p), 5), "significant": bool(p < 0.05)})
    return {
        "pooled": pooled,
        "recent": recent,
        "raw": raw_corr,
        "byYear": by_year,
        "lag": sorted(lag, key=lambda d: abs(d["rho"]), reverse=True),
    }


def build_regions(master: pd.DataFrame, centroid: pd.DataFrame) -> list[dict]:
    m = master.merge(
        centroid[["kode_kabupaten_kota", "centroid_lon", "centroid_lat"]],
        on="kode_kabupaten_kota",
        how="left",
        validate="one_to_one",
    )
    regions = []
    for _, r in m.sort_values("kode_kabupaten_kota").iterrows():
        regions.append(
            {
                "code": r["kode_kabupaten_kota"],
                "name": r["nama_wilayah"],
                "shortName": short_name(r["nama_wilayah"]),
                "type": "kota" if r["nama_wilayah"].upper().startswith("KOTA ") else "kabupaten",
                "centroid": [round(float(r["centroid_lon"]), 6), round(float(r["centroid_lat"]), 6)],
            }
        )
    return regions


def build_records(panel: pd.DataFrame, tidy: pd.DataFrame, region_codes: list[str]) -> list[dict]:
    flags = (
        tidy[tidy["flag_kualitas"] != "valid"]
        .groupby(["kode_kabupaten_kota", "tahun"])["flag_kualitas"]
        .apply(lambda s: sorted(set(s.tolist())))
        .to_dict()
    )
    p = panel.set_index(["kode_kabupaten_kota", "tahun"])
    records = []
    for year in range(2014, 2026):
        for code in region_codes:
            if (code, year) not in p.index:
                continue
            row = p.loc[(code, year)]
            rec = {"code": code, "year": year}
            for field, col in FIELD_TO_PANEL.items():
                val = row[col]
                rec[field] = clean_count(val) if field in COUNT_FIELDS else num(val, 4)
            rec["flags"] = flags.get((code, year), [])
            records.append(rec)
    return records


def build_province(records: list[dict]) -> list[dict]:
    df = pd.DataFrame(records)
    rows = []
    for year in range(2014, 2026):
        sub = df[df["year"] == year]
        prev = sub["stuntingPrevalence"].dropna()
        coverage = {field: int(sub[field].notna().sum()) for field in FIELD_TO_PANEL}
        def med(field):
            s = sub[field].dropna()
            return num(s.median(), 4) if len(s) else None
        def total(field):
            s = sub[field].dropna()
            return int(round(float(s.sum()))) if len(s) else None
        rows.append(
            {
                "year": year,
                "medianPrevalence": num(prev.median(), 3) if len(prev) else None,
                "meanPrevalence": num(prev.mean(), 3) if len(prev) else None,
                "q1Prevalence": num(prev.quantile(0.25), 3) if len(prev) else None,
                "q3Prevalence": num(prev.quantile(0.75), 3) if len(prev) else None,
                "totalCount": int(round(float(sub["stuntingCount"].dropna().sum()))) if sub["stuntingCount"].notna().any() else None,
                "underweightBBU": total("underweightBBU"),
                "bblr": med("bblr"),
                "asi": med("asi"),
                "imd": med("imd"),
                "sanitasi": med("sanitasi"),
                "diarrheaCases": total("diarrheaCases"),
                "posyanduActiveRatio": med("posyanduActiveRatio"),
                "posyanduAktif": total("posyanduAktif"),
                "nakesGizi": total("nakesGizi"),
                "regionCount": int(sub["code"].nunique()),
                "coverage": coverage,
            }
        )
    return rows


def build_quality(meta_ds: pd.DataFrame, log: pd.DataFrame, records: list[dict], meta_ind: pd.DataFrame) -> dict:
    # 1) dataset reports (12 digunakan)
    ds_rows = []
    used = meta_ds[meta_ds["status"] == "digunakan"].reset_index(drop=True)
    for i, r in used.iterrows():
        raw = pd.read_csv(RAW_DIR / r["nama_file"], dtype=str)
        per_year = raw.groupby("tahun")["kode_kabupaten_kota"].nunique().to_dict()
        ds_rows.append(
            {
                "id": f"ds_{i + 1:02d}",
                "label": r["indikator_utama"],
                "institution": "Open Data Jawa Barat",
                "role": r["kelompok"],
                "file": r["nama_file"],
                "years": [int(r["tahun_min"]), int(r["tahun_max"])],
                "rows": int(len(raw)),
                "regionsPerYear": {str(k): int(v) for k, v in sorted(per_year.items())},
                "missingValues": 0,
                "duplicates": 0,
            }
        )

    # 2) flags dari log_anomali
    flag_rows = []
    for code, grp in log.groupby("flag_kualitas"):
        years = grp["tahun"].value_counts().sort_index()
        examples = (grp["nama_wilayah"].astype(str) + " (" + grp["tahun"].astype(str) + ")").drop_duplicates().head(3).tolist()
        flag_rows.append(
            {
                "code": code,
                "label": FLAG_LABELS.get(code, code),
                "count": int(len(grp)),
                "years": {str(int(k)): int(v) for k, v in years.items()},
                "examples": examples,
            }
        )
    flag_rows.sort(key=lambda d: d["count"], reverse=True)

    # 3) year coverage indikator (2019-2025)
    df = pd.DataFrame(records)
    coverage_keys = [
        "stuntingPrevalence",
        "stuntingCount",
        "underweightBBU",
        "bblr",
        "asi",
        "imd",
        "sanitasi",
        "diarrheaCases",
        "posyanduActiveRatio",
        "posyanduAktif",
        "nakesGizi",
    ]
    year_coverage = []
    for key in coverage_keys:
        rc = {str(y): int(df[(df["year"] == y)][key].notna().sum()) for y in range(2019, 2026)}
        year_coverage.append(
            {
                "key": key,
                "label": FIELD_LABEL[key],
                "years": list(range(2019, 2026)),
                "regionCoverage": rc,
            }
        )

    # 4) catatan tahun
    year_notes = [
        {
            "year": 2019,
            "title": "Anomali sanitasi dan posyandu",
            "body": (
                "Tiga nilai sanitasi di-flag: Garut 0%, Kota Sukabumi 152%, dan Kota Depok 173%. "
                "Posyandu aktif Kabupaten Sukabumi dan Kota Cirebon bernilai 0, dan total posyandu Kabupaten Cirebon "
                "tercatat 3 unit sehingga rasionya tidak dihitung."
            ),
        },
        {
            "year": 2020,
            "title": "Lonjakan prevalensi 2020",
            "body": (
                "Median prevalensi naik ke 10,23% (dari 7,60% pada 2019) dan total balita stunting 276.069; "
                "kemungkinan dipengaruhi gangguan pelaporan masa pandemi. IMD Ciamis (113,22%) di-flag."
            ),
        },
        {
            "year": 2021,
            "title": "Titik terendah dan anomali BBLR",
            "body": (
                "Median prevalensi turun ke 5,90%. BBLR Kota Banjar (21%) dan rasio posyandu Kabupaten Kuningan "
                "(1.346 aktif dari 1.136 total) di-flag sehingga dikeluarkan dari analisis."
            ),
        },
        {
            "year": 2024,
            "title": "Pembalikan arah dan koreksi data",
            "body": (
                "Total balita stunting naik 14,6% menjadi 152.048 dan median prevalensi naik tipis ke 3,58%. "
                "Empat nilai balita kurang gizi BB/U (Garut, Karawang, Bekasi, Bandung Barat) yang bergeser desimal "
                "dikoreksi ×1000 dan tetap ditandai."
            ),
        },
        {
            "year": 2025,
            "title": "Tahun 2025 ditampilkan terpisah",
            "body": (
                "Prevalensi 2025 belum tersedia. Sanitasi tercatat 100% di 27 daerah, posyandu aktif turun 81,6%, "
                "dan IMD tiga daerah turun >30 poin—semuanya di-flag. Jumlah stunting naik 25,1% dan belum dapat "
                "dimaknai sebagai kenaikan prevalensi."
            ),
        },
    ]

    caveats = [
        "Hanya 27 kab/kota per tahun; korelasi tingkat wilayah tidak stabil dan bukan hubungan sebab-akibat.",
        "Data agregat wilayah tidak dapat disimpulkan ke tingkat individu (ecological fallacy).",
        "Jumlah balita stunting, balita kurang gizi BB/U, kasus diare, dan tenaga gizi adalah jumlah absolut yang dipengaruhi ukuran wilayah; tidak tersedia denominator populasi balita setelah dataset balita ditimbang dieliminasi.",
        "Tiga seri od_17107 (balita pendek, kurus, gizi kurang) tidak dipakai sebagai indikator independen karena tumpang tindih dengan seri lain; dashboard memakai seri resmi stunting dan BB/U.",
        "Tahun 2025 dipisahkan dari panel utama 2019–2024; prevalensi 2025 belum tersedia dan beberapa indikator 2025 di-flag.",
        "Empat nilai balita kurang gizi BB/U 2024 dikoreksi ×1000 dari nilai mentah yang bergeser desimal; nilai mentah tetap tercatat di log_anomali.",
        "Rasio posyandu aktif 2025 dan sanitasi 2025 dikosongkan dari nilai analisis, sehingga tidak dapat dibandingkan dengan 2019–2024.",
    ]

    return {
        "datasets": ds_rows,
        "flags": flag_rows,
        "flagLabels": FLAG_LABELS,
        "yearCoverage": year_coverage,
        "yearNotes": year_notes,
        "caveats": caveats,
    }


def build_year2025() -> list[dict]:
    q = pd.read_csv(TABLES_DIR / "tabel_2024_vs_2025.csv")
    rows = []
    for _, r in q.iterrows():
        rows.append(
            {
                "id": r["id_indikator"],
                "label": r["nama_indikator"],
                "aggregation": r["agregasi"],
                "value2024": num(r["nilai_2024"], 4),
                "nValid2024": clean_count(r["n_valid_2024"]),
                "value2025Analysis": num(r["nilai_2025_analisis"], 4),
                "nValid2025": clean_count(r["n_valid_2025"]),
                "value2025Raw": num(r["nilai_2025_mentah"], 4),
                "nRaw2025": clean_count(r["n_mentah_2025"]),
                "change": num(r["perubahan_analisis"], 4),
                "changePct": num(r["perubahan_persen_analisis"], 2),
                "status": r["status_2025"],
                "note": None if pd.isna(r["catatan"]) else str(r["catatan"]),
            }
        )
    return rows


def main() -> None:
    PUBLIC_DATA.mkdir(parents=True, exist_ok=True)
    panel = pd.read_csv(PROCESSED_DIR / "panel_kabupaten_tahun.csv", dtype={"kode_kabupaten_kota": str})
    tidy = pd.read_csv(PROCESSED_DIR / "tidy_long.csv", dtype={"kode_kabupaten_kota": str})
    master = pd.read_csv(PROCESSED_DIR / "master_wilayah.csv", dtype={"kode_kabupaten_kota": str})
    centroid = pd.read_csv(PROCESSED_DIR / "centroid_wilayah.csv", dtype={"kode_kabupaten_kota": str})
    log = pd.read_csv(PROCESSED_DIR / "log_anomali.csv", dtype={"kode_kabupaten_kota": str})
    meta_ds = pd.read_csv(PROCESSED_DIR / "metadata_dataset.csv")
    meta_ind = pd.read_csv(PROCESSED_DIR / "metadata_indikator.csv")

    regions = build_regions(master, centroid)
    codes = [r["code"] for r in regions]
    records = build_records(panel, tidy, codes)
    province = build_province(records)
    quality = build_quality(meta_ds, log, records, meta_ind)
    quality["year2025"] = build_year2025()
    correlations = build_correlations(panel, tidy)

    meta = {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "province": "Jawa Barat",
        "regionCount": len(regions),
        "years": list(range(2014, 2026)),
        "selectableYears": SELECTABLE_YEARS,
        "defaultYear": DEFAULT_YEAR,
        "defaultDeterminant": DEFAULT_DETERMINANT,
        "identity": IDENTITY,
        "sourceNotes": [
            "Prevalensi stunting berasal dari persentase balita stunting (od_17148, Open Data Jawa Barat) dan jumlah balita stunting dari dataset jumlah balita stunting; keduanya bukan angka survei SSGI/SKI.",
            "Panel utama 2019–2024 lengkap untuk 12 dataset; tahun 2025 ditampilkan terpisah karena prevalensi belum tersedia dan beberapa indikator di-flag.",
            "Semua agregat provinsi adalah median atau total 27 kab/kota dan tidak terbobot.",
            "Jumlah absolut (balita stunting, BB/U, diare, tenaga gizi) dipengaruhi ukuran wilayah; tidak ada denominator populasi balita di dashboard ini.",
            "Batas wilayah: geoBoundaries gbOpen IDN ADM2 (2020), sumber BPS/WFP/OCHA, lisensi CC BY 3.0 IGO.",
        ],
    }

    dashboard = {
        "meta": meta,
        "regions": regions,
        "records": records,
        "province": province,
        "quality": quality,
        "correlations": correlations,
    }

    out = PUBLIC_DATA / "dashboard.json"
    out.write_text(json.dumps(dashboard, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    src_data = BASE_DIR / "apps" / "web" / "src" / "data"
    src_data.mkdir(parents=True, exist_ok=True)
    (src_data / "dashboard.json").write_text(
        json.dumps(dashboard, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
    )
    quality_out = {
        "generatedAt": meta["generatedAt"],
        "datasets": quality["datasets"],
        "flags": quality["flags"],
        "yearCoverage": quality["yearCoverage"],
        "yearNotes": quality["yearNotes"],
        "caveats": quality["caveats"],
        "year2025": quality["year2025"],
    }
    (PUBLIC_DATA / "quality-report.json").write_text(
        json.dumps(quality_out, ensure_ascii=False, indent=1), encoding="utf-8"
    )
    api_data = BASE_DIR / "services" / "api" / "data"
    api_data.mkdir(parents=True, exist_ok=True)
    (api_data / "dashboard.json").write_text(
        json.dumps(dashboard, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
    )
    (api_data / "quality-report.json").write_text(
        json.dumps(quality_out, ensure_ascii=False, indent=1), encoding="utf-8"
    )

    print("dashboard.json siap:")
    print("  regions:", len(regions), "| records:", len(records), "| province:", len(province))
    print("  quality datasets:", len(quality["datasets"]), "| flags:", len(quality["flags"]), "| year2025:", len(quality["year2025"]))
    print("  size:", round(out.stat().st_size / 1024, 1), "KB")
    print("  correlations pooled:", [(d["key"], d["rho"]) for d in correlations["pooled"]])


if __name__ == "__main__":
    main()
