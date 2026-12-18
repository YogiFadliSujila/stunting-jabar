"""Fungsi analisis eksploratif (EDA) untuk data stunting balita Jawa Barat.

Modul ini membaca data hasil wrangling di data/processed, menghasilkan tabel
ringkasan di reports/tables, dan gambar di reports/figures.
"""

from __future__ import annotations

import logging
import warnings
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import seaborn as sns
from matplotlib.lines import Line2D
from matplotlib.patches import Patch
from matplotlib.ticker import FuncFormatter, MaxNLocator
from scipy.stats import spearmanr

try:
    from adjustText import adjust_text

    # Peringatan FancyArrowPatch pada sumbu log tidak relevan (label tetap benar).
    logging.getLogger("adjustText").setLevel(logging.ERROR)
except Exception:  # pragma: no cover
    adjust_text = None

BASE_DIR = Path(__file__).resolve().parents[1]
PROCESSED_DIR = BASE_DIR / "data" / "processed"
REPORTS_DIR = BASE_DIR / "reports"
FIG_DIR = REPORTS_DIR / "figures"
TABLE_DIR = REPORTS_DIR / "tables"
FIG_DIR.mkdir(parents=True, exist_ok=True)
TABLE_DIR.mkdir(parents=True, exist_ok=True)

# Import daftar variabel & label dari modul wrangling
import sys

if str(BASE_DIR / "src") not in sys.path:
    sys.path.insert(0, str(BASE_DIR / "src"))
from wrangling import (  # noqa: E402
    CORRELATION_VARS,
    ID_ORDER,
    MAIN_END,
    MAIN_START,
    UNIVARIATE_VARS,
)

# ---------------------------------------------------------------------------
# Gaya & label
# ---------------------------------------------------------------------------
C_BLUE = "#1f5a92"
C_BLUE_LIGHT = "#9ecae1"
C_BLUE_PALE = "#dbe9f6"
C_ORANGE = "#d97706"
C_ORANGE_LIGHT = "#f6c28b"
C_RED = "#c0392b"
C_TEAL = "#2a9d8f"
C_GRAY = "#6b7280"
C_DARK = "#1f2937"
KAB_COLOR = "#2b6cb0"
KOTA_COLOR = "#dd6b20"
JENIS_PALETTE = {"Kabupaten": KAB_COLOR, "Kota": KOTA_COLOR}

plt.rcParams.update(
    {
        "figure.dpi": 110,
        "savefig.dpi": 170,
        "font.family": "DejaVu Sans",
        "font.size": 10,
        "axes.titlesize": 12,
        "axes.titleweight": "bold",
        "axes.titlecolor": C_DARK,
        "axes.labelsize": 10,
        "axes.labelcolor": C_DARK,
        "axes.edgecolor": "#9ca3af",
        "axes.spines.top": False,
        "axes.spines.right": False,
        "axes.grid": True,
        "grid.color": "#d1d5db",
        "grid.alpha": 0.55,
        "grid.linestyle": "--",
        "grid.linewidth": 0.7,
        "figure.facecolor": "white",
        "axes.facecolor": "white",
        "savefig.bbox": "tight",
        "savefig.facecolor": "white",
        "legend.frameon": False,
        "xtick.color": "#374151",
        "ytick.color": "#374151",
    }
)

LABEL = {
    "stunting_jumlah": "Jumlah balita stunting",
    "stunting_persen": "Persentase balita stunting (%)",
    "gizi_balita_pendek": "Balita pendek (17107)",
    "gizi_balita_kurus": "Balita kurus (17107)",
    "gizi_balita_kurang": "Gizi kurang (17107)",
    "balita_kurang_gizi_bbu": "Balita kurang gizi BB/U",
    "bblr_persen": "BBLR (%)",
    "asi_eksklusif_persen": "ASI eksklusif (%)",
    "imd_persen": "IMD (%)",
    "sanitasi_layak_persen": "Sanitasi layak (%)",
    "diare_balita": "Kasus diare balita",
    "posyandu_aktif": "Posyandu aktif",
    "posyandu_total": "Total posyandu",
    "nakes_gizi": "Tenaga kesehatan gizi",
    "posyandu_aktif_rasio": "Rasio posyandu aktif",
}
LABEL_PENDEK = {
    "stunting_jumlah": "Jml balita stunting",
    "stunting_persen": "Prevalensi stunting (%)",
    "gizi_balita_pendek": "Balita pendek* (17107)",
    "gizi_balita_kurus": "Balita kurus* (17107)",
    "gizi_balita_kurang": "Gizi kurang* (17107)",
    "balita_kurang_gizi_bbu": "Kurang gizi BB/U",
    "bblr_persen": "BBLR (%)",
    "asi_eksklusif_persen": "ASI eksklusif (%)",
    "imd_persen": "IMD (%)",
    "sanitasi_layak_persen": "Sanitasi layak (%)",
    "diare_balita": "Kasus diare balita",
    "posyandu_aktif": "Posyandu aktif",
    "posyandu_total": "Total posyandu",
    "nakes_gizi": "Tenaga gizi",
    "posyandu_aktif_rasio": "Rasio posyandu aktif",
}
CORR_LABEL = {
    "stunting_persen": "Prevalensi stunting",
    "bblr_persen": "BBLR",
    "balita_kurang_gizi_bbu": "Kurang gizi BB/U",
    "asi_eksklusif_persen": "ASI eksklusif",
    "imd_persen": "IMD",
    "sanitasi_layak_persen": "Sanitasi layak",
    "diare_balita": "Diare balita",
    "posyandu_aktif_rasio": "Rasio posyandu aktif",
    "nakes_gizi": "Tenaga gizi",
}


# ---------------------------------------------------------------------------
# Load & util
# ---------------------------------------------------------------------------
def load_data() -> dict:
    panel = pd.read_csv(
        PROCESSED_DIR / "panel_kabupaten_tahun.csv",
        dtype={"kode_provinsi": str, "kode_kabupaten_kota": str},
    )
    tidy = pd.read_csv(
        PROCESSED_DIR / "tidy_long.csv",
        dtype={"kode_provinsi": str, "kode_kabupaten_kota": str},
    )
    return {
        "panel": panel,
        "tidy": tidy,
        "meta_dataset": pd.read_csv(PROCESSED_DIR / "metadata_dataset.csv"),
        "meta_indikator": pd.read_csv(PROCESSED_DIR / "metadata_indikator.csv"),
        "log": pd.read_csv(PROCESSED_DIR / "log_anomali.csv", dtype={"kode_kabupaten_kota": str}),
        "master": pd.read_csv(PROCESSED_DIR / "master_wilayah.csv", dtype={"kode_kabupaten_kota": str}),
    }


def _savefig(fig, filename: str) -> str:
    path = FIG_DIR / filename
    fig.savefig(path, facecolor="white")
    plt.close(fig)
    return str(path)


def _stars(p: float) -> str:
    if pd.isna(p):
        return ""
    if p < 0.001:
        return "***"
    if p < 0.01:
        return "**"
    if p < 0.05:
        return "*"
    return ""


def _fmt_p(p: float) -> str:
    if pd.isna(p):
        return "NA"
    if p < 0.001:
        return "<0,001"
    return f"{p:.3f}".replace(".", ",")


def _fmt_num(x: float, dec: int = 1) -> str:
    if pd.isna(x):
        return "-"
    return f"{x:,.{dec}f}".replace(",", "_").replace(".", ",").replace("_", ".")


def _fmt_pct(x: float, dec: int = 1) -> str:
    if pd.isna(x):
        return "-"
    return f"{x:+.{dec}f}%".replace(".", ",")


def _fmt_pp(x: float, dec: int = 1) -> str:
    if pd.isna(x):
        return "-"
    return f"{x:+.{dec}f} poin".replace(".", ",")


def _ribu_formatter(x, _pos=None):
    return f"{x/1000:,.0f}".replace(",", ".")


def _spearman(x: pd.Series, y: pd.Series):
    sub = pd.concat([x, y], axis=1).dropna()
    if len(sub) < 3:
        return np.nan, np.nan, len(sub)
    rho, p = spearmanr(sub.iloc[:, 0], sub.iloc[:, 1])
    return float(rho), float(p), int(len(sub))


def _short_wilayah(nama: str) -> str:
    return nama.replace("Kabupaten ", "Kab. ")


# ---------------------------------------------------------------------------
# 1. Cakupan & kualitas
# ---------------------------------------------------------------------------
def coverage_table(tidy: pd.DataFrame) -> pd.DataFrame:
    t = tidy.assign(valid=tidy["nilai_analisis"].notna().astype(int))
    cov = (
        t.pivot_table(index="id_indikator", columns="tahun", values="valid", aggfunc="sum", fill_value=0)
        .reindex(index=ID_ORDER, columns=range(2014, 2026), fill_value=0)
        .astype(int)
    )
    cov.index.name = "id_indikator"
    return cov


def flag_summary_table(tidy: pd.DataFrame) -> pd.DataFrame:
    flagged = tidy[tidy["flag_kualitas"] != "valid"]
    out = flagged.groupby(["flag_kualitas", "id_indikator"]).size().reset_index(name="jumlah_sel")
    return out.sort_values(["flag_kualitas", "jumlah_sel"], ascending=[True, False]).reset_index(drop=True)


def plot_coverage(cov: pd.DataFrame) -> str:
    plot_df = cov.copy()
    plot_df.index = [LABEL_PENDEK[i] for i in plot_df.index]
    plot_df.columns = [str(c) for c in plot_df.columns]
    fig, ax = plt.subplots(figsize=(12.2, 7.0))
    sns.heatmap(
        plot_df,
        ax=ax,
        annot=True,
        fmt="d",
        cmap="Blues",
        vmin=0,
        vmax=27,
        linewidths=0.5,
        linecolor="white",
        cbar_kws={"label": "Jumlah kab/kota dengan nilai analisis valid (maks. 27)", "shrink": 0.85},
        annot_kws={"fontsize": 8.2},
    )
    ax.axvline(10.5, color=C_ORANGE, linewidth=2.2)
    ax.text(10.75, -0.75, "2025\n(terpisah)", color=C_ORANGE, fontsize=9, fontweight="bold", va="bottom")
    ax.set_title("Cakupan nilai valid per indikator dan tahun", pad=26, loc="left")
    ax.set_xlabel("Tahun")
    ax.set_ylabel("")
    ax.tick_params(axis="y", labelsize=8.8)
    fig.text(
        0.01,
        -0.02,
        "Angka = jumlah kab/kota dengan nilai analisis valid (maks. 27). Nilai 0 berarti indikator belum tersedia, "
        "tidak ada di tahun tersebut, atau seluruhnya di-flag.\n* Tiga seri dari od_17107 berperan sebagai pembanding, "
        "bukan indikator utama.",
        fontsize=8.2,
        color=C_GRAY,
    )
    fig.tight_layout()
    return _savefig(fig, "fig01_cakupan_nilai_valid.png")


# ---------------------------------------------------------------------------
# 2. Statistik deskriptif & distribusi
# ---------------------------------------------------------------------------
def descriptive_table(panel: pd.DataFrame) -> pd.DataFrame:
    main = panel[panel["dalam_panel_utama"]]
    rows = []
    for var in UNIVARIATE_VARS:
        s = main[var].dropna()
        rows.append(
            {
                "id_indikator": var,
                "nama_indikator": LABEL[var],
                "n_valid": int(s.size),
                "n_total": int(len(main)),
                "persen_valid": round(100 * s.size / len(main), 1),
                "mean": s.mean(),
                "std": s.std(ddof=1),
                "median": s.median(),
                "q1": s.quantile(0.25),
                "q3": s.quantile(0.75),
                "min": s.min(),
                "max": s.max(),
                "skewness": s.skew(),
            }
        )
    return pd.DataFrame(rows).round(3)


def plot_distributions(panel: pd.DataFrame) -> str:
    main = panel[panel["dalam_panel_utama"]]
    order = CORRELATION_VARS
    fig, axes = plt.subplots(3, 3, figsize=(14, 9.8))
    for ax, var in zip(axes.ravel(), order):
        s = main[var].dropna()
        ax.hist(s, bins=14, color=C_BLUE, alpha=0.78, edgecolor="white")
        ax.axvline(s.median(), color=C_ORANGE, linewidth=2.2, label="Median")
        ax.axvline(s.mean(), color=C_GRAY, linewidth=1.6, linestyle=":", label="Mean")
        ax.set_title(LABEL_PENDEK[var], fontsize=11, loc="left")
        ax.set_ylabel("Frekuensi")
        ax.xaxis.set_major_locator(MaxNLocator(4))
        ax.ticklabel_format(axis="x", style="plain")
        dec = 2 if var in ("posyandu_aktif_rasio", "stunting_persen", "bblr_persen", "asi_eksklusif_persen", "imd_persen", "sanitasi_layak_persen") else 0
        txt = f"n={s.size} | median={_fmt_num(s.median(), dec)}"
        ax.text(
            0.97,
            0.95,
            txt,
            transform=ax.transAxes,
            ha="right",
            va="top",
            fontsize=8.6,
            color=C_DARK,
            bbox=dict(boxstyle="round,pad=0.25", fc="white", ec="#e5e7eb", alpha=0.95),
        )
    handles = [
        Line2D([0], [0], color=C_ORANGE, lw=2.2, label="Median"),
        Line2D([0], [0], color=C_GRAY, lw=1.6, ls=":", label="Mean"),
    ]
    fig.legend(handles=handles, loc="upper right", ncol=2, bbox_to_anchor=(0.99, 1.015))
    fig.suptitle(
        "Distribusi indikator utama pada panel 2019–2024 (kab/kota-tahun, nilai valid)",
        x=0.01,
        ha="left",
        fontsize=14,
        fontweight="bold",
    )
    fig.tight_layout(rect=[0, 0, 1, 0.96])
    return _savefig(fig, "fig02_distribusi_univariat.png")


# ---------------------------------------------------------------------------
# 3. Tren provinsi
# ---------------------------------------------------------------------------
def stunting_trend_tables(panel: pd.DataFrame) -> pd.DataFrame:
    rows = []
    for y, g in panel.groupby("tahun"):
        s = g["stunting_persen"].dropna()
        j = g["stunting_jumlah"].dropna()
        rows.append(
            {
                "tahun": int(y),
                "n_valid_jumlah": int(j.size),
                "total_jumlah": j.sum() if j.size else np.nan,
                "median_jumlah": j.median() if j.size else np.nan,
                "n_valid_persen": int(s.size),
                "median_persen": s.median() if s.size else np.nan,
                "mean_persen": s.mean() if s.size else np.nan,
                "q1_persen": s.quantile(0.25) if s.size else np.nan,
                "q3_persen": s.quantile(0.75) if s.size else np.nan,
            }
        )
    return pd.DataFrame(rows).round(3)


def plot_stunting_trend(panel: pd.DataFrame, trend: pd.DataFrame) -> str:
    fig, axes = plt.subplots(1, 2, figsize=(14, 5.4))
    # --- kiri: beban absolut ---
    ax = axes[0]
    tr = trend.set_index("tahun")
    years = list(range(2014, 2026))
    vals = [tr.loc[y, "total_jumlah"] for y in years]
    colors = []
    hatches = []
    for y in years:
        if y == 2014:
            colors.append(C_BLUE_LIGHT)
            hatches.append("//")
        elif y == 2025:
            colors.append(C_ORANGE_LIGHT)
            hatches.append("//")
        else:
            colors.append(C_BLUE)
            hatches.append("")
    bars = ax.bar(years, vals, color=colors, edgecolor=C_BLUE if True else "white", linewidth=0.6, width=0.75)
    for b, h in zip(bars, hatches):
        if h:
            b.set_hatch(h)
            b.set_edgecolor(C_ORANGE if b.get_x() > 2024 else C_BLUE)
    for x, v in zip(years, vals):
        if pd.notna(v):
            ax.text(x, v + 6000, f"{v/1000:.0f}", ha="center", va="bottom", fontsize=7.6, color=C_DARK)
    ax.set_xticks(years)
    ax.set_xticklabels([str(y) + ("*" if y == 2014 else ("†" if y == 2025 else "")) for y in years], fontsize=8.4)
    ax.yaxis.set_major_formatter(FuncFormatter(_ribu_formatter))
    ax.set_ylabel("Jumlah balita stunting (ribu)")
    ax.set_title("A. Beban absolut stunting", loc="left")
    ax.set_ylim(0, max(vals) * 1.18)
    ax.legend(
        handles=[
            Patch(facecolor=C_BLUE, label="2015–2024"),
            Patch(facecolor=C_BLUE_LIGHT, hatch="//", edgecolor=C_BLUE, label="2014* (2 daerah di-flag)"),
            Patch(facecolor=C_ORANGE_LIGHT, hatch="//", edgecolor=C_ORANGE, label="2025† (terpisah)"),
        ],
        loc="upper right",
        fontsize=8.2,
    )

    # --- kanan: prevalensi ---
    ax = axes[1]
    yrs = list(range(2014, 2025))
    sub = trend.set_index("tahun").loc[yrs]
    ax.fill_between(yrs, sub["q1_persen"], sub["q3_persen"], color=C_BLUE, alpha=0.14, label="Rentang IQR (Q1–Q3)")
    ax.plot(yrs, sub["median_persen"], color=C_BLUE, marker="o", markersize=5.5, linewidth=2.4, label="Median")
    ax.plot(yrs, sub["mean_persen"], color=C_GRAY, marker="s", markersize=3.6, linewidth=1.4, linestyle=":", label="Mean")
    for y in [2014, 2019, 2020, 2023, 2024]:
        v = sub.loc[y, "median_persen"]
        ax.annotate(
            f"{v:.2f}".replace(".", ","),
            (y, v),
            textcoords="offset points",
            xytext=(0, 9 if y not in (2020,) else 9),
            ha="center",
            fontsize=8.4,
            color=C_BLUE,
            fontweight="bold",
            bbox=dict(boxstyle="round,pad=0.15", fc="white", ec="none", alpha=0.8),
        )
    ax.set_xticks(yrs)
    ax.set_xticklabels([str(y) + ("*" if y == 2014 else "") for y in yrs], fontsize=8.4)
    ax.set_ylabel("Persentase balita stunting (%)")
    ax.set_title("B. Prevalensi stunting antar kab/kota", loc="left")
    ax.set_ylim(0, 16.5)
    ax.legend(loc="upper right", fontsize=8.4)
    ax.text(2014, 1.2, "2014: n=25", fontsize=8, color=C_GRAY)

    fig.suptitle(
        "Tren stunting balita Jawa Barat, 2014–2025",
        x=0.01,
        ha="left",
        fontsize=14,
        fontweight="bold",
    )
    fig.text(
        0.01,
        -0.04,
        "*2014: dua kab/kota (Sumedang, Indramayu) bernilai 0 dan di-flag; total/median 2014 hanya dari 25 daerah valid. "
        "†2025: hanya jumlah stunting yang tersedia (prevalensi berhenti di 2024) dan ditampilkan terpisah.",
        fontsize=8.2,
        color=C_GRAY,
    )
    fig.tight_layout(rect=[0, 0, 1, 0.95])
    return _savefig(fig, "fig03_tren_stunting.png")


DETERMINANT_TREND_SPECS = [
    ("bblr_persen", "median", "BBLR", "median 27 kab/kota (%)", False),
    ("asi_eksklusif_persen", "median", "ASI eksklusif", "median 27 kab/kota (%)", False),
    ("imd_persen", "median", "IMD", "median 27 kab/kota (%)", False),
    ("sanitasi_layak_persen", "median", "Sanitasi layak", "median 27 kab/kota (%)", False),
    ("posyandu_aktif_rasio", "median", "Rasio posyandu aktif", "median 27 kab/kota (%)", True),
    ("nakes_gizi", "sum", "Tenaga kesehatan gizi", "total 27 kab/kota", False),
    ("balita_kurang_gizi_bbu", "sum", "Balita kurang gizi BB/U", "total 27 kab/kota", False),
    ("diare_balita", "sum", "Kasus diare balita", "total 27 kab/kota", False),
]


def determinant_trends(panel: pd.DataFrame) -> pd.DataFrame:
    main = panel[panel["dalam_panel_utama"]]
    rows = []
    for var, mode, _, _, _ in DETERMINANT_TREND_SPECS:
        for y in range(2019, 2025):
            s = main.loc[main["tahun"] == y, var].dropna()
            nilai = s.sum() if mode == "sum" else s.median()
            rows.append(
                {
                    "tahun": y,
                    "id_indikator": var,
                    "nama_indikator": LABEL[var],
                    "mode_agregasi": mode,
                    "nilai": nilai,
                    "n_valid": int(s.size),
                }
            )
    return pd.DataFrame(rows).round(4)


def plot_determinant_trends(trend_long: pd.DataFrame) -> str:
    fig, axes = plt.subplots(2, 4, figsize=(15.5, 7.4))
    for ax, (var, mode, title, ydesc, is_ratio) in zip(axes.ravel(), DETERMINANT_TREND_SPECS):
        sub = trend_long[trend_long["id_indikator"] == var].sort_values("tahun")
        y = sub["nilai"].astype(float)
        if is_ratio:
            y = y * 100
        if mode == "sum":
            y = y / 1000
        ax.plot(sub["tahun"], y, color=C_BLUE, marker="o", markersize=5, linewidth=2.2)
        ax.fill_between(sub["tahun"], y, y.min() - (y.max() - y.min()) * 0.15, color=C_BLUE, alpha=0.06)
        for x, v, n in zip(sub["tahun"], y, sub["n_valid"]):
            if pd.notna(v):
                ax.annotate(
                    f"{v:.1f}".replace(".", ","),
                    (x, v),
                    textcoords="offset points",
                    xytext=(0, 8),
                    ha="center",
                    fontsize=7.8,
                    color=C_BLUE,
                    bbox=dict(boxstyle="round,pad=0.12", fc="white", ec="none", alpha=0.85),
                )
        ax.set_xticks(range(2019, 2025))
        ax.set_xticklabels([str(x)[2:] for x in range(2019, 2025)])
        ax.set_title(title, loc="left", fontsize=11)
        if mode == "sum":
            ax.set_ylabel("total (ribu)" + (" — rasio (%)" if is_ratio else ""))
        else:
            ax.set_ylabel(ydesc)
        ax.margins(y=0.25)
    fig.suptitle(
        "Tren indikator determinan dan layanan, 2019–2024 (nilai valid; tanpa 2025)",
        x=0.01,
        ha="left",
        fontsize=14,
        fontweight="bold",
    )
    fig.text(
        0.01,
        -0.015,
        "Persentase/rasio memakai median 27 kab/kota; jumlah memakai total 27 kab/kota. Nilai yang di-flag dikeluarkan "
        "(mis. BBLR nol 2023, sanitasi >100% 2019, rasio posyandu tidak valid 2019/2021).",
        fontsize=8.2,
        color=C_GRAY,
    )
    fig.tight_layout(rect=[0, 0, 1, 0.95])
    return _savefig(fig, "fig04_tren_determinan_2019_2024.png")


def province_change_table(panel: pd.DataFrame) -> pd.DataFrame:
    main = panel[panel["dalam_panel_utama"]]
    specs = [("stunting_jumlah", "sum"), ("stunting_persen", "median")] + [
        (v, m) for v, m, *_ in DETERMINANT_TREND_SPECS
    ]
    rows = []
    for var, mode in specs:
        vals, ns = {}, {}
        for y in [2019, 2024]:
            s = main.loc[main["tahun"] == y, var].dropna()
            vals[y] = s.sum() if mode == "sum" else s.median()
            ns[y] = int(s.size)
        diff = vals[2024] - vals[2019]
        pct = diff / vals[2019] * 100 if vals[2019] not in (0, np.nan) else np.nan
        rows.append(
            {
                "id_indikator": var,
                "nama_indikator": LABEL[var],
                "mode_agregasi": mode,
                "nilai_2019": vals[2019],
                "nilai_2024": vals[2024],
                "selisih": diff,
                "perubahan_persen": pct,
                "n_valid_2019": ns[2019],
                "n_valid_2024": ns[2024],
            }
        )
    return pd.DataFrame(rows).round(3)


# ---------------------------------------------------------------------------
# 4. Disparitas wilayah
# ---------------------------------------------------------------------------
def ranking_2024(panel: pd.DataFrame) -> pd.DataFrame:
    cols = [
        "kode_kabupaten_kota",
        "nama_wilayah",
        "jenis_wilayah",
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
    y24 = panel[panel["tahun"] == 2024][cols].sort_values("stunting_persen", ascending=False).reset_index(drop=True)
    y24.insert(0, "peringkat", np.arange(1, len(y24) + 1))
    return y24


def plot_ranking_2024(rank24: pd.DataFrame) -> str:
    df = rank24.sort_values("stunting_persen", ascending=True).reset_index(drop=True)
    fig, ax = plt.subplots(figsize=(9.8, 10.8))
    colors = df["jenis_wilayah"].map(JENIS_PALETTE)
    bars = ax.barh(df["nama_wilayah"], df["stunting_persen"], color=colors, height=0.72, alpha=0.92)
    for b, v in zip(bars, df["stunting_persen"]):
        ax.text(
            v + 0.22,
            b.get_y() + b.get_height() / 2,
            f"{v:.2f}".replace(".", ","),
            va="center",
            fontsize=8.4,
            color=C_DARK,
            bbox=dict(boxstyle="round,pad=0.12", fc="white", ec="none", alpha=0.85),
            zorder=4,
        )
    med = rank24["stunting_persen"].median()
    ax.axvline(med, color=C_DARK, linestyle="--", linewidth=1.4)
    ax.annotate(
        f"Median 27 daerah = {med:.2f}".replace(".", ","),
        xy=(med, len(df) - 0.35),
        xytext=(med + 0.55, len(df) + 0.35),
        color=C_DARK,
        fontsize=8.8,
        va="center",
        ha="left",
        arrowprops=dict(arrowstyle="-", color=C_DARK, lw=0.9),
    )
    ax.set_ylim(-0.8, len(df) + 0.9)
    ax.set_xlabel("Persentase balita stunting 2024 (%)")
    ax.set_ylabel("")
    ax.set_title("Prevalensi stunting balita per kab/kota, 2024", loc="left", pad=28)
    ax.set_xlim(0, rank24["stunting_persen"].max() * 1.18)
    ax.tick_params(axis="y", labelsize=8.8)
    ax.grid(axis="y", visible=False)
    handles = [Patch(facecolor=KAB_COLOR, label="Kabupaten"), Patch(facecolor=KOTA_COLOR, label="Kota")]
    ax.legend(handles=handles, loc="lower right", ncol=1, fontsize=9)
    fig.text(0.01, -0.015, "Sumber: od_17148 (persentase balita stunting), diolah. Garis putus-putus = median 27 kab/kota.", fontsize=8.2, color=C_GRAY)
    fig.tight_layout()
    return _savefig(fig, "fig05_ranking_stunting_2024.png")


def plot_heatmap_stunting(panel: pd.DataFrame, rank24: pd.DataFrame) -> str:
    order = rank24["nama_wilayah"].tolist()
    sub = panel[panel["tahun"].between(2019, 2024)]
    heat = sub.pivot(index="nama_wilayah", columns="tahun", values="stunting_persen").reindex(order)
    fig, ax = plt.subplots(figsize=(8.8, 11.8))
    sns.heatmap(
        heat,
        ax=ax,
        annot=True,
        fmt=".1f",
        cmap="YlOrRd",
        linewidths=0.5,
        linecolor="white",
        cbar_kws={"label": "Persentase balita stunting (%)", "shrink": 0.7},
        annot_kws={"fontsize": 8.4},
    )
    ax.set_title("Prevalensi stunting per kab/kota, 2019–2024", loc="left", pad=24)
    ax.set_xlabel("Tahun")
    ax.set_ylabel("")
    ax.set_yticklabels([_short_wilayah(x) for x in order], rotation=0, fontsize=8.8)
    ax.tick_params(axis="x", rotation=0)
    fig.text(0.01, -0.015, "Diurutkan menurun berdasarkan prevalensi 2024. Angka dalam persen.", fontsize=8.2, color=C_GRAY)
    fig.tight_layout()
    return _savefig(fig, "fig06_heatmap_stunting_2019_2024.png")


def plot_distribution_region(panel: pd.DataFrame, rank24: pd.DataFrame) -> str:
    fig, axes = plt.subplots(1, 2, figsize=(13.5, 5.5))
    # kiri: per tahun
    ax = axes[0]
    sub = panel[panel["tahun"].between(2019, 2024)].copy()
    sub["tahun_str"] = sub["tahun"].astype(str)
    sns.boxplot(
        data=sub,
        x="tahun_str",
        y="stunting_persen",
        ax=ax,
        color=C_BLUE_PALE,
        width=0.55,
        fliersize=0,
        boxprops=dict(edgecolor=C_BLUE, linewidth=1.2),
        medianprops=dict(color=C_ORANGE, linewidth=2.2),
        whiskerprops=dict(color=C_BLUE),
        capprops=dict(color=C_BLUE),
    )
    sns.stripplot(data=sub, x="tahun_str", y="stunting_persen", ax=ax, color=C_BLUE, alpha=0.55, size=4, jitter=0.16)
    meds = sub.groupby("tahun_str")["stunting_persen"].median()
    for i, y in enumerate(sorted(sub["tahun_str"].unique())):
        ax.text(
            i,
            meds[y] + 0.9,
            f"{meds[y]:.2f}".replace(".", ","),
            ha="center",
            fontsize=8.4,
            color=C_ORANGE,
            fontweight="bold",
            bbox=dict(boxstyle="round,pad=0.12", fc="white", ec="none", alpha=0.85),
            zorder=5,
        )
    ax.set_title("A. Sebaran antar tahun, 2019–2024", loc="left")
    ax.set_xlabel("Tahun")
    ax.set_ylabel("Persentase balita stunting (%)")
    ax.set_ylim(0, 24)

    # kanan: Kab vs Kota 2024
    ax = axes[1]
    order = ["Kabupaten", "Kota"]
    sns.boxplot(
        data=rank24,
        x="jenis_wilayah",
        y="stunting_persen",
        order=order,
        hue="jenis_wilayah",
        hue_order=order,
        palette=JENIS_PALETTE,
        dodge=False,
        ax=ax,
        width=0.5,
        fliersize=0,
        boxprops=dict(linewidth=1.2, alpha=0.75),
        medianprops=dict(color=C_DARK, linewidth=2.2),
        whiskerprops=dict(color="#4b5563"),
        capprops=dict(color="#4b5563"),
        legend=False,
    )
    sns.stripplot(
        data=rank24,
        x="jenis_wilayah",
        y="stunting_persen",
        order=order,
        hue="jenis_wilayah",
        hue_order=order,
        palette=JENIS_PALETTE,
        dodge=False,
        ax=ax,
        size=6.5,
        jitter=0.14,
        alpha=0.9,
        edgecolor="white",
        linewidth=0.6,
        legend=False,
    )
    for i, jn in enumerate(order):
        s = rank24.loc[rank24["jenis_wilayah"] == jn, "stunting_persen"]
        ax.text(i, s.max() + 0.9, f"median {s.median():.2f}% | n={len(s)}".replace(".", ","), ha="center", fontsize=8.6, color=C_DARK)
    ax.set_title("B. Kabupaten vs Kota, 2024", loc="left")
    ax.set_xlabel("")
    ax.set_ylabel("Persentase balita stunting 2024 (%)")
    ax.set_ylim(0, 24)
    fig.suptitle("Sebaran prevalensi stunting antar wilayah", x=0.01, ha="left", fontsize=14, fontweight="bold")
    fig.tight_layout(rect=[0, 0, 1, 0.94])
    return _savefig(fig, "fig07_sebaran_jenis_wilayah.png")


def regional_change_table(panel: pd.DataFrame) -> pd.DataFrame:
    cols = ["kode_kabupaten_kota", "nama_wilayah", "jenis_wilayah", "stunting_persen", "stunting_jumlah"]
    pct = panel[panel["tahun"].isin([2019, 2024])].pivot(index=["kode_kabupaten_kota", "nama_wilayah", "jenis_wilayah"], columns="tahun", values="stunting_persen").reset_index()
    jml = panel[panel["tahun"].isin([2019, 2024])].pivot(index="kode_kabupaten_kota", columns="tahun", values="stunting_jumlah").reset_index()
    out = pct.rename(columns={2019: "persen_2019", 2024: "persen_2024"}).merge(
        jml.rename(columns={2019: "jumlah_2019", 2024: "jumlah_2024"}), on="kode_kabupaten_kota", how="left"
    )
    out["selisih_poin"] = out["persen_2024"] - out["persen_2019"]
    out["perubahan_persen"] = (out["persen_2024"] / out["persen_2019"] - 1) * 100
    out["selisih_jumlah"] = out["jumlah_2024"] - out["jumlah_2019"]
    return out.sort_values("selisih_poin").reset_index(drop=True)


def priority_table_2024(rank24: pd.DataFrame) -> pd.DataFrame:
    df = rank24.copy()
    med_pct, med_jml = df["stunting_persen"].median(), df["stunting_jumlah"].median()
    df["kuadran"] = np.select(
        [
            (df["stunting_persen"] > med_pct) & (df["stunting_jumlah"] > med_jml),
            (df["stunting_persen"] > med_pct) & (df["stunting_jumlah"] <= med_jml),
            (df["stunting_persen"] <= med_pct) & (df["stunting_jumlah"] > med_jml),
        ],
        ["Prioritas (tinggi-tinggi)", "Prevalensi tinggi, beban rendah", "Prevalensi rendah, beban tinggi"],
        default="Rendah-rendah",
    )
    df["prioritas"] = df["kuadran"] == "Prioritas (tinggi-tinggi)"
    return df


def plot_priority_2024(prio: pd.DataFrame) -> str:
    df = prio.copy()
    med_pct = df["stunting_persen"].median()
    med_jml = df["stunting_jumlah"].median()
    fig, ax = plt.subplots(figsize=(11.2, 7.8))
    for jn in ["Kabupaten", "Kota"]:
        sub = df[df["jenis_wilayah"] == jn]
        ax.scatter(
            sub["stunting_persen"],
            sub["stunting_jumlah"],
            s=74,
            color=JENIS_PALETTE[jn],
            alpha=0.9,
            edgecolor="white",
            linewidth=0.8,
            label=jn,
            zorder=3,
        )
    ax.axvline(med_pct, color=C_GRAY, linestyle="--", linewidth=1.2, zorder=1)
    ax.axhline(med_jml, color=C_GRAY, linestyle="--", linewidth=1.2, zorder=1)
    ax.set_yscale("log")
    ax.set_yticks([500, 1000, 2000, 5000, 10000, 20000, 50000])
    ax.yaxis.set_major_formatter(FuncFormatter(lambda v, _: f"{v/1000:g} rb".replace(".", ",")))
    ax.yaxis.set_minor_formatter(FuncFormatter(lambda v, _: ""))
    ax.set_xlabel("Persentase balita stunting 2024 (%)")
    ax.set_ylabel("Jumlah balita stunting 2024 (skala log; ribuan)")
    ax.set_title("Kuadran prioritas: prevalensi vs beban absolut stunting, 2024", loc="left", pad=26)
    ax.set_xlim(0.8, df["stunting_persen"].max() * 1.12)
    ax.set_ylim(df["stunting_jumlah"].min() * 0.72, df["stunting_jumlah"].max() * 1.7)
    # Label kuadran
    ax.text(0.985, 0.975, "Prevalensi tinggi\nbeban tinggi", transform=ax.transAxes, ha="right", va="top", fontsize=8.8, color=C_DARK, bbox=dict(boxstyle="round,pad=0.3", fc="#fff7ed", ec="#fdba74"))
    ax.text(0.015, 0.975, "Prevalensi rendah\nbeban tinggi", transform=ax.transAxes, ha="left", va="top", fontsize=8.8, color=C_DARK, bbox=dict(boxstyle="round,pad=0.3", fc="#f9fafb", ec="#d1d5db"))
    ax.text(0.985, 0.025, "Prevalensi tinggi\nbeban rendah", transform=ax.transAxes, ha="right", va="bottom", fontsize=8.8, color=C_DARK, bbox=dict(boxstyle="round,pad=0.3", fc="#f9fafb", ec="#d1d5db"))
    ax.text(0.015, 0.025, "Prevalensi rendah\nbeban rendah", transform=ax.transAxes, ha="left", va="bottom", fontsize=8.8, color=C_DARK, bbox=dict(boxstyle="round,pad=0.3", fc="#f9fafb", ec="#d1d5db"))
    texts = []
    for _, r in df[df["prioritas"]].iterrows():
        texts.append(ax.annotate(_short_wilayah(r["nama_wilayah"]), (r["stunting_persen"], r["stunting_jumlah"]), fontsize=8.2, color=C_DARK))
    if texts and adjust_text is not None:
        with warnings.catch_warnings():
            warnings.simplefilter("ignore")
            adjust_text(texts, ax=ax, expand_points=(1.15, 1.25), arrowprops=dict(arrowstyle="-", color="#9ca3af", lw=0.6))
    ax.legend(loc="lower right", bbox_to_anchor=(1.0, 0.12), fontsize=9)
    fig.text(
        0.01,
        -0.02,
        f"Garis putus-putus = median 27 kab/kota (prevalensi {_fmt_num(med_pct, 2)}%; jumlah {_fmt_num(med_jml, 0)}). "
        "Kuadran kanan-atas (10 daerah) diberi label sebagai prioritas.",
        fontsize=8.2,
        color=C_GRAY,
    )
    fig.tight_layout()
    return _savefig(fig, "fig08_prioritas_2024.png")


# ---------------------------------------------------------------------------
# 5. Korelasi & sensitivitas
# ---------------------------------------------------------------------------
def correlation_tables(panel: pd.DataFrame, tidy: pd.DataFrame):
    main = panel[panel["dalam_panel_utama"]]
    vars_ = CORRELATION_VARS
    mat = pd.DataFrame(np.eye(len(vars_)), index=vars_, columns=vars_)
    pmat = pd.DataFrame(np.zeros((len(vars_), len(vars_))), index=vars_, columns=vars_)
    nmat = pd.DataFrame(np.zeros((len(vars_), len(vars_)), dtype=int), index=vars_, columns=vars_)
    pairs = []
    for i, a in enumerate(vars_):
        for j, b in enumerate(vars_):
            if i == j:
                mat.loc[a, b] = 1.0
                pmat.loc[a, b] = 0.0
                nmat.loc[a, b] = int(main[b].notna().sum())
            elif j >= i:
                rho, p, n = _spearman(main[a], main[b])
                mat.loc[a, b] = mat.loc[b, a] = rho
                pmat.loc[a, b] = pmat.loc[b, a] = p
                nmat.loc[a, b] = nmat.loc[b, a] = n
                pairs.append({"variabel_1": a, "variabel_2": b, "n": n, "rho": rho, "p_value": p})
    pairs = pd.DataFrame(pairs)
    with_stunt = pairs[(pairs["variabel_1"] == "stunting_persen") | (pairs["variabel_2"] == "stunting_persen")].copy()
    with_stunt["variabel_pembanding"] = np.where(with_stunt["variabel_1"] == "stunting_persen", with_stunt["variabel_2"], with_stunt["variabel_1"])
    with_stunt = with_stunt[["variabel_pembanding", "n", "rho", "p_value"]].sort_values("rho", key=lambda s: s.abs(), ascending=False).reset_index(drop=True)
    with_stunt["nama_indikator"] = with_stunt["variabel_pembanding"].map(LABEL)
    with_stunt["hubungan"] = np.where(with_stunt["rho"] > 0, "positif", "negatif")
    with_stunt["signifikan_0_05"] = with_stunt["p_value"] < 0.05
    absr = with_stunt["rho"].abs()
    with_stunt["kekuatan"] = pd.cut(
        absr, bins=[-0.001, 0.2, 0.4, 0.6, 0.8, 1.0], labels=["sangat lemah (<0,2)", "lemah (0,2-<0,4)", "sedang (0,4-<0,6)", "kuat (0,6-<0,8)", "sangat kuat (>=0,8)"]
    )
    with_stunt = with_stunt[["variabel_pembanding", "nama_indikator", "n", "rho", "p_value", "hubungan", "kekuatan", "signifikan_0_05"]]

    # Lag correlations
    lag_rows = []
    for v in vars_[1:]:
        per = {}
        for a, b in [(2021, 2022), (2022, 2023), (2023, 2024)]:
            x = panel[panel["tahun"] == a].set_index("kode_kabupaten_kota")[v]
            y = panel[panel["tahun"] == b].set_index("kode_kabupaten_kota")["stunting_persen"]
            rho, p, n = _spearman(x, y)
            per[(a, b)] = (rho, p, n)
        xs, ys = [], []
        for a, b in [(2022, 2023), (2023, 2024)]:
            x = panel[panel["tahun"] == a].set_index("kode_kabupaten_kota")[v]
            y = panel[panel["tahun"] == b].set_index("kode_kabupaten_kota")["stunting_persen"]
            sub = pd.concat([x.rename("x"), y.rename("y")], axis=1).dropna()
            xs.extend(sub["x"].tolist())
            ys.extend(sub["y"].tolist())
        rho_pool, p_pool = spearmanr(xs, ys)
        lag_rows.append(
            {
                "variabel": v,
                "nama_indikator": LABEL[v],
                "rho_gabungan_2022_2024": rho_pool,
                "p_gabungan": p_pool,
                "n_gabungan": len(xs),
                "rho_2021_2022": per[(2021, 2022)][0],
                "n_2021_2022": per[(2021, 2022)][2],
                "rho_2022_2023": per[(2022, 2023)][0],
                "p_2022_2023": per[(2022, 2023)][1],
                "n_2022_2023": per[(2022, 2023)][2],
                "rho_2023_2024": per[(2023, 2024)][0],
                "p_2023_2024": per[(2023, 2024)][1],
                "n_2023_2024": per[(2023, 2024)][2],
            }
        )
    lag_df = pd.DataFrame(lag_rows).sort_values("rho_gabungan_2022_2024", key=lambda s: s.abs(), ascending=False).round(4)

    # Sensitivitas: utama vs 2022-2024 vs mentah 2019-2024
    raw = (
        tidy[tidy["id_indikator"].isin(vars_)]
        .pivot_table(index=["kode_kabupaten_kota", "tahun"], columns="id_indikator", values="nilai_mentah")
        .reset_index()
    )
    raw = raw[raw["tahun"].between(MAIN_START, MAIN_END)]
    sens_rows = []
    for v in vars_[1:]:
        rho1, p1, n1 = _spearman(main["stunting_persen"], main[v])
        m2 = main[main["tahun"] >= 2022]
        rho2, p2, n2 = _spearman(m2["stunting_persen"], m2[v])
        rho3, p3, n3 = _spearman(raw["stunting_persen"], raw[v])
        sens_rows.append(
            {
                "variabel": v,
                "nama_indikator": LABEL[v],
                "n_utama": n1,
                "rho_utama_2019_2024": rho1,
                "p_utama": p1,
                "n_2022_2024": n2,
                "rho_2022_2024": rho2,
                "p_2022_2024": p2,
                "n_mentah": n3,
                "rho_mentah_2019_2024": rho3,
                "p_mentah": p3,
                "selisih_utama_vs_mentah": rho1 - rho3,
            }
        )
    sens = pd.DataFrame(sens_rows).sort_values("rho_utama_2019_2024", key=lambda s: s.abs(), ascending=False).reset_index(drop=True).round(4)
    return mat, pmat, nmat, pairs, with_stunt, lag_df, sens


def plot_correlation_heatmap(mat: pd.DataFrame, pmat: pd.DataFrame) -> str:
    labels = [CORR_LABEL[v] for v in mat.index]
    m = mat.copy()
    m.index = labels
    m.columns = labels
    annot = pd.DataFrame("", index=labels, columns=labels)
    for i, a in enumerate(mat.index):
        for j, b in enumerate(mat.columns):
            annot.iloc[i, j] = f"{mat.loc[a, b]:.2f}".replace(".", ",") + _stars(pmat.loc[a, b])
    fig, ax = plt.subplots(figsize=(10.2, 8.4))
    sns.heatmap(
        m,
        ax=ax,
        annot=annot,
        fmt="",
        cmap="RdBu_r",
        center=0,
        vmin=-0.7,
        vmax=0.7,
        linewidths=0.6,
        linecolor="white",
        cbar_kws={"label": "Koefisien korelasi Spearman (ρ)", "shrink": 0.8},
        annot_kws={"fontsize": 8.6},
    )
    ax.set_title("Korelasi peringkat Spearman antar indikator, panel 2019–2024", loc="left", pad=28)
    ax.tick_params(axis="x", rotation=35)
    ax.tick_params(axis="y", rotation=0)
    for lbl in ax.get_xticklabels():
        lbl.set_ha("right")
    fig.text(
        0.01,
        -0.02,
        "Pasangan lengkap (pairwise complete); n bervariasi 153–162. * p<0,05; ** p<0,01; *** p<0,001. "
        "Korelasi bukan kausalitas; stunting_jumlah tidak disertakan karena sangat dipengaruhi ukuran wilayah.",
        fontsize=8.1,
        color=C_GRAY,
    )
    fig.tight_layout()
    return _savefig(fig, "fig09_korelasi_spearman.png")


def plot_scatter_determinants(panel: pd.DataFrame, corr_table: pd.DataFrame) -> str:
    main = panel[panel["dalam_panel_utama"]]
    corr = corr_table.set_index("variabel_pembanding")
    vars_ = [
        "bblr_persen",
        "balita_kurang_gizi_bbu",
        "asi_eksklusif_persen",
        "imd_persen",
        "sanitasi_layak_persen",
        "posyandu_aktif_rasio",
    ]
    fig, axes = plt.subplots(2, 3, figsize=(14, 8.4))
    for ax, var in zip(axes.ravel(), vars_):
        sub = main[["stunting_persen", var, "jenis_wilayah"]].dropna()
        for jn in ["Kabupaten", "Kota"]:
            s = sub[sub["jenis_wilayah"] == jn]
            ax.scatter(s[var], s["stunting_persen"], s=30, color=JENIS_PALETTE[jn], alpha=0.72, edgecolor="white", linewidth=0.4)
        x = sub[var].astype(float)
        y = sub["stunting_persen"].astype(float)
        coef = np.polyfit(x, y, 1)
        xx = np.linspace(x.min(), x.max(), 100)
        ax.plot(xx, coef[0] * xx + coef[1], color=C_DARK, linewidth=1.6, linestyle="--")
        if var == "posyandu_aktif_rasio":
            ax.xaxis.set_major_formatter(FuncFormatter(lambda v, _: f"{v*100:.0f}%"))
            xlab = "Rasio posyandu aktif (%)"
        else:
            ax.xaxis.set_major_locator(MaxNLocator(4))
            ax.ticklabel_format(axis="x", style="plain")
            xlab = LABEL_PENDEK[var].replace(" (%)", " (%)")
            if var == "balita_kurang_gizi_bbu":
                ax.xaxis.set_major_formatter(FuncFormatter(lambda v, _: f"{v/1000:.0f} rb"))
                xlab = "Balita kurang gizi BB/U (ribu)"
        r = corr.loc[var]
        ax.set_title(LABEL[var], loc="left", fontsize=11)
        ax.set_xlabel(xlab)
        ax.set_ylabel("Prevalensi stunting (%)")
        ax.text(
            0.03,
            0.97,
            f"ρ = {r['rho']:.2f}".replace(".", ",") + f" | p {_fmt_p(r['p_value'])} | n={int(r['n'])}",
            transform=ax.transAxes,
            va="top",
            fontsize=8.8,
            bbox=dict(boxstyle="round,pad=0.3", fc="white", ec="#e5e7eb", alpha=0.95),
        )
    handles = [Line2D([0], [0], marker="o", color="w", markerfacecolor=JENIS_PALETTE[j], markersize=8, label=j) for j in ["Kabupaten", "Kota"]]
    handles.append(Line2D([0], [0], color=C_DARK, linestyle="--", linewidth=1.6, label="Garis regresi OLS (deskriptif)"))
    fig.legend(handles=handles, loc="upper right", ncol=3, bbox_to_anchor=(0.99, 1.01), fontsize=8.8)
    fig.suptitle("Hubungan prevalensi stunting dengan determinan terpilih, panel 2019–2024", x=0.01, ha="left", fontsize=14, fontweight="bold")
    fig.tight_layout(rect=[0, 0, 1, 0.95])
    return _savefig(fig, "fig10_scatter_determinan.png")


def plot_sensitivity(sens: pd.DataFrame) -> str:
    df = sens.iloc[::-1].reset_index(drop=True)
    y = np.arange(len(df))
    fig, ax = plt.subplots(figsize=(10.2, 6.0))
    ax.axvline(0, color=C_DARK, linewidth=1.1)
    specs = [
        ("rho_utama_2019_2024", "Utama: bersih 2019–2024", C_BLUE, "o"),
        ("rho_2022_2024", "Hanya 2022–2024", C_TEAL, "s"),
        ("rho_mentah_2019_2024", "Mentah (tanpa flag) 2019–2024", C_GRAY, "D"),
    ]
    for col, label, color, marker in specs:
        ax.scatter(df[col], y, color=color, marker=marker, s=65, label=label, zorder=3, edgecolor="white", linewidth=0.6)
    ax.set_yticks(y)
    ax.set_yticklabels(
        [f"{CORR_LABEL[v]}  (ρ = {r:.2f}{_stars(p)})".replace(".", ",") for v, r, p in zip(df["variabel"], df["rho_utama_2019_2024"], df["p_utama"])]
    )
    ax.set_xlabel("Koefisien korelasi Spearman (ρ) dengan prevalensi stunting")
    ax.set_title("Sensitivitas korelasi terhadap periode dan pembersihan data", loc="left", pad=26)
    ax.set_xlim(-0.45, 0.72)
    ax.legend(loc="lower right", ncol=1, fontsize=8.6)
    fig.text(0.01, -0.02, "Titik biru = analisis utama (nilai di-flag dikosongkan); hijau = jendela 2022–2024; abu-abu = nilai mentah tanpa pembersihan. * p<0,05; ** p<0,01; *** p<0,001 (uji utama).", fontsize=8.1, color=C_GRAY)
    fig.tight_layout()
    return _savefig(fig, "fig12_sensitivitas_korelasi.png")


# ---------------------------------------------------------------------------
# 6. Tahun 2025 terpisah
# ---------------------------------------------------------------------------
COMPARE_2025_SPECS = [
    ("stunting_jumlah", "sum", "tersedia (terpisah)", "Jumlah naik tajam; prevalensi 2025 belum tersedia."),
    ("stunting_persen", "median", "tidak tersedia", "Indikator persentase berhenti di 2024."),
    ("balita_kurang_gizi_bbu", "sum", "tersedia (terpisah)", "Empat nilai 2024 telah dikoreksi x1000."),
    ("bblr_persen", "median", "tersedia (terpisah)", ""),
    ("asi_eksklusif_persen", "median", "tersedia (terpisah)", ""),
    ("imd_persen", "median", "sebagian di-flag", "3 daerah turun >30 poin dan dikosongkan (Cimahi, Bandung Barat, Kota Tasikmalaya); median 2025 dari 24 daerah valid."),
    ("sanitasi_layak_persen", "median", "di-flag", "27/27 daerah bernilai 100 pada 2025; indikasi placeholder/tidak wajar."),
    ("diare_balita", "sum", "tersedia (terpisah)", ""),
    ("posyandu_aktif", "sum", "di-flag", "Total turun drastis; 5 daerah bernilai nol; semua nilai 2025 dikosongkan."),
    ("posyandu_aktif_rasio", "median", "di-flag", "Rasio mentah 2025 turun drastis; semua nilai 2025 dikosongkan."),
    ("posyandu_total", "sum", "tersedia (terpisah)", ""),
    ("nakes_gizi", "sum", "tersedia (terpisah)", ""),
]


def comparison_2025(panel: pd.DataFrame, tidy: pd.DataFrame):
    raw = (
        tidy.pivot_table(index=["kode_kabupaten_kota", "tahun"], columns="id_indikator", values="nilai_mentah")
        .reset_index()
    )
    rows = []
    for var, mode, status, note in COMPARE_2025_SPECS:
        a24 = panel.loc[panel["tahun"] == 2024, var].dropna()
        a25 = panel.loc[panel["tahun"] == 2025, var].dropna()
        r25 = raw.loc[raw["tahun"] == 2025, var].dropna() if var in raw.columns else pd.Series(dtype=float)
        f = (lambda s: s.sum() if mode == "sum" else s.median()) if len(a24) or len(a25) else (lambda s: np.nan)
        v24 = f(a24) if len(a24) else np.nan
        v25 = f(a25) if len(a25) else np.nan
        rv25 = f(r25) if len(r25) else np.nan
        diff = np.nan
        pct = np.nan
        if status == "tersedia (terpisah)" and pd.notna(v24) and pd.notna(v25):
            diff = v25 - v24
            pct = diff / v24 * 100 if v24 != 0 else np.nan
        rows.append(
            {
                "id_indikator": var,
                "nama_indikator": LABEL[var],
                "agregasi": "total" if mode == "sum" else "median",
                "nilai_2024": v24,
                "n_valid_2024": int(len(a24)),
                "nilai_2025_analisis": v25,
                "n_valid_2025": int(len(a25)),
                "nilai_2025_mentah": rv25,
                "n_mentah_2025": int(len(r25)),
                "perubahan_analisis": diff,
                "perubahan_persen_analisis": pct,
                "status_2025": status,
                "catatan": note,
            }
        )
    return pd.DataFrame(rows).round(3)


def plot_2025(Q: pd.DataFrame, panel: pd.DataFrame, tidy: pd.DataFrame) -> str:
    raw = (
        tidy.pivot_table(index=["kode_kabupaten_kota", "tahun"], columns="id_indikator", values="nilai_mentah")
        .reset_index()
    )
    fig, axes = plt.subplots(2, 2, figsize=(14, 9.6))
    # A. stunting count 2024 vs 2025
    ax = axes[0, 0]
    d = panel[panel["tahun"].isin([2024, 2025])].pivot(index=["kode_kabupaten_kota", "nama_wilayah", "jenis_wilayah"], columns="tahun", values="stunting_jumlah").reset_index()
    lims = [min(d[2024].min(), d[2025].min()) * 0.7, max(d[2024].max(), d[2025].max()) * 1.35]
    ax.plot(lims, lims, color=C_GRAY, linestyle="--", linewidth=1.2, label="Sama")
    for jn in ["Kabupaten", "Kota"]:
        s = d[d["jenis_wilayah"] == jn]
        ax.scatter(s[2024], s[2025], s=45, color=JENIS_PALETTE[jn], alpha=0.85, edgecolor="white", linewidth=0.6)
    ax.set_xscale("log")
    ax.set_yscale("log")
    ax.set_xlim(max(300, lims[0]), lims[1])
    ax.set_ylim(max(300, lims[0]), lims[1])
    log_ticks = [500, 1000, 2000, 5000, 10000, 20000, 50000]
    rb_fmt = FuncFormatter(lambda v, _: f"{v/1000:g} rb".replace(".", ","))
    ax.set_xticks(log_ticks)
    ax.set_yticks(log_ticks)
    ax.xaxis.set_major_formatter(rb_fmt)
    ax.yaxis.set_major_formatter(rb_fmt)
    ax.xaxis.set_minor_formatter(FuncFormatter(lambda v, _: ""))
    ax.yaxis.set_minor_formatter(FuncFormatter(lambda v, _: ""))
    ax.set_xlabel("Jumlah stunting 2024")
    ax.set_ylabel("Jumlah stunting 2025")
    ax.set_title("A. Jumlah balita stunting: 2024 vs 2025", loc="left")
    q = Q.set_index("id_indikator").loc["stunting_jumlah"]
    ax.text(
        0.04,
        0.96,
        f"Total: {q['nilai_2024']:,.0f} → {q['nilai_2025_analisis']:,.0f}\n({q['perubahan_persen_analisis']:+.1f}%); 26/27 daerah naik".replace(",", ".").replace(".", ","),
        transform=ax.transAxes,
        va="top",
        fontsize=8.8,
        bbox=dict(boxstyle="round,pad=0.3", fc="#fff7ed", ec="#fdba74"),
    )
    ax.legend(handles=[Line2D([0], [0], color=C_GRAY, linestyle="--", label="2024 = 2025")] + [Line2D([0], [0], marker="o", color="w", markerfacecolor=JENIS_PALETTE[j], markersize=8, label=j) for j in ["Kabupaten", "Kota"]], loc="lower right", fontsize=8)

    # B. sanitasi 2024 vs 2025 mentah
    ax = axes[0, 1]
    s24 = panel.loc[panel["tahun"] == 2024, "sanitasi_layak_persen"].dropna()
    s25 = raw.loc[raw["tahun"] == 2025, "sanitasi_layak_persen"].dropna()
    rng = np.random.default_rng(42)
    ax.scatter(np.full(len(s24), 0) + rng.uniform(-0.12, 0.12, len(s24)), s24, color=KAB_COLOR, alpha=0.8, s=36, edgecolor="white", linewidth=0.5, label="2024 (valid)")
    ax.scatter(np.full(len(s25), 1) + rng.uniform(-0.12, 0.12, len(s25)), s25, color=C_ORANGE, alpha=0.8, s=36, edgecolor="white", linewidth=0.5, label="2025 (mentah, di-flag)")
    ax.plot([-0.25, 0.25], [s24.median(), s24.median()], color=KAB_COLOR, linewidth=2.4)
    ax.text(0.28, s24.median(), f"median 2024 = {s24.median():.2f}%".replace(".", ","), va="center", fontsize=8.6, color=KAB_COLOR)
    ax.text(1.0, 100.5, "27/27 = 100%", ha="center", va="bottom", fontsize=8.8, color=C_ORANGE, fontweight="bold")
    ax.set_xticks([0, 1])
    ax.set_xticklabels(["2024", "2025"])
    ax.set_xlim(-0.45, 1.45)
    ax.set_ylim(0, 108)
    ax.set_ylabel("Sanitasi layak (%)")
    ax.set_title("B. Sanitasi layak: 2025 konstan 100%", loc="left")

    # C. posyandu aktif total
    ax = axes[1, 0]
    qa = Q.set_index("id_indikator").loc["posyandu_aktif"]
    vals = [qa["nilai_2024"], qa["nilai_2025_mentah"]]
    bars = ax.bar(["2024", "2025 (mentah)"], vals, color=[KAB_COLOR, C_ORANGE], width=0.5)
    for b, v in zip(bars, vals):
        ax.text(b.get_x() + b.get_width() / 2, v + 1500, f"{v:,.0f}".replace(",", "."), ha="center", va="bottom", fontsize=9.5, fontweight="bold", color=C_DARK)
    ax.set_ylim(0, max(vals) * 1.22)
    ax.yaxis.set_major_formatter(FuncFormatter(_ribu_formatter))
    ax.set_ylabel("Total posyandu aktif (ribu)")
    ax.set_title("C. Posyandu aktif: total 27 kab/kota", loc="left")
    ax.text(0.5, 0.92, f"Turun {abs(qa['nilai_2025_mentah']/qa['nilai_2024']-1)*100:.1f}% (5 daerah = 0)".replace(".", ","), transform=ax.transAxes, ha="center", fontsize=9, color=C_ORANGE, fontweight="bold", bbox=dict(boxstyle="round,pad=0.3", fc="#fff7ed", ec="#fdba74"))

    # D. IMD 2024 -> 2025 raw
    ax = axes[1, 1]
    dd = raw[raw["tahun"].isin([2024, 2025])].pivot(index="kode_kabupaten_kota", columns="tahun", values="imd_persen").dropna().reset_index()
    dd = dd.merge(panel[["kode_kabupaten_kota", "nama_wilayah"]].drop_duplicates(), on="kode_kabupaten_kota", how="left")
    flagged = dd["kode_kabupaten_kota"].isin(["3217", "3277", "3278"])
    for _, r in dd[~flagged].iterrows():
        ax.plot([0, 1], [r[2024], r[2025]], color="#9ca3af", alpha=0.55, linewidth=1.2, zorder=1)
    ax.scatter(np.zeros((~flagged).sum()), dd.loc[~flagged, 2024], color="#9ca3af", s=28, zorder=2)
    ax.scatter(np.ones((~flagged).sum()), dd.loc[~flagged, 2025], color="#9ca3af", s=28, zorder=2)
    label_y = {"3278": 52, "3217": 29, "3277": 8}
    for _, r in dd[flagged].iterrows():
        ax.plot([0, 1], [r[2024], r[2025]], color=C_RED, linewidth=2.2, zorder=3)
        ax.scatter([0, 1], [r[2024], r[2025]], color=C_RED, s=45, zorder=4)
        short = _short_wilayah(r["nama_wilayah"])
        ax.annotate(
            f"{short}\n{r[2024]:.1f} → {r[2025]:.1f}".replace(".", ","),
            xy=(1.0, r[2025]),
            xytext=(1.08, label_y[r["kode_kabupaten_kota"]]),
            color=C_RED,
            fontsize=8.2,
            va="center",
            ha="left",
            fontweight="bold",
            arrowprops=dict(arrowstyle="-", color=C_RED, lw=0.8),
            zorder=5,
        )
    ax.set_xticks([0, 1])
    ax.set_xticklabels(["2024", "2025"])
    ax.set_xlim(-0.12, 1.55)
    ax.set_ylim(0, 108)
    ax.set_ylabel("IMD (%)")
    ax.set_title("D. IMD: 3 daerah turun drastis pada 2025", loc="left")
    ax.text(0.02, 0.05, "Garis merah = 3 daerah yang di-flag; garis abu-abu = 24 daerah lain", transform=ax.transAxes, fontsize=8.2, color=C_GRAY)

    fig.suptitle("Tahun 2025 ditampilkan terpisah: perbandingan indikatif dan indikasi masalah kualitas data", x=0.01, ha="left", fontsize=14.5, fontweight="bold")
    fig.text(
        0.01,
        -0.02,
        "Panel B–D memakai nilai mentah untuk indikator yang di-flag pada 2025. Prevalensi stunting 2025 dan tiga seri od_17107 tidak tersedia. "
        "Kesimpulan tren utama tetap memakai panel 2019–2024.",
        fontsize=8.2,
        color=C_GRAY,
    )
    fig.tight_layout(rect=[0, 0, 1, 0.95])
    return _savefig(fig, "fig11_2025_terpisah.png")


# ---------------------------------------------------------------------------
# Ringkasan & main
# ---------------------------------------------------------------------------
def run_all(verbose: bool = True) -> dict:
    data = load_data()
    panel, tidy = data["panel"], data["tidy"]
    out = {}

    # 1) Cakupan & flag
    cov = coverage_table(tidy)
    cov.to_csv(TABLE_DIR / "tabel_cakupan_series.csv", encoding="utf-8-sig")
    flag_sum = flag_summary_table(tidy)
    flag_sum.to_csv(TABLE_DIR / "tabel_ringkasan_flag.csv", index=False, encoding="utf-8-sig")
    out["fig01"] = plot_coverage(cov)

    # 2) Deskriptif
    desc = descriptive_table(panel)
    desc.to_csv(TABLE_DIR / "tabel_statistik_deskriptif.csv", index=False, encoding="utf-8-sig")
    out["fig02"] = plot_distributions(panel)

    # 3) Tren
    trend = stunting_trend_tables(panel)
    trend.to_csv(TABLE_DIR / "tabel_tren_stunting_tahunan.csv", index=False, encoding="utf-8-sig")
    out["fig03"] = plot_stunting_trend(panel, trend)
    det_long = determinant_trends(panel)
    det_long.to_csv(TABLE_DIR / "tabel_tren_determinan_tahunan.csv", index=False, encoding="utf-8-sig")
    out["fig04"] = plot_determinant_trends(det_long)
    change = province_change_table(panel)
    change.to_csv(TABLE_DIR / "tabel_perubahan_provinsi_2019_2024.csv", index=False, encoding="utf-8-sig")

    # 4) Wilayah
    rank24 = ranking_2024(panel)
    rank24.to_csv(TABLE_DIR / "tabel_ranking_stunting_2024.csv", index=False, encoding="utf-8-sig")
    out["fig05"] = plot_ranking_2024(rank24)
    out["fig06"] = plot_heatmap_stunting(panel, rank24)
    out["fig07"] = plot_distribution_region(panel, rank24)
    reg_change = regional_change_table(panel)
    reg_change.to_csv(TABLE_DIR / "tabel_perubahan_stunting_2019_2024.csv", index=False, encoding="utf-8-sig")
    prio = priority_table_2024(rank24)
    prio.to_csv(TABLE_DIR / "tabel_prioritas_2024.csv", index=False, encoding="utf-8-sig")
    out["fig08"] = plot_priority_2024(prio)

    # 5) Korelasi
    mat, pmat, nmat, pairs, with_stunt, lag_df, sens = correlation_tables(panel, tidy)
    mat.to_csv(TABLE_DIR / "tabel_korelasi_spearman.csv", encoding="utf-8-sig")
    pairs.to_csv(TABLE_DIR / "tabel_korelasi_pasangan.csv", index=False, encoding="utf-8-sig")
    with_stunt.to_csv(TABLE_DIR / "tabel_korelasi_dengan_stunting.csv", index=False, encoding="utf-8-sig")
    lag_df.to_csv(TABLE_DIR / "tabel_korelasi_lag.csv", index=False, encoding="utf-8-sig")
    sens.to_csv(TABLE_DIR / "tabel_sensitivitas_korelasi.csv", index=False, encoding="utf-8-sig")
    out["fig09"] = plot_correlation_heatmap(mat, pmat)
    out["fig10"] = plot_scatter_determinants(panel, with_stunt)
    out["fig12"] = plot_sensitivity(sens)

    # 6) 2025
    q = comparison_2025(panel, tidy)
    q.to_csv(TABLE_DIR / "tabel_2024_vs_2025.csv", index=False, encoding="utf-8-sig")
    out["fig11"] = plot_2025(q, panel, tidy)

    if verbose:
        print("EDA selesai. Output:")
        for k, v in out.items():
            print(f"  {k}: {v}")
        print(f"  Tabel: {len(list(TABLE_DIR.glob('*.csv')))} file di {TABLE_DIR}")
    return out


if __name__ == "__main__":
    run_all()
