#!/usr/bin/env python3
"""Generate poster-alternatif/index.html — versi alternatif poster A3 portrait
Dashboard Stunting Balita Jawa Barat (tema dark masthead / editorial laporan).

Generator ini memakai ulang pemuatan data, helper format, QR, dan font dari
poster/generate_poster.py sehingga angka tetap satu sumber dengan dashboard,
tetapi memakai layout, tipografi, warna, dan susunan chart yang berbeda.

Jalankan dari root repo:
  python poster-alternatif/generate_poster.py
"""
from __future__ import annotations

import importlib.util
import math
from pathlib import Path

BASE_PATH = Path(__file__).resolve().parent.parent / "poster" / "generate_poster.py"
_spec = importlib.util.spec_from_file_location("poster_base", BASE_PATH)
assert _spec and _spec.loader
B = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(B)

OUT_DIR = Path(__file__).resolve().parent
APP_URL = B.APP_URL
REPO_URL = B.REPO_URL
YEAR = B.YEAR
IDENTITY = B.DASH["meta"]["identity"]
IDENTITY_GROUP = IDENTITY["group"]
IDENTITY_COURSE = IDENTITY["course"]
IDENTITY_MEMBERS = " · ".join(IDENTITY["members"])
IDENTITY_LECTURER = IDENTITY["lecturer"]

# Palette alternatif: forest ink + warm paper + coral/amber
INK = "#142a28"
INK_SOFT = "#3d4c49"
MUTED = "#707367"
LINE = "#d9cfbf"
PAPER = "#f2ecdf"
PANEL = "#fffdf8"
TEAL = "#0f6b66"
CORAL = "#b84a2f"
AMBER = "#b4731f"
CRIMSON = "#8f2430"
SAGE = "#77836b"
GOLD = "#e3c88e"

QUADRANT_COLORS = B.QUADRANT_COLORS
QUADRANT_LABELS = B.QUADRANT_LABELS


# ---------------------------------------------------------------------------
# SVG: peringkat (5 batang horizontal, aksen coral)
# ---------------------------------------------------------------------------
def build_ranking_svg() -> str:
    width, height = 400, 270
    left, right, top, bottom = 102, 54, 14, 26
    plot_w = width - left - right
    plot_h = height - top - bottom
    max_value = B.TOP5[0]["stuntingCount"]
    row_h = plot_h / len(B.TOP5)
    bar_h = 23

    parts: list[str] = []
    for tick in (0, 10000, 20000):
        x = left + plot_w * (tick / max_value)
        if tick > 0:
            parts.append(
                f'<line x1="{x:.1f}" y1="{top}" x2="{x:.1f}" y2="{top + plot_h}" stroke="#ebe2d5" stroke-width="0.9"/>'
            )
        parts.append(
            f'<text x="{x:.1f}" y="{top + plot_h + 15}" text-anchor="middle" font-size="7.1" fill="{MUTED}">'
            f'{"0" if tick == 0 else f"{B.fmt_num(tick / 1000, 0)} rb"}</text>'
        )
    parts.append(
        f'<line x1="{left}" y1="{top}" x2="{left}" y2="{top + plot_h}" stroke="#c9bfae" stroke-width="1.1"/>'
    )

    for index, record in enumerate(B.TOP5):
        region = B.REGION_BY_CODE[record["code"]]
        cy = top + index * row_h + row_h / 2
        bar_y = cy - bar_h / 2
        bar_w = plot_w * (record["stuntingCount"] / max_value)
        rank_color = CRIMSON if index == 0 else "#938b7c"
        parts.append(
            f'<rect x="{left}" y="{bar_y:.1f}" width="{plot_w:.1f}" height="{bar_h}" rx="3.5" fill="#f4e8e1"/>'
            f'<rect x="{left}" y="{bar_y:.1f}" width="{bar_w:.1f}" height="{bar_h}" rx="3.5" fill="{CORAL}"/>'
            f'<text x="4" y="{cy + 3:.1f}" font-size="8" font-weight="800" fill="{rank_color}">{index + 1:02d}</text>'
            f'<text x="17" y="{cy + 3.2:.1f}" font-size="9.35" font-weight="600" fill="{INK}">{B.esc(region["shortName"])}</text>'
            f'<text x="{left + bar_w + 6:.1f}" y="{cy + 3.8:.1f}" font-size="10.8" font-weight="800" fill="{INK}">'
            f'{B.fmt_num(record["stuntingCount"])}</text>'
        )
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" role="img" '
        f'aria-label="Lima peringkat jumlah balita stunting {YEAR}">' + "".join(parts) + "</svg>"
    )


# ---------------------------------------------------------------------------
# SVG: kuadran prioritas lebar (7 kolom)
# ---------------------------------------------------------------------------
def build_quadrant_svg() -> str:
    width, height = 575, 268
    left, right, top, bottom = 56, 18, 30, 36
    plot_w = width - left - right
    plot_h = height - top - bottom
    x_max = 20.0
    y_min, y_max = 300.0, 50000.0
    log_min, log_max = math.log(y_min), math.log(y_max)

    def x_pos(value: float) -> float:
        return left + (value / x_max) * plot_w

    def y_pos(value: float) -> float:
        frac = (math.log(value) - log_min) / (log_max - log_min)
        return top + (1 - frac) * plot_h

    parts: list[str] = []

    # legend 4 kuadran
    legend_x = left
    for key in ("priority", "prevalence", "burden", "lower"):
        label, color = QUADRANT_LABELS[key], QUADRANT_COLORS[key]
        parts.append(
            f'<circle cx="{legend_x + 3.5:.1f}" cy="9.5" r="3.5" fill="{color}"/>'
            f'<text x="{legend_x + 11:.1f}" y="12.2" font-size="7.3" font-weight="600" fill="{INK_SOFT}">{B.esc(label)}</text>'
        )
        legend_x += 11 + len(label) * 3.95 + 16
    parts.append(
        f'<text x="{width - right}" y="12.2" text-anchor="end" font-size="6.8" fill="{MUTED}">'
        f"garis putus-putus = median 27 kab/kota</text>"
    )

    # grid + ticks
    for tick in (0, 5, 10, 15, 20):
        x = x_pos(tick)
        if tick > 0:
            parts.append(
                f'<line x1="{x:.1f}" y1="{top}" x2="{x:.1f}" y2="{top + plot_h}" stroke="#ebe2d5" stroke-width="0.85" stroke-dasharray="2.8 3.2"/>'
            )
        parts.append(
            f'<text x="{x:.1f}" y="{top + plot_h + 14}" text-anchor="middle" font-size="7.2" fill="{MUTED}">{tick}%</text>'
        )
    for tick, label in ((500, "500"), (1000, "1 rb"), (2000, "2 rb"), (5000, "5 rb"), (10000, "10 rb"), (20000, "20 rb")):
        y = y_pos(tick)
        parts.append(
            f'<line x1="{left}" y1="{y:.1f}" x2="{left + plot_w}" y2="{y:.1f}" stroke="#ebe2d5" stroke-width="0.85" stroke-dasharray="2.8 3.2"/>'
            f'<text x="{left - 6}" y="{y + 2.4:.1f}" text-anchor="end" font-size="7.2" fill="{MUTED}">{label}</text>'
        )
    parts.append(
        f'<line x1="{left}" y1="{top + plot_h}" x2="{left + plot_w}" y2="{top + plot_h}" stroke="#c9bfae" stroke-width="1"/>'
        f'<text x="{left + plot_w / 2:.1f}" y="{height - 3}" text-anchor="middle" font-size="7.5" font-weight="600" '
        f'fill="{INK_SOFT}">Prevalensi balita stunting {YEAR} (%)</text>'
        f'<text x="11" y="{top + plot_h / 2:.1f}" text-anchor="middle" font-size="7.5" font-weight="600" fill="{INK_SOFT}" '
        f'transform="rotate(-90 11 {top + plot_h / 2:.1f})">Jumlah balita stunting (skala log)</text>'
    )

    # median lines
    med_x, med_y = x_pos(B.MEDIAN_PREVALENCE), y_pos(B.MEDIAN_COUNT)
    parts.append(
        f'<line x1="{med_x:.1f}" y1="{top}" x2="{med_x:.1f}" y2="{top + plot_h}" stroke="#6f7368" stroke-width="1" stroke-dasharray="3.5 3.5"/>'
        f'<line x1="{left}" y1="{med_y:.1f}" x2="{left + plot_w}" y2="{med_y:.1f}" stroke="#6f7368" stroke-width="1" stroke-dasharray="3.5 3.5"/>'
    )

    # points
    points_by_code: dict[str, tuple[float, float]] = {}
    sorted_points = sorted(B.RECORDS_2024, key=lambda r: 0 if r["_quadrant"] == "priority" else 1)
    for record in sorted_points:
        region = B.REGION_BY_CODE[record["code"]]
        px, py = x_pos(record["stuntingPrevalence"]), y_pos(record["stuntingCount"])
        points_by_code[record["code"]] = (px, py)
        quadrant = record["_quadrant"]
        radius = 5.4 if quadrant == "priority" else 4.2
        parts.append(
            f'<circle cx="{px:.1f}" cy="{py:.1f}" r="{radius}" fill="{QUADRANT_COLORS[quadrant]}" '
            f'stroke="#fffdf8" stroke-width="1">'
            f'<title>{B.esc(region["shortName"])}: {B.fmt_pct(record["stuntingPrevalence"])} · '
            f'{B.fmt_num(record["stuntingCount"])} balita · {QUADRANT_LABELS[quadrant]}</title></circle>'
        )

    # label 5 titik kunci
    label_specs = [
        (B.TOP_COUNT["code"], 0, -13, "middle"),
        (B.SORTED_BY_COUNT[1]["code"], -10, -11.5, "end"),
        (B.SORTED_BY_COUNT[2]["code"], -10, 15, "end"),
        (B.TOP_PREV["code"], 0, -12.5, "middle"),
        (B.SORTED_BY_COUNT[4]["code"], -10, 13.5, "end"),
    ]
    for code, dx, dy, anchor in label_specs:
        if code not in points_by_code:
            continue
        px, py = points_by_code[code]
        region = B.REGION_BY_CODE[code]
        tx, ty = px + dx, py + dy
        line_end_x = tx + (3 if anchor == "start" else -3 if anchor == "end" else 0)
        line_end_y = ty - 2.5
        parts.append(
            f'<line x1="{px:.1f}" y1="{py:.1f}" x2="{line_end_x:.1f}" y2="{line_end_y:.1f}" '
            f'stroke="{MUTED}" stroke-width="0.7" opacity="0.8"/>'
            f'<text x="{tx:.1f}" y="{ty:.1f}" text-anchor="{anchor}" font-size="7.8" font-weight="700" '
            f'fill="{INK}">{B.esc(region["shortName"])}</text>'
        )

    parts.append(
        f'<text x="{med_x + 4:.1f}" y="{top + 10}" font-size="6.9" font-weight="600" fill="{INK_SOFT}">'
        f"{B.fmt_pct(B.MEDIAN_PREVALENCE)}</text>"
        f'<text x="{left + plot_w - 2}" y="{med_y - 4:.1f}" text-anchor="end" font-size="6.9" font-weight="600" '
        f'fill="{INK_SOFT}">{B.fmt_num(B.MEDIAN_COUNT)}</text>'
    )
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" role="img" '
        f'aria-label="Kuadran prioritas penanganan stunting {YEAR}">' + "".join(parts) + "</svg>"
    )


# ---------------------------------------------------------------------------
# SVG: tren jumlah balita (5 kolom, bars seragam teal + garis crimson)
# ---------------------------------------------------------------------------
def build_trend_svg() -> str:
    width, height = 400, 270
    left, right, top, bottom = 44, 14, 34, 34
    plot_w = width - left - right
    plot_h = height - top - bottom
    y_max = 400000
    band = plot_w / len(B.TREND)

    def x_center(index: int) -> float:
        return left + index * band + band / 2

    def y_pos(value: float) -> float:
        return top + (1 - value / y_max) * plot_h

    parts: list[str] = []
    # legend atas kiri
    parts.append(
        f'<rect x="{left}" y="6.5" width="8" height="8" rx="1.4" fill="{TEAL}"/>'
        f'<text x="{left + 12}" y="13.6" font-size="6.8" font-weight="600" fill="{INK_SOFT}">Jumlah balita (batang)</text>'
        f'<line x1="149" y1="10.5" x2="164" y2="10.5" stroke="{CRIMSON}" stroke-width="2.1"/>'
        f'<circle cx="156.5" cy="10.5" r="2.4" fill="#fffdf8" stroke="{CRIMSON}" stroke-width="1.25"/>'
        f'<text x="170" y="13.6" font-size="6.8" font-weight="600" fill="{INK_SOFT}">Tren total (garis)</text>'
    )

    # grid + ticks
    for tick in (0, 100000, 200000, 300000, 400000):
        y = y_pos(tick)
        if tick > 0:
            parts.append(
                f'<line x1="{left}" y1="{y:.1f}" x2="{left + plot_w}" y2="{y:.1f}" stroke="#ebe2d5" stroke-width="0.85" stroke-dasharray="2.8 3.2"/>'
            )
        label = "0" if tick == 0 else f"{B.fmt_num(tick / 1000, 0)} rb"
        parts.append(
            f'<text x="{left - 5}" y="{y + 2.3:.1f}" text-anchor="end" font-size="6.8" fill="{MUTED}">{label}</text>'
        )
    parts.append(
        f'<line x1="{left}" y1="{top + plot_h}" x2="{left + plot_w}" y2="{top + plot_h}" stroke="#c9bfae" stroke-width="1"/>'
    )

    selected_index = [year for year, _ in B.TREND].index(YEAR)
    sel_x = left + selected_index * band
    parts.append(
        f'<rect x="{sel_x:.1f}" y="{top}" width="{band:.1f}" height="{plot_h}" fill="{AMBER}" opacity="0.09"/>'
    )

    # bars — satu warna teal untuk semua tahun
    bar_w = 21
    for index, (year, total) in enumerate(B.TREND):
        bx = x_center(index) - bar_w / 2
        by = y_pos(total)
        bh = top + plot_h - by
        parts.append(
            f'<path d="{B._rounded_top_bar(bx, by, bar_w, bh)}" fill="{TEAL}">'
            f'<title>{year}: {B.fmt_num(total)} balita stunting</title></path>'
        )

    points = [(x_center(index), y_pos(total)) for index, (_, total) in enumerate(B.TREND)]
    solid_pts = " ".join(f"{x:.1f},{y:.1f}" for x, y in points)
    parts.append(
        f'<polyline points="{solid_pts}" fill="none" stroke="{CRIMSON}" stroke-width="2.3" '
        f'stroke-linejoin="round" stroke-linecap="round"/>'
    )
    for index, (px, py) in enumerate(points):
        if index == selected_index:
            continue
        parts.append(
            f'<circle cx="{px:.1f}" cy="{py:.1f}" r="2.25" fill="#fffdf8" stroke="{CRIMSON}" stroke-width="1.35"/>'
        )
    sel_px, sel_py = points[selected_index]
    parts.append(
        f'<circle cx="{sel_px:.1f}" cy="{sel_py:.1f}" r="4.4" fill="{CRIMSON}" stroke="#fffdf8" stroke-width="1.5"/>'
    )

    for index, (year, _) in enumerate(B.TREND):
        weight = "800" if year == YEAR else "500"
        fill = INK if year == YEAR else MUTED
        parts.append(
            f'<text x="{x_center(index):.1f}" y="{top + plot_h + 14}" text-anchor="middle" font-size="6.45" '
            f'font-weight="{weight}" fill="{fill}">{year}</text>'
        )

    peak_index = [year for year, _ in B.TREND].index(B.PEAK_TREND[0])
    peak_px, peak_py = points[peak_index]
    parts.append(
        f'<text x="{peak_px:.1f}" y="{peak_py - 8:.1f}" text-anchor="middle" font-size="6.7" '
        f'font-weight="600" fill="{INK_SOFT}">{B.fmt_num(B.PEAK_TREND[1])}</text>'
    )
    pill_w, pill_h = 45, 15
    pill_x = sel_px - pill_w / 2
    pill_y = sel_py - 28
    parts.append(
        f'<line x1="{sel_px:.1f}" y1="{pill_y + pill_h}" x2="{sel_px:.1f}" y2="{sel_py - 5.5:.1f}" stroke="{CRIMSON}" stroke-width="0.8"/>'
        f'<rect x="{pill_x:.1f}" y="{pill_y:.1f}" width="{pill_w}" height="{pill_h}" rx="4" fill="{CRIMSON}"/>'
        f'<text x="{sel_px:.1f}" y="{pill_y + 10.4:.1f}" text-anchor="middle" font-size="7.7" font-weight="800" fill="#fffdf8">'
        f"{B.fmt_num(B.TOTAL_COUNT)}</text>"
    )
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" role="img" '
        f'aria-label="Perkembangan jumlah balita stunting 2015 sampai 2024">' + "".join(parts) + "</svg>"
    )


# ---------------------------------------------------------------------------
# CSS alternatif
# ---------------------------------------------------------------------------
CSS = r"""
@page { size: A3 portrait; margin: 0; }
* { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
html, body { margin: 0; padding: 0; }
body {
  background: #cdc5b6;
  color: #142a28;
  font-family: 'Inter Poster', 'Inter', 'Segoe UI', system-ui, -apple-system, sans-serif;
  -webkit-font-smoothing: antialiased;
  text-rendering: geometricPrecision;
}
a { color: inherit; }
.tnum { font-variant-numeric: tabular-nums lining-nums; }
svg text { font-family: 'Inter Poster', 'Inter', 'Segoe UI', system-ui, sans-serif; }

.poster {
  position: relative;
  width: 1122px;
  height: 1587px;
  margin: 24px auto;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  background-color: #f2ecdf;
  background-image:
    radial-gradient(circle at 95% 45%, rgba(15, 107, 102, .07), transparent 22rem),
    radial-gradient(circle at 2% 88%, rgba(184, 74, 47, .07), transparent 20rem),
    radial-gradient(rgba(20, 42, 40, .085) .75px, transparent .75px);
  background-size: 100% 100%, 100% 100%, 14px 14px;
  box-shadow: 0 24px 70px rgba(20, 42, 40, .32);
}

/* HERO */
.hero {
  position: relative;
  flex: none;
  overflow: hidden;
  display: grid;
  grid-template-columns: 1fr 118px;
  gap: 22px;
  align-items: start;
  padding: 23px 38px 54px;
  color: #f7f3ea;
  background:
    radial-gradient(circle at 88% 10%, rgba(227, 200, 142, .16), transparent 17rem),
    linear-gradient(118deg, #0f2523 0%, #123a36 54%, #0d5b55 100%);
}
.hero::before {
  content: '';
  position: absolute;
  right: 150px;
  top: -155px;
  width: 430px;
  height: 430px;
  border-radius: 50%;
  border: 62px solid rgba(227, 200, 142, .075);
  pointer-events: none;
}
.hero::after {
  content: '';
  position: absolute;
  right: -60px;
  bottom: -140px;
  width: 300px;
  height: 300px;
  border-radius: 50%;
  border: 44px solid rgba(184, 74, 47, .17);
  pointer-events: none;
}
.hero-main, .hero-aside { position: relative; z-index: 1; }
.hero-kicker { display: flex; align-items: center; gap: 8px; font-size: 8.2px; font-weight: 700; letter-spacing: .15em; text-transform: uppercase; color: rgba(247, 243, 234, .72); }
.hero-kicker .tag { padding: 2.5px 7px; border-radius: 3px; background: #e3c88e; color: #142a28; letter-spacing: .08em; font-weight: 800; }
.hero-kicker .sep { width: 3px; height: 3px; border-radius: 50%; background: #e3c88e; display: inline-block; }
h1.hero-title { margin: 7px 0 7px; font-size: 51px; line-height: .92; letter-spacing: -.038em; font-weight: 800; text-transform: uppercase; color: #f7f3ea; }
h1.hero-title .accent { color: #f0c98f; }
h1.hero-title .year { color: #f2a883; }
.hero-sub { margin: 0; max-width: 880px; font-size: 11.2px; line-height: 1.38; color: rgba(247, 243, 234, .83); font-weight: 450; }
.hero-sub b { color: #fffdf8; font-weight: 700; }
.hero-meta { display: flex; flex-wrap: wrap; gap: 4px 18px; margin-top: 8px; font-size: 8.2px; color: rgba(247, 243, 234, .68); }
.hero-meta span { display: block; font-size: 6.2px; letter-spacing: .1em; text-transform: uppercase; color: #e3c88e; font-weight: 800; margin-bottom: 1px; }
.hero-meta b { font-size: 8.8px; font-weight: 650; color: #fffdf8; }
.hero-members { margin-top: 6px; padding-top: 5px; border-top: 1px solid rgba(247, 243, 234, .16); font-size: 8.2px; color: rgba(247, 243, 234, .82); letter-spacing: .01em; }
.hero-members b { color: #f0c98f; font-weight: 700; }
.hero-aside { display: flex; flex-direction: column; align-items: center; gap: 5px; }
.qr-wrap { width: 103px; height: 103px; padding: 4px; background: #fffdf8; border-radius: 5px; box-shadow: 0 8px 18px rgba(0, 0, 0, .28); }
.qr-wrap svg { width: 100%; height: 100%; display: block; }
.qr-label { text-align: center; font-size: 6.2px; line-height: 1.3; letter-spacing: .08em; text-transform: uppercase; color: rgba(247, 243, 234, .66); font-weight: 700; }
.qr-label b { display: block; font-size: 7px; letter-spacing: 0; text-transform: none; color: #f0c98f; margin-top: 1px; }

/* BODY */
.body { flex: 1; min-height: 0; display: flex; flex-direction: column; padding: 0 36px; }

/* KPI */
.kpi-row { position: relative; z-index: 2; flex: none; display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; height: 88px; margin-top: -42px; margin-bottom: 11px; }
.kpi-card { position: relative; overflow: hidden; border-radius: 5px; border: 1px solid #ded4c4; border-top: 4px solid var(--kpi); background: #fffdf8; padding: 8px 12px 7px; display: flex; flex-direction: column; justify-content: space-between; box-shadow: 0 10px 22px rgba(15, 37, 35, .16); }
.kpi-card::after { content: ''; position: absolute; right: -22px; bottom: -32px; width: 80px; height: 80px; border-radius: 50%; background: var(--kpi-soft); opacity: .55; }
.kpi-card.teal { --kpi: #0f6b66; --kpi-soft: #dcebe7; }
.kpi-card.amber { --kpi: #b4731f; --kpi-soft: #f3e4ca; }
.kpi-card.crimson { --kpi: #8f2430; --kpi-soft: #f0d8d8; }
.kpi-card.coral { --kpi: #b84a2f; --kpi-soft: #f4ded5; }
.kpi-label { position: relative; z-index: 1; font-size: 7.4px; font-weight: 800; letter-spacing: .105em; text-transform: uppercase; color: #707367; }
.kpi-value { position: relative; z-index: 1; display: flex; align-items: baseline; gap: 4px; font-size: 27px; line-height: 1; font-weight: 800; letter-spacing: -.03em; color: #142a28; }
.kpi-card.crimson .kpi-value { color: #8f2430; }
.kpi-value small { font-size: 9.2px; font-weight: 650; letter-spacing: 0; color: #707367; }
.kpi-meta { position: relative; z-index: 1; display: flex; align-items: center; gap: 4px; font-size: 7.7px; font-weight: 600; color: #5f665e; white-space: nowrap; }
.kpi-meta .up { color: var(--kpi); font-size: 6px; }
.kpi-meta .pill { padding: 1px 4px; border-radius: 2px; background: var(--kpi-soft); color: var(--kpi); font-weight: 800; font-size: 6.8px; }

/* INFO */
.info-grid { flex: none; display: grid; grid-template-columns: 1.08fr .92fr; gap: 10px; margin-bottom: 9px; }
.panel { border-radius: 4px; padding: 8px 12px 9px; }
.abstract-panel { background: #fffdf8; border: 1px solid #ded4c4; border-left: 4px solid #0f6b66; }
.questions-panel { background: linear-gradient(135deg, #142a28 0%, #1b3935 100%); color: #f7f3ea; border: 1px solid #0e2422; }
.panel-kicker { display: flex; align-items: center; gap: 6px; margin-bottom: 4px; font-size: 7.4px; font-weight: 800; letter-spacing: .12em; text-transform: uppercase; color: #0f6b66; }
.questions-panel .panel-kicker { color: #f0c98f; }
.panel-kicker .num { padding: 1px 4px; border-radius: 2px; background: #0f6b66; color: #fffdf8; font-size: 6.2px; letter-spacing: .04em; }
.questions-panel .panel-kicker .num { background: #e3c88e; color: #142a28; }
.purpose { margin: 0 0 4px; font-size: 8.3px; line-height: 1.35; color: rgba(247, 243, 234, .82); }
.purpose b { color: #f0c98f; font-weight: 700; }
.abstract-text { margin: 0; font-size: 9.2px; line-height: 1.43; color: #3d4c49; text-align: justify; }
.abstract-text b { color: #142a28; font-weight: 700; }
.question-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 3px; }
.question-list li { display: flex; align-items: flex-start; gap: 6px; font-size: 8.65px; line-height: 1.32; font-weight: 450; color: rgba(247, 243, 234, .9); }
.qnum { flex: none; width: 14px; height: 14px; margin-top: .3px; border-radius: 2px; background: rgba(227, 200, 142, .18); color: #f0c98f; display: flex; align-items: center; justify-content: center; font-size: 6.3px; font-weight: 800; }

/* METODOLOGI */
.method { flex: none; margin-bottom: 9px; padding: 8px 12px 7px; border-radius: 4px; background: #fffdf8; border: 1px solid #ded4c4; border-top: 3px solid #142a28; }
.method-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 6px; }
.method-title { display: flex; align-items: center; gap: 6px; font-size: 7.4px; font-weight: 800; letter-spacing: .12em; text-transform: uppercase; color: #0f6b66; }
.method-title .num { padding: 1px 4px; border-radius: 2px; background: #0f6b66; color: #fffdf8; font-size: 6.2px; letter-spacing: .04em; }
.method-title .sub { color: #8a7f6d; font-weight: 700; letter-spacing: .09em; }
.sector-pill { padding: 2.5px 7px; border-radius: 3px; background: #142a28; font-size: 6.6px; font-weight: 800; letter-spacing: .055em; text-transform: uppercase; color: #f0c98f; white-space: nowrap; }
.flow { display: grid; grid-template-columns: 1fr 15px 1fr 15px 1fr 15px 1fr 15px 1fr; align-items: stretch; }
.flow-step { min-height: 63px; padding: 6px 8px 5px; border-radius: 3px; border: 1px solid #e5dccd; border-top: 2px solid var(--step-accent); background: #fbf8f1; display: flex; flex-direction: column; gap: 3px; }
.flow-step.tone-1 { --step-accent: #0f6b66; }
.flow-step.tone-2 { --step-accent: #b4731f; }
.flow-step.tone-3 { --step-accent: #77836b; }
.flow-step.tone-4 { --step-accent: #0f6b66; }
.flow-step.tone-5 { --step-accent: #b84a2f; }
.step-top { display: flex; align-items: center; gap: 5px; }
.step-icon { flex: none; width: 19px; height: 19px; border-radius: 3px; background: #f1ebe0; color: var(--step-accent); display: flex; align-items: center; justify-content: center; }
.step-num { font-size: 6.4px; font-weight: 800; letter-spacing: .05em; color: var(--step-accent); }
.step-title { font-size: 7.7px; font-weight: 800; line-height: 1.08; letter-spacing: .03em; text-transform: uppercase; color: #142a28; }
.step-desc { font-size: 6.9px; line-height: 1.31; color: #5f665e; }
.flow-arrow { display: flex; align-items: center; justify-content: center; color: #b84a2f; }
.flow-arrow svg { width: 12px; height: 10px; }
.method-source { display: flex; justify-content: space-between; gap: 12px; margin-top: 5px; padding-top: 4px; border-top: 1px dashed #d8cfbf; font-size: 6.65px; line-height: 1.3; color: #60685f; }
.method-source b { color: #142a28; }
.method-source .right { white-space: nowrap; color: #8a7f6d; }

/* CHARTS */
.charts-section { flex: 1; min-height: 0; display: flex; flex-direction: column; margin-bottom: 8px; }
.section-head { flex: none; display: flex; align-items: flex-end; justify-content: space-between; gap: 10px; margin-bottom: 6px; padding-bottom: 4px; border-bottom: 2px solid #142a28; }
.section-title { display: flex; align-items: baseline; gap: 7px; font-size: 9.4px; font-weight: 800; letter-spacing: .11em; text-transform: uppercase; color: #142a28; }
.section-title .num { font-size: 19px; line-height: .85; letter-spacing: -.03em; color: #b84a2f; font-weight: 800; }
.section-note { font-size: 7px; color: #707367; font-weight: 500; }
.charts-grid { flex: 1; min-height: 0; display: grid; grid-template-columns: repeat(12, 1fr); grid-template-rows: 1fr 1fr; gap: 10px; }
.chart-card { position: relative; min-height: 0; overflow: hidden; display: flex; flex-direction: column; padding: 11px 12px 8px; border-radius: 4px; border: 1px solid #dcd2c2; background: #fffdf8; box-shadow: 3px 3px 0 rgba(20, 42, 40, .065); }
.chart-card::before { content: ''; position: absolute; top: 0; left: 0; right: 0; height: 3px; background: var(--card-accent); }
.chart-card.accent-teal { --card-accent: #0f6b66; --card-soft: #e9f1ed; }
.chart-card.accent-coral { --card-accent: #b84a2f; --card-soft: #f6e9e3; }
.chart-card.accent-amber { --card-accent: #b4731f; --card-soft: #f6ecdc; }
.chart-card.accent-crimson { --card-accent: #8f2430; --card-soft: #f5e7e6; }
.span7 { grid-column: span 7; }
.span5 { grid-column: span 5; }
.chart-head { flex: none; display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; }
.chart-kicker { margin-bottom: 2px; font-size: 6.5px; font-weight: 800; letter-spacing: .105em; text-transform: uppercase; color: var(--card-accent); }
.chart-title { margin: 0; font-size: 12px; font-weight: 800; line-height: 1.12; letter-spacing: -.012em; color: #142a28; }
.chart-badge { flex: none; margin-top: 1px; padding: 2px 6px; border-radius: 3px; border: 1px solid #e3dacb; background: #f4eee3; font-size: 6.3px; font-weight: 650; color: #40504d; white-space: nowrap; }
.chart-body { flex: 1; min-height: 0; margin: 3px 0; display: flex; align-items: center; justify-content: center; }
.chart-body svg { display: block; width: 100%; height: 100%; }
.insight { flex: none; display: flex; align-items: flex-start; gap: 6px; padding: 4px 7px; border-radius: 0 3px 3px 0; border-left: 3px solid var(--card-accent); background: var(--card-soft); font-size: 7.55px; line-height: 1.33; color: #3d4c49; }
.insight .tag { flex: none; margin-top: 1px; font-size: 6px; font-weight: 800; letter-spacing: .11em; color: var(--card-accent); }
.insight b { color: #142a28; }

/* KESIMPULAN & REKOMENDASI */
.bottom-grid { flex: none; display: grid; grid-template-columns: 1.04fr .96fr; gap: 10px; margin-bottom: 7px; }
.takeaways, .recommend { padding: 8px 12px 9px; border-radius: 4px; }
.takeaways { background: #fffdf8; border: 1px solid #ded4c4; border-left: 4px solid #b4731f; }
.recommend { background: linear-gradient(135deg, #7a1e28 0%, #9a2f2e 58%, #b43f31 100%); border: 1px solid #6e1b24; color: #fff8ee; }
.bottom-kicker { display: flex; align-items: center; gap: 6px; margin-bottom: 4px; font-size: 7px; font-weight: 800; letter-spacing: .12em; text-transform: uppercase; color: #b4731f; }
.recommend .bottom-kicker { color: #f0c98f; }
.bottom-kicker .num { padding: 1px 4px; border-radius: 2px; background: #b4731f; color: #fffdf8; font-size: 6.1px; letter-spacing: .04em; }
.recommend .bottom-kicker .num { background: rgba(255, 255, 255, .18); color: #f6d8aa; }
.bottom-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 3px; }
.bottom-list li { display: flex; align-items: flex-start; gap: 6px; font-size: 7.95px; line-height: 1.33; color: #3d4c49; }
.recommend .bottom-list li { color: rgba(255, 250, 240, .94); }
.bottom-list strong { color: #142a28; font-weight: 700; }
.recommend .bottom-list strong { color: #fffdf8; }
.bullet-num { flex: none; width: 13px; height: 13px; margin-top: .4px; border-radius: 2px; display: flex; align-items: center; justify-content: center; background: #f3e4ca; color: #8a5313; font-size: 6.1px; font-weight: 800; }
.recommend .bullet-num { background: rgba(255, 255, 255, .17); color: #ffd9a8; }

/* REFERENSI */
.refs { flex: none; margin-bottom: 7px; padding-top: 5px; border-top: 2px solid #142a28; }
.refs-head { margin-bottom: 3px; font-size: 7.1px; font-weight: 800; letter-spacing: .12em; text-transform: uppercase; color: #142a28; }
.refs-grid { display: grid; grid-template-columns: 1fr 1fr; column-gap: 16px; row-gap: .5px; }
.ref { padding-left: 13px; text-indent: -13px; font-size: 6.35px; line-height: 1.31; color: #5f665e; }
.ref b { color: #142a28; font-weight: 700; }
.ref a { color: #0f6b66; text-decoration: none; }

/* FOOTER */
.footer { flex: none; position: relative; overflow: hidden; height: 64px; margin: 0 -36px; padding: 0 36px; display: flex; align-items: center; justify-content: space-between; gap: 14px; color: #f7f2e7; background: linear-gradient(120deg, #0f2523 0%, #143531 55%, #0f4f4a 100%); border-top: 3px solid #e3c88e; }
.footer::before { content: ''; position: absolute; inset: 0; background-image: radial-gradient(rgba(255, 255, 255, .09) .8px, transparent .8px); background-size: 12px 12px; }
.footer-brand { position: relative; z-index: 1; display: flex; align-items: center; gap: 9px; min-width: 0; }
.footer-mark { flex: none; width: 32px; height: 32px; border-radius: 4px; background: #e3c88e; color: #142a28; display: flex; align-items: center; justify-content: center; font-size: 11.5px; font-weight: 900; letter-spacing: -.04em; }
.footer-title { font-size: 10px; font-weight: 800; line-height: 1.15; letter-spacing: -.01em; color: #fffdf8; }
.footer-sub { margin-top: 2px; font-size: 6.5px; color: rgba(247, 242, 231, .7); }
.footer-links { position: relative; z-index: 1; display: flex; flex-direction: column; gap: 2px; text-align: right; }
.footer-link-row { display: flex; align-items: baseline; justify-content: flex-end; gap: 6px; font-size: 7.15px; color: rgba(247, 242, 231, .85); }
.footer-link-row .lbl { font-size: 5.9px; font-weight: 800; letter-spacing: .1em; text-transform: uppercase; color: #e3c88e; }
.footer-link-row a { color: #fffdf8; font-weight: 700; text-decoration: none; }
.footer-link-row a.primary { color: #f6d7a5; }
.footer-note { margin-top: 1px; font-size: 5.85px; color: rgba(247, 242, 231, .58); }

@media print {
  html, body { background: #fff; }
  .poster { margin: 0; box-shadow: none; break-inside: avoid; page-break-inside: avoid; }
}
"""


def main() -> None:
    top1_name = B.REGION_BY_CODE[B.TOP_COUNT["code"]]["shortName"]
    top2_name = B.REGION_BY_CODE[B.SORTED_BY_COUNT[1]["code"]]["shortName"]
    top3_name = B.REGION_BY_CODE[B.SORTED_BY_COUNT[2]["code"]]["shortName"]
    top_prev_name = B.REGION_BY_CODE[B.TOP_PREV["code"]]["shortName"]
    top5_names = ", ".join(B.REGION_BY_CODE[r["code"]]["shortName"] for r in B.TOP5)

    map_svg = B.build_map_svg().replace('viewBox="0 0 575 300"', 'viewBox="0 0 575 285"')
    ranking_svg = build_ranking_svg()
    quadrant_svg = build_quadrant_svg()
    trend_svg = build_trend_svg()
    qr_svg = B.build_qr_svg(APP_URL)
    css = B.font_css() + CSS

    flow_steps = [
        ("database", "01", "Akuisisi data", "12 dataset Open Data Jabar (2014–2025) + GeoJSON geoBoundaries ADM2 27 kab/kota."),
        ("filter", "02", "Wrangling & kualitas", f"Python/pandas: koreksi ×1000, {B.FLAG_TOTAL} flag anomali, panel 324 baris; 2025 dipisahkan."),
        ("chart", "03", "Analisis & narasi", "Median & total tak terbobot, kuadran prioritas, korelasi Spearman, storytelling berbasis data."),
        ("layout", "04", "Visualisasi", "React + Vite + TypeScript + Tailwind + ECharts; 8 chart, 4 KPI adaptif filter."),
        ("cloud", "05", "Deployment", "Snapshot JSON → Supabase/ETL → FastAPI → Vercel; CI menjalankan tes dan build."),
    ]
    flow_html = []
    for index, (icon, num, title, desc) in enumerate(flow_steps):
        flow_html.append(
            f'<div class="flow-step tone-{index + 1}"><div class="step-top"><span class="step-icon">{B.icon_svg(icon)}</span>'
            f'<span class="step-num">{num}</span></div><div class="step-title">{B.esc(title)}</div>'
            f'<div class="step-desc">{B.esc(desc)}</div></div>'
        )
        if index < len(flow_steps) - 1:
            flow_html.append(
                '<div class="flow-arrow"><svg viewBox="0 0 14 10" fill="none" stroke="currentColor" stroke-width="1.8" '
                'stroke-linecap="round" stroke-linejoin="round"><path d="M1 5h11"/><path d="m8 2 3.2 3-3.2 3"/></svg></div>'
            )

    questions = [
        "Di mana beban balita stunting terkonsentrasi di 27 kabupaten/kota Jawa Barat?",
        "Daerah mana yang harus diprioritaskan saat prevalensi dan beban absolut digabung?",
        "Bagaimana tren jumlah balita stunting 2015–2024 dan apa maknanya bagi kebijakan?",
        "Determinan apa yang berasosiasi dengan stunting: BBLR, IMD, sanitasi, dan layanan gizi?",
        "Seberapa konsisten kualitas data antar tahun untuk mendukung keputusan berbasis bukti?",
    ]
    questions_html = "".join(
        f'<li><span class="qnum">{index + 1:02d}</span><span>{B.esc(question)}</span></li>'
        for index, question in enumerate(questions)
    )

    refs = [
        'Open Data Jawa Barat, "Jumlah balita stunting berdasarkan kabupaten/kota di Jawa Barat," Pemerintah Provinsi Jawa Barat, Dataset, 2014–2025. [Online]. Available: <a href="https://opendata.jabarprov.go.id/">https://opendata.jabarprov.go.id/</a>',
        'Open Data Jawa Barat, "Persentase balita stunting, BBLR, IMD, ASI eksklusif, sanitasi layak, diare, posyandu aktif, dan tenaga kesehatan gizi kabupaten/kota," Pemerintah Provinsi Jawa Barat, Dataset, 2014–2025. [Online]. Available: <a href="https://opendata.jabarprov.go.id/">https://opendata.jabarprov.go.id/</a>',
        'World Food Programme, Badan Pusat Statistik, and OCHA ROAP, "geoBoundaries gbOpen IDN ADM2 (2020)," CC BY 3.0 IGO. [Online]. Available: <a href="https://www.geoboundaries.org/api/current/gbOpen/IDN/ADM2/">https://www.geoboundaries.org/api/current/gbOpen/IDN/ADM2/</a>',
        'Apache Software Foundation, "Apache ECharts Documentation." [Online]. Available: <a href="https://echarts.apache.org/">https://echarts.apache.org/</a>',
        'Meta Open Source, "React Documentation." [Online]. Available: <a href="https://react.dev/">https://react.dev/</a>',
        'Tailwind Labs, "Tailwind CSS Documentation." [Online]. Available: <a href="https://tailwindcss.com/docs">https://tailwindcss.com/docs</a>',
        'Vite, "Vite Documentation." [Online]. Available: <a href="https://vite.dev/guide/">https://vite.dev/guide/</a>',
        'S. Ramírez, "FastAPI Documentation." [Online]. Available: <a href="https://fastapi.tiangolo.com/">https://fastapi.tiangolo.com/</a>',
        'Supabase Inc., "Supabase Documentation." [Online]. Available: <a href="https://supabase.com/docs">https://supabase.com/docs</a>',
        'Vercel Inc., "Vercel Documentation." [Online]. Available: <a href="https://vercel.com/docs">https://vercel.com/docs</a>',
    ]
    refs_html = "".join(f'<div class="ref"><b>[{index + 1}]</b> {ref}</div>' for index, ref in enumerate(refs))

    html_doc = f"""<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Poster A3 (Alternatif) — Stunting Balita Jawa Barat 2024 | Kelompok 4</title>
<meta name="description" content="Poster A3 alternatif visualisasi data stunting balita Jawa Barat 2024 — Kelompok 4, Mata Kuliah Visualisasi Data.">
<style>{css}</style>
</head>
<body>
<main class="poster" id="poster">

  <!-- HERO -->
  <header class="hero">
    <div class="hero-main">
      <div class="hero-kicker"><span class="tag">Laporan Visualisasi Data</span><span class="sep"></span><span>Kelompok 4 · 2026</span></div>
      <h1 class="hero-title"><span class="accent">Stunting</span> Balita<br>Jawa Barat <span class="year">2024</span></h1>
      <p class="hero-sub">
        <b>{B.fmt_num(B.TOTAL_COUNT)} balita stunting</b> pada {YEAR} · <b>{B.PRIORITY_COUNT} dari 27 daerah prioritas</b> ·
        5 kabupaten/kota menyerap <b>{B.fmt_pct(B.TOP5_SHARE, 1)}</b> beban provinsi.
      </p>
      <div class="hero-meta">
        <div><span>Mata Kuliah</span><b>{B.esc(IDENTITY_COURSE)}</b></div>
        <div><span>Kelompok</span><b>{B.esc(IDENTITY_GROUP)}</b></div>
        <div><span>Dosen Pengampu</span><b>{B.esc(IDENTITY_LECTURER)}</b></div>
      </div>
      <div class="hero-members"><b>Anggota:</b> {B.esc(IDENTITY_MEMBERS)}</div>
    </div>
    <aside class="hero-aside">
      <div class="qr-wrap">{qr_svg}</div>
      <div class="qr-label">Pindai dashboard<b>stunting-jabar.vercel.app</b></div>
    </aside>
  </header>

  <div class="body">

    <!-- KPI -->
    <section class="kpi-row" aria-label="Indikator utama 2024">
      <div class="kpi-card teal">
        <div class="kpi-label">Median prevalensi stunting</div>
        <div class="kpi-value tnum">{B.fmt_pct(B.PREV_MEDIAN)}</div>
        <div class="kpi-meta"><span class="pill">▲ +{B.fmt_num(B.PREV_DELTA, 2)} poin</span> vs 2023 ({B.fmt_pct(B.PREV_MEDIAN_2023)})</div>
      </div>
      <div class="kpi-card amber">
        <div class="kpi-label">Total balita stunting</div>
        <div class="kpi-value tnum">{B.fmt_num(B.TOTAL_COUNT)}<small>balita</small></div>
        <div class="kpi-meta"><span class="pill">▲ +{B.fmt_pct(B.COUNT_DELTA_PCT, 1)}</span> vs 2023 ({B.fmt_num(B.TOTAL_2023)})</div>
      </div>
      <div class="kpi-card crimson">
        <div class="kpi-label">Daerah prioritas provinsi</div>
        <div class="kpi-value tnum">{B.PRIORITY_COUNT}<small>/ 27 kab/kota</small></div>
        <div class="kpi-meta">prevalensi &amp; beban di atas median</div>
      </div>
      <div class="kpi-card coral">
        <div class="kpi-label">Posyandu aktif</div>
        <div class="kpi-value tnum">{B.fmt_num(B.POSYANDU_2024)}<small>unit</small></div>
        <div class="kpi-meta"><span class="pill">▲ +{B.fmt_num(B.POSYANDU_DELTA)} unit</span> vs 2023 ({B.fmt_num(B.POSYANDU_2023)})</div>
      </div>
    </section>

    <!-- LATAR BELAKANG & PERTANYAAN -->
    <section class="info-grid">
      <article class="panel abstract-panel">
        <div class="panel-kicker"><span class="num">01</span> Abstrak / Latar Belakang</div>
        <p class="abstract-text">
          Stunting pada balita adalah masalah gizi kronis yang menurunkan pertumbuhan, kemampuan kognitif, dan produktivitas
          generasi berikutnya. Di Jawa Barat, beban stunting tidak tersebar merata: 27 kabupaten/kota memiliki prevalensi dan
          jumlah balita yang sangat berbeda, sehingga intervensi berbasis rata-rata provinsi berisiko salah sasaran. Proyek ini
          menggabungkan <b>12 dataset resmi Open Data Jawa Barat (2014–2025)</b> dan batas wilayah geoBoundaries menjadi panel
          27 kabupaten/kota untuk mengukur prevalensi, beban absolut, determinan, dan kualitas data secara transparan. Dashboard
          eksploratif dibangun <b>end-to-end</b> dengan Python, snapshot JSON, FastAPI/Supabase, serta React dan ECharts, dilengkapi
          narasi insight dinamis dan filter tahun/wilayah. Hasilnya menunjukkan bahwa <b>{B.fmt_num(B.TOTAL_COUNT)} balita stunting</b>
          pada {YEAR} terkonsentrasi di sedikit daerah, sehingga prioritas kebijakan perlu memadukan prevalensi dan beban absolut.
        </p>
      </article>
      <article class="panel questions-panel">
        <div class="panel-kicker"><span class="num">02</span> Tujuan &amp; Pertanyaan Analitis</div>
        <p class="purpose"><b>Tujuan:</b> memetakan beban stunting antarwilayah dan merumuskan prioritas kebijakan berbasis bukti.</p>
        <ol class="question-list">{questions_html}</ol>
      </article>
    </section>

    <!-- METODOLOGI -->
    <section class="method">
      <div class="method-head">
        <div class="method-title"><span class="num">03</span> Metodologi End-to-End <span class="sub">· Akuisisi → Wrangling → Visualisasi → Deployment</span></div>
        <div class="sector-pill">Sektor: Kesehatan Masyarakat · Gizi &amp; Stunting Balita</div>
      </div>
      <div class="flow">{''.join(flow_html)}</div>
      <div class="method-source">
        <span><b>Sumber data:</b> Open Data Jawa Barat — 12 dataset publik resmi (2014–2025) [1], [2] · Batas wilayah: geoBoundaries gbOpen IDN ADM2 (2020), CC BY 3.0 IGO [3]</span>
        <span class="right">27 kab/kota · panel utama 2019–2024 · 2025 terpisah</span>
      </div>
    </section>

    <!-- HASIL VISUALISASI KUNCI -->
    <section class="charts-section">
      <div class="section-head">
        <div class="section-title"><span class="num">04</span> Hasil Visualisasi Kunci</div>
        <div class="section-note">Data utama {YEAR} · 27 kabupaten/kota · snapshot {B.esc(B.SNAPSHOT_DATE_ID)}</div>
      </div>
      <div class="charts-grid">

        <article class="chart-card accent-teal span7">
          <div class="chart-head">
            <div>
              <div class="chart-kicker">Peta Sebaran · Jumlah Balita {YEAR}</div>
              <h3 class="chart-title">Beban stunting terkonsentrasi di barat &amp; tengah Jawa Barat</h3>
            </div>
            <span class="chart-badge">Choropleth · 27 kab/kota</span>
          </div>
          <div class="chart-body">{map_svg}</div>
          <div class="insight">
            <span class="tag">INSIGHT</span>
            <span>Lima daerah dengan beban terbesar menyumbang <b>{B.fmt_pct(B.TOP5_SHARE, 1)}</b> dari {B.fmt_num(B.TOTAL_COUNT)} balita stunting; <b>{B.esc(top1_name)}</b> tertinggi ({B.fmt_num(B.TOP_COUNT["stuntingCount"])} balita).</span>
          </div>
        </article>

        <article class="chart-card accent-coral span5">
          <div class="chart-head">
            <div>
              <div class="chart-kicker">Peringkat Wilayah · {YEAR}</div>
              <h3 class="chart-title">5 peringkat jumlah balita stunting</h3>
            </div>
            <span class="chart-badge">Top 5 dari 27</span>
          </div>
          <div class="chart-body">{ranking_svg}</div>
          <div class="insight">
            <span class="tag">INSIGHT</span>
            <span><b>{B.esc(top1_name)}</b> dan <b>{B.esc(top2_name)}</b> hampir setara di puncak ({B.fmt_num(B.TOP_COUNT["stuntingCount"])} vs {B.fmt_num(B.SORTED_BY_COUNT[1]["stuntingCount"])} balita), diikuti {B.esc(top3_name)} ({B.fmt_num(B.SORTED_BY_COUNT[2]["stuntingCount"])}).</span>
          </div>
        </article>

        <article class="chart-card accent-amber span5">
          <div class="chart-head">
            <div>
              <div class="chart-kicker">Tren 2015–2024 · Jumlah Balita</div>
              <h3 class="chart-title">Perkembangan jumlah balita stunting</h3>
            </div>
            <span class="chart-badge">Bar + garis</span>
          </div>
          <div class="chart-body">{trend_svg}</div>
          <div class="insight">
            <span class="tag">INSIGHT</span>
            <span>Dari puncak <b>{B.PEAK_TREND[0]} ({B.fmt_num(B.PEAK_TREND[1])})</b> turun ke terendah <b>{B.LOW_TREND[0]} ({B.fmt_num(B.LOW_TREND[1])})</b>, lalu naik <b>+{B.fmt_pct(B.COUNT_DELTA_PCT, 1)}</b> menjadi {B.fmt_num(B.TOTAL_COUNT)} pada 2024.</span>
          </div>
        </article>

        <article class="chart-card accent-crimson span7">
          <div class="chart-head">
            <div>
              <div class="chart-kicker">Prioritas Penanganan · {YEAR}</div>
              <h3 class="chart-title">Prevalensi vs beban absolut: 10 daerah prioritas</h3>
            </div>
            <span class="chart-badge">Median {B.fmt_pct(B.MEDIAN_PREVALENCE)} · {B.fmt_num(B.MEDIAN_COUNT)}</span>
          </div>
          <div class="chart-body">{quadrant_svg}</div>
          <div class="insight">
            <span class="tag">INSIGHT</span>
            <span><b>{B.PRIORITY_COUNT} dari 27 daerah</b> berada di kuadran prioritas; <b>{B.esc(top_prev_name)}</b> prevalensi tertinggi ({B.fmt_pct(B.TOP_PREV["stuntingPrevalence"])}), {B.esc(top1_name)} beban terbesar ({B.fmt_num(B.TOP_COUNT["stuntingCount"])} balita).</span>
          </div>
        </article>

      </div>
    </section>

    <!-- KESIMPULAN & REKOMENDASI -->
    <section class="bottom-grid">
      <article class="takeaways">
        <div class="bottom-kicker"><span class="num">05</span> Kesimpulan · 3 Temuan Utama</div>
        <ol class="bottom-list">
          <li><span class="bullet-num">1</span><span><strong>Beban terkonsentrasi.</strong> Lima daerah menyerap {B.fmt_pct(B.TOP5_SHARE, 1)} dari {B.fmt_num(B.TOTAL_COUNT)} balita stunting; {B.esc(top1_name)} ({B.fmt_num(B.TOP_COUNT["stuntingCount"])}) dan {B.esc(top2_name)} ({B.fmt_num(B.SORTED_BY_COUNT[1]["stuntingCount"])}) tertinggi.</span></li>
          <li><span class="bullet-num">2</span><span><strong>{B.PRIORITY_COUNT} dari 27 daerah prioritas.</strong> Prevalensi dan beban sama-sama di atas median ({B.fmt_pct(B.MEDIAN_PREVALENCE)}; {B.fmt_num(B.MEDIAN_COUNT)} balita); {B.esc(top_prev_name)} prevalensi tertinggi {B.fmt_pct(B.TOP_PREV["stuntingPrevalence"])}.</span></li>
          <li><span class="bullet-num">3</span><span><strong>Rebound 2024 setelah titik terendah 2023.</strong> Total naik +{B.fmt_pct(B.COUNT_DELTA_PCT, 1)} ({B.fmt_num(B.TOTAL_2023)} → {B.fmt_num(B.TOTAL_COUNT)}) dan median {B.fmt_pct(B.PREV_MEDIAN_2023)} → {B.fmt_pct(B.PREV_MEDIAN)}; posyandu aktif bertambah {B.fmt_num(B.POSYANDU_DELTA)} unit menjadi {B.fmt_num(B.POSYANDU_2024)}.</span></li>
        </ol>
      </article>
      <article class="recommend">
        <div class="bottom-kicker"><span class="num">06</span> Rekomendasi Tindak Lanjut</div>
        <ol class="bottom-list">
          <li><span class="bullet-num">1</span><span><strong>Prioritaskan {B.PRIORITY_COUNT} daerah kuadran prioritas</strong> dengan alokasi berbasis beban absolut dan prevalensi, bukan peringkat tunggal.</span></li>
          <li><span class="bullet-num">2</span><span><strong>Fokuskan intervensi gizi</strong> di {top5_names} yang menyerap lebih dari separuh beban provinsi.</span></li>
          <li><span class="bullet-num">3</span><span><strong>Perkuat posyandu dan tenaga gizi</strong> di daerah prioritas, dengan pemantauan kuartalan dan target penurunan beban.</span></li>
          <li><span class="bullet-num">4</span><span><strong>Validasi flag kualitas data</strong> (2025 terpisah, sanitasi/posyandu/BBLR) sebelum menyimpulkan tren jangka panjang.</span></li>
        </ol>
      </article>
    </section>

    <!-- REFERENSI -->
    <section class="refs">
      <div class="refs-head">Referensi &amp; Sumber (IEEE)</div>
      <div class="refs-grid">{refs_html}</div>
    </section>

    <!-- FOOTER -->
    <footer class="footer">
      <div class="footer-brand">
        <div class="footer-mark">S4</div>
        <div>
          <div class="footer-title">Dashboard Stunting Balita Jawa Barat</div>
          <div class="footer-sub">{B.esc(IDENTITY_GROUP)} · Mata Kuliah {B.esc(IDENTITY_COURSE)} · Dosen Pengampu: {B.esc(IDENTITY_LECTURER)}</div>
        </div>
      </div>
      <div class="footer-links">
        <div class="footer-link-row"><span class="lbl">Dashboard</span><a class="primary" href="{APP_URL}">{APP_URL}</a></div>
        <div class="footer-link-row"><span class="lbl">Repositori</span><a href="{REPO_URL}">{REPO_URL}</a></div>
        <div class="footer-note">Snapshot data {B.esc(B.SNAPSHOT_DATE_ID)} · Sumber: Open Data Jawa Barat &amp; geoBoundaries · Data 2024 (27 kab/kota)</div>
      </div>
    </footer>

  </div>
</main>
</body>
</html>
"""

    out_path = OUT_DIR / "index.html"
    out_path.write_text(html_doc, encoding="utf-8")
    print(f"Wrote {out_path} ({len(html_doc.encode('utf-8')) / 1024:.1f} KB)")


if __name__ == "__main__":
    main()
