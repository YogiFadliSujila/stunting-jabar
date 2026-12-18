#!/usr/bin/env python3
"""Generate poster/index.html — poster A3 portrait Dashboard Stunting Balita Jawa Barat.

Sumber data:
  - apps/web/public/data/dashboard.json
  - apps/web/public/geo/jabar-kabkota.geojson
  - apps/web/node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2

Jalankan dari root repo:
  python poster/generate_poster.py

Opsional: `pip install qrcode` untuk QR code vektor (jika tidak tersedia,
poster tetap dibuat tanpa QR).
"""
from __future__ import annotations

import base64
import html
import json
import math
import statistics
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = Path(__file__).resolve().parent
DASH_PATH = ROOT / "apps/web/public/data/dashboard.json"
GEO_PATH = ROOT / "apps/web/public/geo/jabar-kabkota.geojson"
FONT_PATH = ROOT / "apps/web/node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2"
APP_URL = "https://stunting-jabar.vercel.app/"
REPO_URL = "https://github.com/YogiFadliSujila/stunting-jabar"
YEAR = 2024

# Palette dashboard
PAPER = "#f7f3ea"
INK = "#182c2b"
INK_SOFT = "#40504d"
MUTED = "#6d7268"
LINE = "#ddd4c5"
TEAL = "#0f6b66"
AMBER = "#b4731f"
CORAL = "#b84a2f"
CRIMSON = "#8f2430"
SAGE = "#77836b"

QUADRANT_COLORS = {
    "priority": "#8f2430",
    "prevalence": "#d48257",
    "burden": "#b4731f",
    "lower": "#77836b",
}
QUADRANT_LABELS = {
    "priority": "Prioritas",
    "prevalence": "Prevalensi tinggi",
    "burden": "Beban tinggi",
    "lower": "Lebih rendah",
}
MAP_RAMP = ["#efe7d4", "#e5d3ac", "#e3c88e", "#dfa05e", "#c9583d", "#8f2430"]


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
def esc(value: object) -> str:
    return html.escape(str(value), quote=True)


def fmt_num(value: float, decimals: int = 0) -> str:
    raw = f"{value:,.{decimals}f}"
    return raw.replace(",", "_").replace(".", ",").replace("_", ".")


def fmt_pct(value: float, decimals: int = 2) -> str:
    return f"{fmt_num(value, decimals)}%"


def hex_to_rgb(hex_color: str) -> tuple[int, int, int]:
    clean = hex_color.lstrip("#")
    return int(clean[0:2], 16), int(clean[2:4], 16), int(clean[4:6], 16)


def rgb_to_hex(rgb: tuple[float, float, float]) -> str:
    return "#" + "".join(f"{max(0, min(255, round(channel))):02x}" for channel in rgb)


def mix_hex(a: str, b: str, t: float) -> str:
    t = max(0.0, min(1.0, t))
    ca, cb = hex_to_rgb(a), hex_to_rgb(b)
    return rgb_to_hex(tuple(ca[i] + (cb[i] - ca[i]) * t for i in range(3)))


def ramp_color(stops: list[str], t: float) -> str:
    t = max(0.0, min(1.0, t))
    scaled = t * (len(stops) - 1)
    idx = min(int(math.floor(scaled)), len(stops) - 2)
    return mix_hex(stops[idx], stops[idx + 1], scaled - idx)


# ---------------------------------------------------------------------------
# Load data
# ---------------------------------------------------------------------------
DASH = json.loads(DASH_PATH.read_text(encoding="utf-8"))
GEO = json.loads(GEO_PATH.read_text(encoding="utf-8"))
IDENTITY = DASH["meta"]["identity"]
IDENTITY_GROUP = IDENTITY["group"]
IDENTITY_COURSE = IDENTITY["course"]
IDENTITY_MEMBERS = " · ".join(IDENTITY["members"])
IDENTITY_LECTURER = IDENTITY["lecturer"]

REGION_BY_CODE = {region["code"]: region for region in DASH["regions"]}
PROVINCE_BY_YEAR = {row["year"]: row for row in DASH["province"]}
RECORDS_2024 = [
    record
    for record in DASH["records"]
    if record["year"] == YEAR and record["stuntingPrevalence"] is not None and record["stuntingCount"] is not None
]
assert len(RECORDS_2024) == 27, "Poster mengharapkan 27 kab/kota dengan data 2024 lengkap"

MEDIAN_PREVALENCE = statistics.median(record["stuntingPrevalence"] for record in RECORDS_2024)
MEDIAN_COUNT = statistics.median(record["stuntingCount"] for record in RECORDS_2024)
PROV_2024 = PROVINCE_BY_YEAR[YEAR]
PROV_2023 = PROVINCE_BY_YEAR[YEAR - 1]

TOTAL_COUNT = PROV_2024["totalCount"]
PREV_MEDIAN = PROV_2024["medianPrevalence"]
POSYANDU_2024 = PROV_2024["posyanduAktif"]
POSYANDU_2023 = PROV_2023["posyanduAktif"]
TOTAL_2023 = PROV_2023["totalCount"]
PREV_MEDIAN_2023 = PROV_2023["medianPrevalence"]

COUNT_DELTA_PCT = (TOTAL_COUNT - TOTAL_2023) / TOTAL_2023 * 100
PREV_DELTA = PREV_MEDIAN - PREV_MEDIAN_2023
POSYANDU_DELTA = POSYANDU_2024 - POSYANDU_2023

SORTED_BY_COUNT = sorted(RECORDS_2024, key=lambda r: r["stuntingCount"], reverse=True)
SORTED_BY_PREV = sorted(RECORDS_2024, key=lambda r: r["stuntingPrevalence"], reverse=True)
TOP5 = SORTED_BY_COUNT[:5]
TOP5_SUM = sum(record["stuntingCount"] for record in TOP5)
TOP5_SHARE = TOP5_SUM / TOTAL_COUNT * 100
TOP_COUNT = SORTED_BY_COUNT[0]
TOP_PREV = SORTED_BY_PREV[0]


def quadrant_of(record: dict) -> str:
    high_prev = record["stuntingPrevalence"] > MEDIAN_PREVALENCE
    high_count = record["stuntingCount"] > MEDIAN_COUNT
    if high_prev and high_count:
        return "priority"
    if high_prev:
        return "prevalence"
    if high_count:
        return "burden"
    return "lower"


for rec in RECORDS_2024:
    rec["_quadrant"] = quadrant_of(rec)

PRIORITIES = [record for record in RECORDS_2024 if record["_quadrant"] == "priority"]
PRIORITY_COUNT = len(PRIORITIES)

TREND = [(row["year"], row["totalCount"]) for row in DASH["province"] if 2015 <= row["year"] <= 2024]
PEAK_TREND = max(TREND, key=lambda pair: pair[1])
LOW_TREND = min(TREND, key=lambda pair: pair[1])
FLAG_TOTAL = sum(flag.get("count", 0) for flag in DASH["quality"]["flags"])
SNAPSHOT_DATE = DASH["meta"]["generatedAt"][:10]
MONTHS_ID = {
    "01": "Januari",
    "02": "Februari",
    "03": "Maret",
    "04": "April",
    "05": "Mei",
    "06": "Juni",
    "07": "Juli",
    "08": "Agustus",
    "09": "September",
    "10": "Oktober",
    "11": "November",
    "12": "Desember",
}
SNAPSHOT_DATE_ID = f"{int(SNAPSHOT_DATE[8:10])} {MONTHS_ID[SNAPSHOT_DATE[5:7]]} {SNAPSHOT_DATE[0:4]}"


# ---------------------------------------------------------------------------
# SVG: peta sebaran jumlah balita
# ---------------------------------------------------------------------------
def _geometry_points(geometry: dict):
    if geometry["type"] == "Polygon":
        polygons = [geometry["coordinates"]]
    else:
        polygons = geometry["coordinates"]
    for polygon in polygons:
        for ring in polygon:
            for lon, lat in ring:
                yield lon, lat


def _geometry_rings(geometry: dict):
    if geometry["type"] == "Polygon":
        polygons = [geometry["coordinates"]]
    else:
        polygons = geometry["coordinates"]
    for polygon in polygons:
        for ring in polygon:
            yield ring


def build_map_svg() -> str:
    width, height = 575, 300
    box_x, box_y, box_w, box_h = 4, 10, 326, 284

    all_points = [point for feature in GEO["features"] for point in _geometry_points(feature["geometry"])]
    min_lon = min(lon for lon, _ in all_points)
    max_lon = max(lon for lon, _ in all_points)
    min_lat = min(lat for _, lat in all_points)
    max_lat = max(lat for _, lat in all_points)
    lat0 = math.radians((min_lat + max_lat) / 2)
    lon_scale = math.cos(lat0)

    raw = [((lon * lon_scale), -lat) for lon, lat in all_points]
    min_rx = min(x for x, _ in raw)
    max_rx = max(x for x, _ in raw)
    min_ry = min(y for _, y in raw)
    max_ry = max(y for _, y in raw)
    scale = min(box_w / (max_rx - min_rx), box_h / (max_ry - min_ry))
    offset_x = box_x + (box_w - (max_rx - min_rx) * scale) / 2
    offset_y = box_y + (box_h - (max_ry - min_ry) * scale) / 2

    def project(lon: float, lat: float) -> tuple[float, float]:
        return (
            offset_x + (lon * lon_scale - min_rx) * scale,
            offset_y + (-lat - min_ry) * scale,
        )

    record_by_code = {record["code"]: record for record in RECORDS_2024}
    max_count = max(record["stuntingCount"] for record in RECORDS_2024)
    scale_max = 22000.0
    top_codes = {TOP_COUNT["code"], SORTED_BY_COUNT[1]["code"], TOP_PREV["code"]}

    features = []
    for feature in GEO["features"]:
        code = feature["properties"]["code"]
        record = record_by_code.get(code)
        if not record:
            continue
        features.append((record["stuntingCount"], code, feature))
    features.sort(key=lambda item: item[0])

    paths = []
    for count, code, feature in features:
        parts = []
        for ring in _geometry_rings(feature["geometry"]):
            coords = [project(lon, lat) for lon, lat in ring]
            if not coords:
                continue
            seg = "M" + " L".join(f"{x:.1f},{y:.1f}" for x, y in coords) + " Z"
            parts.append(seg)
        fill = ramp_color(MAP_RAMP, count / scale_max)
        is_top = code in top_codes
        stroke = INK if is_top else "#fffdf8"
        stroke_width = 1.05 if is_top else 0.65
        record = record_by_code[code]
        region = REGION_BY_CODE[code]
        paths.append(
            f'<path d="{" ".join(parts)}" fill="{fill}" stroke="{stroke}" stroke-width="{stroke_width}" '
            f'stroke-linejoin="round" fill-rule="evenodd">'
            f'<title>{esc(region["shortName"])}: {fmt_num(record["stuntingCount"])} balita stunting '
            f'({fmt_pct(record["stuntingPrevalence"])})</title></path>'
        )

    # Callouts: #1 & #2 beban terbesar + prevalensi tertinggi (Kota Tasikmalaya).
    callout_items = [
        {
            "code": TOP_COUNT["code"],
            "kicker": "BEBAN TERBESAR · #1",
            "value": fmt_num(TOP_COUNT["stuntingCount"]),
            "value_suffix": "balita",
            "sub": f'Prevalensi {fmt_pct(TOP_COUNT["stuntingPrevalence"])}',
            "accent": ramp_color(MAP_RAMP, TOP_COUNT["stuntingCount"] / scale_max),
        },
        {
            "code": SORTED_BY_COUNT[1]["code"],
            "kicker": "BEBAN TERBESAR · #2",
            "value": fmt_num(SORTED_BY_COUNT[1]["stuntingCount"]),
            "value_suffix": "balita",
            "sub": f'Prevalensi {fmt_pct(SORTED_BY_COUNT[1]["stuntingPrevalence"])}',
            "accent": ramp_color(MAP_RAMP, SORTED_BY_COUNT[1]["stuntingCount"] / scale_max),
        },
        {
            "code": TOP_PREV["code"],
            "kicker": "PREVALENSI TERTINGGI",
            "value": fmt_pct(TOP_PREV["stuntingPrevalence"]),
            "value_suffix": "",
            "sub": f'{fmt_num(TOP_PREV["stuntingCount"])} balita · prioritas',
            "accent": CRIMSON,
        },
    ]

    callout_svg = []
    callout_x, callout_w, callout_h = 344, 224, 58
    for index, item in enumerate(callout_items):
        region = REGION_BY_CODE[item["code"]]
        record = record_by_code[item["code"]]
        anchor_x, anchor_y = project(region["centroid"][0], region["centroid"][1])
        cy = 16 + index * 73
        mid_y = cy + callout_h / 2
        control_x = callout_x - 18
        callout_svg.append(
            f'<path d="M{callout_x},{mid_y:.1f} C{control_x},{mid_y:.1f} {control_x},{anchor_y:.1f} {anchor_x + 4.5:.1f},{anchor_y:.1f}" '
            f'fill="none" stroke="#8d8475" stroke-width="0.9" stroke-dasharray="2.8 2.8" opacity="0.82"/>'
            f'<circle cx="{anchor_x:.1f}" cy="{anchor_y:.1f}" r="3" fill="#fffdf8" stroke="{INK}" stroke-width="1.25"/>'
            f'<rect x="{callout_x}" y="{cy}" width="{callout_w}" height="{callout_h}" rx="9" fill="#fffdf8" '
            f'stroke="#ddd4c5" stroke-width="0.95"/>'
            f'<rect x="{callout_x}" y="{cy}" width="3.8" height="{callout_h}" rx="1.9" fill="{item["accent"]}"/>'
            f'<text x="{callout_x + 12}" y="{cy + 13.5}" font-size="6.4" font-weight="800" letter-spacing="0.09em" '
            f'fill="{item["accent"]}">{esc(item["kicker"])}</text>'
            f'<text x="{callout_x + 12}" y="{cy + 31}" font-size="10.1" font-weight="700" fill="{INK}">'
            f'{esc(region["shortName"])}</text>'
            f'<text x="{callout_x + callout_w - 10}" y="{cy + 32}" text-anchor="end" font-size="15.2" font-weight="800" '
            f'fill="{item["accent"]}">{esc(item["value"])}'
            + (
                f'<tspan font-size="7" font-weight="600" fill="{MUTED}"> {esc(item["value_suffix"])}</tspan>'
                if item["value_suffix"]
                else ""
            )
            + "</text>"
            f'<text x="{callout_x + 12}" y="{cy + 45}" font-size="7.3" fill="{MUTED}">{esc(item["sub"])}</text>'
        )

    gradient_stops = "".join(
        f'<stop offset="{index / (len(MAP_RAMP) - 1):.2f}" stop-color="{color}"/>'
        for index, color in enumerate(MAP_RAMP)
    )
    legend_x, legend_y, legend_w = 344, 252, 202
    legend_ticks = [(0, "0"), (0.25, "5 rb"), (0.5, "10 rb"), (0.75, "15 rb"), (1.0, "20 rb")]
    legend_svg = [
        f'<defs><linearGradient id="mapLegendGrad" x1="0" x2="1" y1="0" y2="0">{gradient_stops}</linearGradient></defs>',
        f'<text x="{legend_x}" y="{legend_y - 7}" font-size="6.8" font-weight="800" letter-spacing="0.08em" fill="{MUTED}">'
        f"JUMLAH BALITA STUNTING {YEAR}</text>",
        f'<rect x="{legend_x}" y="{legend_y}" width="{legend_w}" height="8" rx="4" fill="url(#mapLegendGrad)"/>',
    ]
    for t, label in legend_ticks:
        tx = legend_x + legend_w * t
        anchor = "start" if t == 0 else "end" if t == 1 else "middle"
        legend_svg.append(
            f'<text x="{tx:.1f}" y="{legend_y + 19}" text-anchor="{anchor}" font-size="6.9" fill="{MUTED}">{label}</text>'
        )

    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" role="img" '
        f'aria-label="Peta sebaran jumlah balita stunting Jawa Barat {YEAR}">'
        + "".join(paths)
        + "".join(callout_svg)
        + "".join(legend_svg)
        + "</svg>"
    )


# ---------------------------------------------------------------------------
# SVG: 5 peringkat jumlah balita
# ---------------------------------------------------------------------------
def build_ranking_svg() -> str:
    width, height = 400, 290
    left, right, top, bottom = 102, 54, 18, 36
    plot_w = width - left - right
    plot_h = height - top - bottom
    max_value = TOP5[0]["stuntingCount"]
    row_h = plot_h / len(TOP5)
    bar_h = 23

    parts = []
    # gridlines 0, 10rb, 20rb
    for tick in (0, 10000, 20000):
        x = left + plot_w * (tick / max_value)
        if tick > 0:
            parts.append(
                f'<line x1="{x:.1f}" y1="{top}" x2="{x:.1f}" y2="{top + plot_h}" stroke="#ebe4d8" stroke-width="0.9"/>'
            )
        parts.append(
            f'<text x="{x:.1f}" y="{top + plot_h + 15}" text-anchor="middle" font-size="7.1" fill="{MUTED}">'
            f'{"0" if tick == 0 else f"{fmt_num(tick / 1000, 0)} rb"}</text>'
        )
    parts.append(
        f'<line x1="{left}" y1="{top}" x2="{left}" y2="{top + plot_h}" stroke="#cfc5b4" stroke-width="1.1"/>'
    )

    for index, record in enumerate(TOP5):
        region = REGION_BY_CODE[record["code"]]
        cy = top + index * row_h + row_h / 2
        bar_y = cy - bar_h / 2
        bar_w = plot_w * (record["stuntingCount"] / max_value)
        rank_color = CRIMSON if index == 0 else "#8e8a7d"
        parts.append(
            f'<rect x="{left}" y="{bar_y:.1f}" width="{plot_w:.1f}" height="{bar_h}" rx="4.5" fill="#f2ece1"/>'
            f'<rect x="{left}" y="{bar_y:.1f}" width="{bar_w:.1f}" height="{bar_h}" rx="4.5" fill="{TEAL}"/>'
            f'<text x="4" y="{cy + 3:.1f}" font-size="8" font-weight="800" fill="{rank_color}">{index + 1:02d}</text>'
            f'<text x="17" y="{cy + 3.2:.1f}" font-size="9.35" font-weight="600" fill="{INK}">{esc(region["shortName"])}</text>'
            f'<text x="{left + bar_w + 6:.1f}" y="{cy + 3.8:.1f}" font-size="10.8" font-weight="800" fill="{INK}">'
            f'{fmt_num(record["stuntingCount"])}</text>'
        )
    parts.append(
        f'<text x="{left}" y="{height - 6}" font-size="7.1" fill="{MUTED}">'
        f"Jumlah balita stunting {YEAR} · {PRIORITY_COUNT} dari 27 daerah berstatus prioritas</text>"
    )
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" role="img" '
        f'aria-label="Lima peringkat jumlah balita stunting {YEAR}">' + "".join(parts) + "</svg>"
    )


# ---------------------------------------------------------------------------
# SVG: kuadran prioritas penanganan
# ---------------------------------------------------------------------------
def build_quadrant_svg() -> str:
    width, height = 490, 276
    left, right, top, bottom = 52, 14, 31, 38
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

    # legend 4 kuadran di atas plot
    legend_items = [(QUADRANT_LABELS[key], QUADRANT_COLORS[key]) for key in ("priority", "prevalence", "burden", "lower")]
    legend_x = left
    for label, color in legend_items:
        parts.append(
            f'<circle cx="{legend_x + 3.5:.1f}" cy="10.5" r="3.5" fill="{color}"/>'
            f'<text x="{legend_x + 11:.1f}" y="13.1" font-size="7.2" font-weight="600" fill="{INK_SOFT}">{esc(label)}</text>'
        )
        legend_x += 11 + len(label) * 3.86 + 14
    parts.append(
        f'<text x="{width - right}" y="13.1" text-anchor="end" font-size="6.7" fill="{MUTED}">'
        f"putus-putus = median provinsi</text>"
    )

    # grid + ticks
    for tick in (0, 5, 10, 15, 20):
        x = x_pos(tick)
        if tick > 0:
            parts.append(
                f'<line x1="{x:.1f}" y1="{top}" x2="{x:.1f}" y2="{top + plot_h}" stroke="#e9e2d6" stroke-width="0.85" stroke-dasharray="2.8 3.2"/>'
            )
        parts.append(
            f'<text x="{x:.1f}" y="{top + plot_h + 14}" text-anchor="middle" font-size="7.1" fill="{MUTED}">{tick}%</text>'
        )
    for tick, label in ((500, "500"), (1000, "1 rb"), (2000, "2 rb"), (5000, "5 rb"), (10000, "10 rb"), (20000, "20 rb")):
        y = y_pos(tick)
        parts.append(
            f'<line x1="{left}" y1="{y:.1f}" x2="{left + plot_w}" y2="{y:.1f}" stroke="#e9e2d6" stroke-width="0.85" stroke-dasharray="2.8 3.2"/>'
            f'<text x="{left - 6}" y="{y + 2.4:.1f}" text-anchor="end" font-size="7.1" fill="{MUTED}">{label}</text>'
        )
    parts.append(
        f'<line x1="{left}" y1="{top + plot_h}" x2="{left + plot_w}" y2="{top + plot_h}" stroke="#cfc5b4" stroke-width="1"/>'
    )
    parts.append(
        f'<text x="{left + plot_w / 2:.1f}" y="{height - 4}" text-anchor="middle" font-size="7.4" font-weight="600" '
        f'fill="{INK_SOFT}">Prevalensi balita stunting {YEAR} (%)</text>'
    )
    parts.append(
        f'<text x="11" y="{top + plot_h / 2:.1f}" text-anchor="middle" font-size="7.4" font-weight="600" fill="{INK_SOFT}" '
        f'transform="rotate(-90 11 {top + plot_h / 2:.1f})">Jumlah balita stunting (skala log)</text>'
    )

    # median lines
    med_x, med_y = x_pos(MEDIAN_PREVALENCE), y_pos(MEDIAN_COUNT)
    parts.append(
        f'<line x1="{med_x:.1f}" y1="{top}" x2="{med_x:.1f}" y2="{top + plot_h}" stroke="#6d7268" stroke-width="1" stroke-dasharray="3.5 3.5"/>'
        f'<line x1="{left}" y1="{med_y:.1f}" x2="{left + plot_w}" y2="{med_y:.1f}" stroke="#6d7268" stroke-width="1" stroke-dasharray="3.5 3.5"/>'
    )

    # points
    points_by_code: dict[str, tuple[float, float]] = {}
    sorted_points = sorted(RECORDS_2024, key=lambda r: 0 if r["_quadrant"] == "priority" else 1)
    for record in sorted_points:
        region = REGION_BY_CODE[record["code"]]
        px, py = x_pos(record["stuntingPrevalence"]), y_pos(record["stuntingCount"])
        points_by_code[record["code"]] = (px, py)
        quadrant = record["_quadrant"]
        radius = 5.2 if quadrant == "priority" else 4
        parts.append(
            f'<circle cx="{px:.1f}" cy="{py:.1f}" r="{radius}" fill="{QUADRANT_COLORS[quadrant]}" '
            f'stroke="#fffdf8" stroke-width="1">'
            f'<title>{esc(region["shortName"])}: {fmt_pct(record["stuntingPrevalence"])} · '
            f'{fmt_num(record["stuntingCount"])} balita · {QUADRANT_LABELS[quadrant]}</title></circle>'
        )

    # label 4 titik kunci dengan leader line tipis
    label_specs = [
        (TOP_COUNT["code"], 0, -12.5, "middle"),
        (SORTED_BY_COUNT[1]["code"], -10, -11.5, "end"),
        (SORTED_BY_COUNT[2]["code"], -10, 14.5, "end"),
        (TOP_PREV["code"], 10, 4, "start"),
    ]
    for code, dx, dy, anchor in label_specs:
        if code not in points_by_code:
            continue
        px, py = points_by_code[code]
        region = REGION_BY_CODE[code]
        tx, ty = px + dx, py + dy
        # garis penghubung hanya jika label cukup jauh
        line_end_x = tx + (3 if anchor == "start" else -3 if anchor == "end" else 0)
        line_end_y = ty - 2.5
        parts.append(
            f'<line x1="{px:.1f}" y1="{py:.1f}" x2="{line_end_x:.1f}" y2="{line_end_y:.1f}" '
            f'stroke="{MUTED}" stroke-width="0.7" opacity="0.8"/>'
        )
        parts.append(
            f'<text x="{tx:.1f}" y="{ty:.1f}" text-anchor="{anchor}" font-size="7.4" font-weight="700" '
            f'fill="{INK}">{esc(region["shortName"])}</text>'
        )

    # label median kecil di garis
    parts.append(
        f'<text x="{med_x + 4:.1f}" y="{top + 10}" font-size="6.7" font-weight="600" fill="{INK_SOFT}">'
        f"{fmt_pct(MEDIAN_PREVALENCE)}</text>"
        f'<text x="{left + plot_w - 2}" y="{med_y - 4:.1f}" text-anchor="end" font-size="6.7" font-weight="600" '
        f'fill="{INK_SOFT}">{fmt_num(MEDIAN_COUNT)}</text>'
    )

    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" role="img" '
        f'aria-label="Kuadran prioritas penanganan stunting {YEAR}">' + "".join(parts) + "</svg>"
    )


# ---------------------------------------------------------------------------
# SVG: perkembangan jumlah balita (bar + garis, warna batang seragam)
# ---------------------------------------------------------------------------
def _rounded_top_bar(x: float, y: float, w: float, h: float, r: float = 3.0) -> str:
    r = min(r, w / 2, max(h, 0.01))
    return (
        f"M{x:.1f},{y + h:.1f} L{x:.1f},{y + r:.1f} Q{x:.1f},{y:.1f} {x + r:.1f},{y:.1f} "
        f"L{x + w - r:.1f},{y:.1f} Q{x + w:.1f},{y:.1f} {x + w:.1f},{y + r:.1f} L{x + w:.1f},{y + h:.1f} Z"
    )


def build_trend_svg() -> str:
    width, height = 490, 276
    left, right, top, bottom = 50, 14, 36, 32
    plot_w = width - left - right
    plot_h = height - top - bottom
    y_max = 400000
    band = plot_w / len(TREND)

    def x_center(index: int) -> float:
        return left + index * band + band / 2

    def y_pos(value: float) -> float:
        return top + (1 - value / y_max) * plot_h

    parts: list[str] = []
    # legend atas kanan
    parts.append(
        f'<rect x="276" y="8" width="8" height="8" rx="1.4" fill="{TEAL}"/>'
        f'<text x="288" y="15.2" font-size="7.1" font-weight="600" fill="{INK_SOFT}">Jumlah balita (batang)</text>'
        f'<line x1="381" y1="12" x2="398" y2="12" stroke="{CRIMSON}" stroke-width="2.2"/>'
        f'<circle cx="389.5" cy="12" r="2.5" fill="#fffdf8" stroke="{CRIMSON}" stroke-width="1.3"/>'
        f'<text x="403" y="15.2" font-size="7.1" font-weight="600" fill="{INK_SOFT}">Tren total (garis)</text>'
    )

    # grid + y ticks
    for tick in (0, 100000, 200000, 300000, 400000):
        y = y_pos(tick)
        if tick > 0:
            parts.append(
                f'<line x1="{left}" y1="{y:.1f}" x2="{left + plot_w}" y2="{y:.1f}" stroke="#e9e2d6" stroke-width="0.85" stroke-dasharray="2.8 3.2"/>'
            )
        label = "0" if tick == 0 else f"{fmt_num(tick / 1000, 0)} rb"
        parts.append(
            f'<text x="{left - 6}" y="{y + 2.4:.1f}" text-anchor="end" font-size="7.1" fill="{MUTED}">{label}</text>'
        )
    parts.append(
        f'<line x1="{left}" y1="{top + plot_h}" x2="{left + plot_w}" y2="{top + plot_h}" stroke="#cfc5b4" stroke-width="1"/>'
    )

    # highlight kolom 2024
    selected_index = [year for year, _ in TREND].index(YEAR)
    sel_x = left + selected_index * band
    parts.append(
        f'<rect x="{sel_x:.1f}" y="{top}" width="{band:.1f}" height="{plot_h}" fill="{AMBER}" opacity="0.08"/>'
    )

    # bars — semua satu warna teal
    bar_w = 26
    for index, (year, total) in enumerate(TREND):
        bx = x_center(index) - bar_w / 2
        by = y_pos(total)
        bh = top + plot_h - by
        parts.append(
            f'<path d="{_rounded_top_bar(bx, by, bar_w, bh)}" fill="{TEAL}">'
            f'<title>{year}: {fmt_num(total)} balita stunting</title></path>'
        )

    # line trend 2015–2024
    points = [(x_center(index), y_pos(total)) for index, (_, total) in enumerate(TREND)]
    solid_pts = " ".join(f"{x:.1f},{y:.1f}" for x, y in points)
    parts.append(
        f'<polyline points="{solid_pts}" fill="none" stroke="{CRIMSON}" stroke-width="2.5" '
        f'stroke-linejoin="round" stroke-linecap="round"/>'
    )
    for index, (px, py) in enumerate(points):
        if index == selected_index:
            continue
        parts.append(
            f'<circle cx="{px:.1f}" cy="{py:.1f}" r="2.5" fill="#fffdf8" stroke="{CRIMSON}" stroke-width="1.45"/>'
        )
    sel_px, sel_py = points[selected_index]
    parts.append(
        f'<circle cx="{sel_px:.1f}" cy="{sel_py:.1f}" r="4.9" fill="{CRIMSON}" stroke="#fffdf8" stroke-width="1.7"/>'
    )

    # x labels
    for index, (year, _) in enumerate(TREND):
        weight = "800" if year == YEAR else "500"
        fill = INK if year == YEAR else MUTED
        parts.append(
            f'<text x="{x_center(index):.1f}" y="{top + plot_h + 15}" text-anchor="middle" font-size="7.15" '
            f'font-weight="{weight}" fill="{fill}">{year}</text>'
        )

    # label puncak dan callout 2024
    peak_index = [year for year, _ in TREND].index(PEAK_TREND[0])
    peak_px, peak_py = points[peak_index]
    parts.append(
        f'<text x="{peak_px:.1f}" y="{peak_py - 8:.1f}" text-anchor="middle" font-size="7.1" '
        f'font-weight="600" fill="{INK_SOFT}">{fmt_num(PEAK_TREND[1])}</text>'
    )
    pill_w, pill_h = 48, 16
    pill_x = sel_px - pill_w / 2
    pill_y = sel_py - 30
    parts.append(
        f'<line x1="{sel_px:.1f}" y1="{pill_y + pill_h}" x2="{sel_px:.1f}" y2="{sel_py - 6:.1f}" stroke="{CRIMSON}" stroke-width="0.9"/>'
        f'<rect x="{pill_x:.1f}" y="{pill_y:.1f}" width="{pill_w}" height="{pill_h}" rx="4.5" fill="{CRIMSON}"/>'
        f'<text x="{sel_px:.1f}" y="{pill_y + 11:.1f}" text-anchor="middle" font-size="8.1" font-weight="800" fill="#fffdf8">'
        f"{fmt_num(TOTAL_COUNT)}</text>"
    )
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" role="img" '
        f'aria-label="Perkembangan jumlah balita stunting 2015 sampai 2024">' + "".join(parts) + "</svg>"
    )


# ---------------------------------------------------------------------------
# QR code
# ---------------------------------------------------------------------------
def build_qr_svg(url: str) -> str:
    try:
        import qrcode  # type: ignore

        qr = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_M, border=2, box_size=1)
        qr.add_data(url)
        qr.make(fit=True)
        matrix = qr.get_matrix()
        size = len(matrix)
        segments = []
        for y, row in enumerate(matrix):
            for x, cell in enumerate(row):
                if cell:
                    segments.append(f"M{x},{y}h1v1h-1z")
        return (
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}" shape-rendering="crispEdges" '
            f'aria-label="QR code {esc(url)}">'
            f'<rect width="{size}" height="{size}" fill="#fffdf8"/>'
            f'<path d="{"".join(segments)}" fill="{INK}"/></svg>'
        )
    except Exception:
        return '<div style="font-size:7px;color:#6d7268;text-align:center">QR tidak tersedia</div>'


# ---------------------------------------------------------------------------
# Icons (stroke 1.7, 24x24 viewBox)
# ---------------------------------------------------------------------------
ICONS = {
    "database": '<path d="M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3Z"/><path d="M4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6"/><path d="M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/>',
    "filter": '<path d="M4 5h16l-6 7.2V19l-4 1v-7.8L4 5Z"/>',
    "chart": '<path d="M4 20V4"/><path d="M4 20h16"/><path d="m7 15 4-4 3 2.5L19 8"/><path d="M15 8h4v4"/>',
    "layout": '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18"/><path d="M9 9v11"/>',
    "cloud": '<path d="M7 18a4 4 0 0 1-.6-7.95A5.5 5.5 0 0 1 17 9.5a3.75 3.75 0 0 1 1 7.4"/> <path d="M12 12v7"/><path d="m9 16 3-3 3 3"/>',
}


def icon_svg(name: str) -> str:
    return (
        '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.9" '
        f'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{ICONS[name]}</svg>'
    )


# ---------------------------------------------------------------------------
# Font embed
# ---------------------------------------------------------------------------
def font_css() -> str:
    if not FONT_PATH.exists():
        return ""
    encoded = base64.b64encode(FONT_PATH.read_bytes()).decode("ascii")
    return (
        "@font-face{font-family:'Inter Poster';font-style:normal;font-weight:100 900;font-display:block;"
        f"src:url(data:font/woff2;base64,{encoded}) format('woff2');}}"
    )


# ---------------------------------------------------------------------------
# Static CSS
# ---------------------------------------------------------------------------
CSS = r"""
@page { size: A3 portrait; margin: 0; }
* { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
html, body { margin: 0; padding: 0; }
body {
  background: #d7cfc0;
  color: #182c2b;
  font-family: 'Inter Poster', 'Inter', 'Segoe UI', system-ui, -apple-system, sans-serif;
  -webkit-font-smoothing: antialiased;
  text-rendering: geometricPrecision;
}
a { color: inherit; }
.poster {
  position: relative;
  width: 1122px;
  height: 1587px;
  margin: 24px auto;
  padding: 24px 38px 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  background-color: #f7f3ea;
  background-image:
    radial-gradient(circle at 93% 4%, rgba(15, 107, 102, .10), transparent 25rem),
    radial-gradient(circle at 4% 96%, rgba(184, 74, 47, .08), transparent 23rem),
    linear-gradient(rgba(24, 44, 43, .042) 1px, transparent 1px),
    linear-gradient(90deg, rgba(24, 44, 43, .042) 1px, transparent 1px);
  background-size: 100% 100%, 100% 100%, 21px 21px, 21px 21px;
  box-shadow: 0 24px 70px rgba(24, 44, 43, .30);
}
.tnum { font-variant-numeric: tabular-nums lining-nums; }
svg text { font-family: 'Inter Poster', 'Inter', 'Segoe UI', system-ui, sans-serif; }

/* Header */
.header { flex: none; display: grid; grid-template-columns: 1fr 118px; gap: 20px; align-items: start; margin-bottom: 10px; }
.eyebrow { display: flex; align-items: center; gap: 7px; font-size: 8.3px; font-weight: 800; letter-spacing: .16em; color: #0f6b66; text-transform: uppercase; }
.eyebrow::before { content: ''; width: 19px; height: 2.5px; background: #b84a2f; border-radius: 2px; display: inline-block; }
h1.poster-title { margin: 5px 0 7px; font-size: 45px; line-height: .93; letter-spacing: -.035em; font-weight: 800; color: #182c2b; text-transform: uppercase; }
h1.poster-title .line { display: block; }
h1.poster-title .hl { color: #8f2430; }
.subtitle { margin: 0; max-width: 880px; font-size: 11.4px; line-height: 1.35; color: #40504d; font-weight: 500; }
.subtitle b { color: #182c2b; font-weight: 700; }
.identity { margin-top: 5px; display: flex; flex-wrap: wrap; align-items: center; gap: 3px 9px; font-size: 8.7px; color: #40504d; }
.identity .sep { width: 3px; height: 3px; border-radius: 50%; background: #b4731f; display: inline-block; }
.identity strong { color: #182c2b; font-weight: 700; }
.qr-block { display: flex; flex-direction: column; align-items: center; gap: 4px; padding-top: 1px; }
.qr-card { width: 103px; height: 103px; padding: 4px; background: #fffdf8; border: 1px solid #ddd4c5; border-radius: 9px; box-shadow: 0 2px 5px rgba(24, 44, 43, .07); }
.qr-card svg { display: block; width: 100%; height: 100%; }
.qr-caption { text-align: center; font-size: 6.2px; line-height: 1.25; letter-spacing: .10em; text-transform: uppercase; font-weight: 800; color: #6d7268; }
.qr-caption strong { display: block; margin-top: 1px; font-size: 7.2px; letter-spacing: 0; text-transform: none; color: #0f6b66; }

/* KPI */
.kpi-row { flex: none; display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 10px; }
.kpi-card { position: relative; overflow: hidden; min-height: 75px; border-radius: 10px; padding: 9px 12px 8px; color: #fffdf8; display: flex; flex-direction: column; justify-content: space-between; background: linear-gradient(135deg, #0c5e5a 0%, #0f6b66 58%, #177a74 100%); box-shadow: 0 2px 4px rgba(24, 44, 43, .12); }
.kpi-card::after { content: ''; position: absolute; right: -22px; top: -28px; width: 86px; height: 86px; border-radius: 50%; border: 12px solid rgba(255, 255, 255, .065); }
.kpi-card.dark { background: linear-gradient(135deg, #162b2a 0%, #1d3a37 60%, #28504b 100%); }
.kpi-card.accent { background: linear-gradient(135deg, #7a1e28 0%, #982b32 56%, #b53d32 100%); }
.kpi-label { font-size: 7.5px; font-weight: 800; letter-spacing: .105em; text-transform: uppercase; color: rgba(255, 248, 238, .78); }
.kpi-value { display: flex; align-items: baseline; gap: 4px; font-size: 27px; line-height: 1; font-weight: 800; letter-spacing: -.025em; }
.kpi-value small { font-size: 9.6px; font-weight: 600; letter-spacing: 0; opacity: .88; }
.kpi-meta { display: flex; align-items: center; gap: 4px; font-size: 7.8px; font-weight: 600; color: rgba(255, 248, 238, .88); white-space: nowrap; }
.kpi-meta .up { color: #f3c88e; font-size: 6.2px; }
.kpi-meta .flat { color: #f3c88e; }

/* Info grid */
.info-grid { flex: none; display: grid; grid-template-columns: 1.08fr .92fr; gap: 11px; margin-bottom: 9px; }
.panel { border-radius: 11px; padding: 8px 12px 9px; background: rgba(255, 253, 248, .82); border: 1px solid #e0d7c7; }
.panel-kicker { display: flex; align-items: center; gap: 6px; margin-bottom: 4px; font-size: 7.3px; font-weight: 800; letter-spacing: .12em; text-transform: uppercase; color: #0f6b66; }
.panel-kicker .num { padding: 1px 4px; border-radius: 4px; background: #0f6b66; color: #fffdf8; font-size: 6.2px; letter-spacing: .04em; }
.panel-kicker .sub { color: #8a7f6d; font-weight: 700; letter-spacing: .09em; }
.abstract-text { margin: 0; font-size: 9.2px; line-height: 1.43; color: #40504d; text-align: justify; }
.abstract-text b { color: #182c2b; font-weight: 700; }
.purpose { margin: 0 0 4px; font-size: 8.35px; line-height: 1.35; color: #40504d; }
.purpose b { color: #182c2b; font-weight: 700; }
.question-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 3px; }
.question-list li { display: flex; align-items: flex-start; gap: 6px; font-size: 8.75px; line-height: 1.32; font-weight: 500; color: #40504d; }
.qnum { flex: none; width: 14px; height: 14px; margin-top: .3px; border-radius: 50%; background: #f3e1c3; color: #8a5313; display: flex; align-items: center; justify-content: center; font-size: 6.3px; font-weight: 800; }

/* Metodologi */
.method { flex: none; margin-bottom: 9px; padding: 8px 12px 7px; border-radius: 11px; background: rgba(255, 253, 248, .82); border: 1px solid #e0d7c7; }
.method-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 6px; }
.method-title { display: flex; align-items: center; gap: 6px; font-size: 7.3px; font-weight: 800; letter-spacing: .12em; text-transform: uppercase; color: #0f6b66; }
.method-title .num { padding: 1px 4px; border-radius: 4px; background: #0f6b66; color: #fffdf8; font-size: 6.2px; letter-spacing: .04em; }
.sector-pill { padding: 2px 7px; border-radius: 999px; border: 1px solid #e7c5b8; background: #f4dfd8; font-size: 6.6px; font-weight: 800; letter-spacing: .055em; text-transform: uppercase; color: #8f2430; white-space: nowrap; }
.flow { display: grid; grid-template-columns: 1fr 15px 1fr 15px 1fr 15px 1fr 15px 1fr; align-items: stretch; }
.flow-step { min-height: 64px; padding: 6px 8px 5px; border-radius: 8px; border: 1px solid #e4dccd; background: #fbf8f1; display: flex; flex-direction: column; gap: 3px; }
.step-top { display: flex; align-items: center; gap: 5px; }
.step-icon { flex: none; width: 20px; height: 20px; border-radius: 6px; background: #e3eeea; color: #0f6b66; display: flex; align-items: center; justify-content: center; }
.flow-step.tone-2 .step-icon { background: #f3e7d2; color: #9a5a12; }
.flow-step.tone-3 .step-icon { background: #e4e9dd; color: #556348; }
.flow-step.tone-4 .step-icon { background: #e3eeea; color: #0f6b66; }
.flow-step.tone-5 .step-icon { background: #f4dfd8; color: #8f2430; }
.step-num { font-size: 6.2px; font-weight: 800; letter-spacing: .05em; color: #9b917f; }
.step-title { font-size: 7.7px; font-weight: 800; line-height: 1.08; letter-spacing: .03em; text-transform: uppercase; color: #182c2b; }
.step-desc { font-size: 6.9px; line-height: 1.31; color: #5f665e; }
.flow-arrow { display: flex; align-items: center; justify-content: center; color: #b4731f; }
.flow-arrow svg { width: 12px; height: 10px; }
.method-source { display: flex; justify-content: space-between; gap: 12px; margin-top: 5px; padding-top: 4px; border-top: 1px dashed #d8cfbf; font-size: 6.65px; line-height: 1.3; color: #60685f; }
.method-source b { color: #40504d; }
.method-source .right { white-space: nowrap; color: #8a7f6d; }

/* Charts */
.charts-section { flex: 1; min-height: 0; display: flex; flex-direction: column; margin-bottom: 8px; }
.section-head { flex: none; display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 6px; }
.section-title { display: flex; align-items: center; gap: 6px; font-size: 8.1px; font-weight: 800; letter-spacing: .13em; text-transform: uppercase; color: #0f6b66; }
.section-title .num { padding: 1px 5px; border-radius: 4px; background: #0f6b66; color: #fffdf8; font-size: 6.7px; letter-spacing: .04em; }
.section-note { font-size: 7px; color: #6d7268; font-weight: 500; }
.charts-grid { flex: 1; min-height: 0; display: grid; grid-template-columns: repeat(12, 1fr); grid-template-rows: 1.04fr 1fr; gap: 10px; }
.chart-card { min-height: 0; overflow: hidden; display: flex; flex-direction: column; padding: 9px 12px 8px; border-radius: 12px; border: 1px solid #ddd4c5; background: #fffdf8; box-shadow: 0 2px 3px rgba(24, 44, 43, .045); }
.span7 { grid-column: span 7; }
.span5 { grid-column: span 5; }
.span6 { grid-column: span 6; }
.chart-head { flex: none; display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; }
.chart-kicker { margin-bottom: 2px; font-size: 6.5px; font-weight: 800; letter-spacing: .105em; text-transform: uppercase; color: #b4731f; }
.chart-title { margin: 0; font-size: 12px; font-weight: 800; line-height: 1.12; letter-spacing: -.012em; color: #182c2b; }
.chart-badge { flex: none; margin-top: 1px; padding: 2px 6px; border-radius: 999px; border: 1px solid #e7dfd0; background: #f4eee3; font-size: 6.3px; font-weight: 600; color: #40504d; white-space: nowrap; }
.chart-body { flex: 1; min-height: 0; margin: 3px 0; display: flex; align-items: center; justify-content: center; }
.chart-body svg { display: block; width: 100%; height: 100%; }
.insight { flex: none; display: flex; align-items: flex-start; gap: 6px; padding: 4px 7px; border-radius: 0 7px 7px 0; border-left: 3px solid #b4731f; background: #f6ebe3; font-size: 7.55px; line-height: 1.33; color: #40504d; }
.insight.critical { background: #f5e6e4; border-left-color: #8f2430; }
.insight.teal { background: #e9f1ed; border-left-color: #0f6b66; }
.insight .tag { flex: none; margin-top: 1px; font-size: 6px; font-weight: 800; letter-spacing: .11em; color: #9a5a12; }
.insight.critical .tag { color: #8f2430; }
.insight.teal .tag { color: #0f6b66; }

/* Kesimpulan & rekomendasi */
.bottom-grid { flex: none; display: grid; grid-template-columns: 1.04fr .96fr; gap: 10px; margin-bottom: 7px; }
.takeaways, .recommend { padding: 8px 12px 9px; border-radius: 11px; }
.takeaways { background: #fffdf8; border: 1px solid #ddd4c5; }
.recommend { background: linear-gradient(135deg, #0d5854 0%, #13706a 100%); border: 1px solid #0b4b47; color: #f9f4e8; }
.bottom-kicker { display: flex; align-items: center; gap: 6px; margin-bottom: 4px; font-size: 7px; font-weight: 800; letter-spacing: .12em; text-transform: uppercase; color: #0f6b66; }
.recommend .bottom-kicker { color: #f0c98f; }
.bottom-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 3px; }
.bottom-list li { display: flex; align-items: flex-start; gap: 6px; font-size: 7.95px; line-height: 1.33; color: #40504d; }
.recommend .bottom-list li { color: rgba(255, 250, 240, .93); }
.bottom-list strong { color: #182c2b; font-weight: 700; }
.recommend .bottom-list strong { color: #fffdf8; }
.bullet-num { flex: none; width: 13px; height: 13px; margin-top: .4px; border-radius: 50%; display: flex; align-items: center; justify-content: center; background: #f3e1c3; color: #8a5313; font-size: 6.1px; font-weight: 800; }
.recommend .bullet-num { background: rgba(255, 255, 255, .16); color: #f6d8aa; }

/* Referensi */
.refs { flex: none; margin-bottom: 7px; padding-top: 5px; border-top: 1px dashed #cfc5b4; }
.refs-head { margin-bottom: 3px; font-size: 7.1px; font-weight: 800; letter-spacing: .12em; text-transform: uppercase; color: #6d7268; }
.refs-grid { display: grid; grid-template-columns: 1fr 1fr; column-gap: 16px; row-gap: .5px; }
.ref { padding-left: 13px; text-indent: -13px; font-size: 6.35px; line-height: 1.31; color: #5f665e; }
.ref b { color: #40504d; font-weight: 700; }
.ref a { color: #0f6b66; text-decoration: none; }

/* Footer */
.footer { flex: none; position: relative; overflow: hidden; height: 67px; margin: 0 -38px; padding: 0 38px; display: flex; align-items: center; justify-content: space-between; gap: 14px; color: #f7f2e7; background: linear-gradient(120deg, #162b2a 0%, #113f3c 55%, #0d5a55 100%); }
.footer::before { content: ''; position: absolute; inset: 0; background-image: linear-gradient(90deg, rgba(255, 255, 255, .045) 1px, transparent 1px); background-size: 18px 18px; opacity: .65; }
.footer-brand { position: relative; z-index: 1; display: flex; align-items: center; gap: 9px; min-width: 0; }
.footer-mark { flex: none; width: 34px; height: 34px; border-radius: 8px; background: linear-gradient(135deg, #e3c88e, #d48257); color: #182c2b; display: flex; align-items: center; justify-content: center; font-size: 11.5px; font-weight: 900; letter-spacing: -.04em; }
.footer-title { font-size: 10px; font-weight: 800; line-height: 1.15; letter-spacing: -.01em; color: #fffdf8; }
.footer-sub { margin-top: 2px; font-size: 6.55px; color: rgba(247, 242, 231, .72); }
.footer-links { position: relative; z-index: 1; display: flex; flex-direction: column; gap: 2px; text-align: right; }
.footer-link-row { display: flex; align-items: baseline; justify-content: flex-end; gap: 6px; font-size: 7.15px; color: rgba(247, 242, 231, .85); }
.footer-link-row .lbl { font-size: 5.9px; font-weight: 800; letter-spacing: .1em; text-transform: uppercase; color: #e3c88e; }
.footer-link-row a { color: #fffdf8; font-weight: 700; text-decoration: none; }
.footer-link-row a.primary { color: #ffe1b3; }
.footer-note { margin-top: 1px; font-size: 5.85px; color: rgba(247, 242, 231, .58); }

@media print {
  html, body { background: #fff; }
  .poster { margin: 0; box-shadow: none; break-inside: avoid; page-break-inside: avoid; }
}
"""


def main() -> None:
    # Dynamic narrative values
    top5_names = ", ".join(REGION_BY_CODE[r["code"]]["shortName"] for r in TOP5)
    top1_name = REGION_BY_CODE[TOP_COUNT["code"]]["shortName"]
    top2_name = REGION_BY_CODE[SORTED_BY_COUNT[1]["code"]]["shortName"]
    top3_name = REGION_BY_CODE[SORTED_BY_COUNT[2]["code"]]["shortName"]
    top_prev_name = REGION_BY_CODE[TOP_PREV["code"]]["shortName"]

    map_svg = build_map_svg()
    ranking_svg = build_ranking_svg()
    quadrant_svg = build_quadrant_svg()
    trend_svg = build_trend_svg()
    qr_svg = build_qr_svg(APP_URL)

    css = font_css() + CSS

    flow_steps = [
        ("database", "01", "Akuisisi data", "12 dataset Open Data Jabar (2014–2025) + GeoJSON geoBoundaries ADM2 27 kab/kota."),
        ("filter", "02", "Wrangling & kualitas", f"Python/pandas: koreksi ×1000, {FLAG_TOTAL} flag anomali, panel 324 baris; 2025 dipisahkan."),
        ("chart", "03", "Analisis & narasi", "Median & total tak terbobot, kuadran prioritas, korelasi Spearman, storytelling berbasis data."),
        ("layout", "04", "Visualisasi", "React + Vite + TypeScript + Tailwind + ECharts; 8 chart, 4 KPI adaptif filter."),
        ("cloud", "05", "Deployment", "Snapshot JSON → Supabase/ETL → FastAPI → Vercel; CI menjalankan tes dan build."),
    ]
    flow_html = []
    for index, (icon, num, title, desc) in enumerate(flow_steps):
        flow_html.append(
            f'<div class="flow-step tone-{index + 1}"><div class="step-top"><span class="step-icon">{icon_svg(icon)}</span>'
            f'<span class="step-num">{num}</span></div><div class="step-title">{esc(title)}</div>'
            f'<div class="step-desc">{esc(desc)}</div></div>'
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
        f'<li><span class="qnum">{index + 1:02d}</span><span>{esc(question)}</span></li>'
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
    refs_html = "".join(
        f'<div class="ref"><b>[{index + 1}]</b> {ref}</div>' for index, ref in enumerate(refs)
    )

    html_doc = f"""<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Poster A3 — Memetakan Beban Stunting Balita Jawa Barat 2024 | Kelompok 4</title>
<meta name="description" content="Poster A3 visualisasi data stunting balita Jawa Barat 2024 — Kelompok 4, Mata Kuliah Visualisasi Data.">
<style>{css}</style>
</head>
<body>
<main class="poster" id="poster">

  <!-- HEADER -->
  <header class="header">
    <div class="header-main">
      <div class="eyebrow">Mata Kuliah Visualisasi Data · Kelompok 4 · Poster Infografis 2026</div>
      <h1 class="poster-title">
        <span class="line">Memetakan Beban</span>
        <span class="line"><span class="hl">Stunting</span> Balita</span>
        <span class="line">Jawa Barat 2024</span>
      </h1>
      <p class="subtitle">
        <b>{fmt_num(TOTAL_COUNT)} balita stunting</b> pada {YEAR} · <b>{PRIORITY_COUNT} dari 27 daerah prioritas</b> ·
        5 kabupaten/kota menyerap <b>{fmt_pct(TOP5_SHARE, 1)}</b> beban provinsi.
      </p>
      <div class="identity">
        <span><strong>{esc(IDENTITY_GROUP)}:</strong> {esc(IDENTITY_MEMBERS)}</span>
        <span class="sep"></span>
        <span>Dosen Pengampu: <strong>{esc(IDENTITY_LECTURER)}</strong></span>
      </div>
    </div>
    <div class="qr-block">
      <div class="qr-card">{qr_svg}</div>
      <div class="qr-caption">Pindai dashboard<strong>stunting-jabar.vercel.app</strong></div>
    </div>
  </header>

  <!-- KPI -->
  <section class="kpi-row" aria-label="Indikator utama 2024">
    <div class="kpi-card">
      <div class="kpi-label">Median prevalensi stunting</div>
      <div class="kpi-value tnum">{fmt_pct(PREV_MEDIAN)}</div>
      <div class="kpi-meta"><span class="up">▲</span> +{fmt_num(PREV_DELTA, 2)} poin vs 2023 ({fmt_pct(PREV_MEDIAN_2023)})</div>
    </div>
    <div class="kpi-card dark">
      <div class="kpi-label">Total balita stunting</div>
      <div class="kpi-value tnum">{fmt_num(TOTAL_COUNT)}<small>balita</small></div>
      <div class="kpi-meta"><span class="up">▲</span> +{fmt_pct(COUNT_DELTA_PCT, 1)} vs 2023 ({fmt_num(TOTAL_2023)})</div>
    </div>
    <div class="kpi-card accent">
      <div class="kpi-label">Daerah prioritas provinsi</div>
      <div class="kpi-value tnum">{PRIORITY_COUNT}<small>/ 27 kab/kota</small></div>
      <div class="kpi-meta">prevalensi &amp; beban di atas median</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Posyandu aktif</div>
      <div class="kpi-value tnum">{fmt_num(POSYANDU_2024)}<small>unit</small></div>
      <div class="kpi-meta"><span class="up">▲</span> +{fmt_num(POSYANDU_DELTA)} unit vs 2023 ({fmt_num(POSYANDU_2023)})</div>
    </div>
  </section>

  <!-- LATAR BELAKANG & PERTANYAAN -->
  <section class="info-grid">
    <article class="panel">
      <div class="panel-kicker"><span class="num">01</span> Abstrak / Latar Belakang</div>
      <p class="abstract-text">
        Stunting pada balita adalah masalah gizi kronis yang menurunkan pertumbuhan, kemampuan kognitif, dan produktivitas
        generasi berikutnya. Di Jawa Barat, beban stunting tidak tersebar merata: 27 kabupaten/kota memiliki prevalensi dan
        jumlah balita yang sangat berbeda, sehingga intervensi berbasis rata-rata provinsi berisiko salah sasaran. Proyek ini
        menggabungkan <b>12 dataset resmi Open Data Jawa Barat (2014–2025)</b> dan batas wilayah geoBoundaries menjadi panel
        27 kabupaten/kota untuk mengukur prevalensi, beban absolut, determinan, dan kualitas data secara transparan. Dashboard
        eksploratif dibangun <b>end-to-end</b> dengan Python, snapshot JSON, FastAPI/Supabase, serta React dan ECharts, dilengkapi
        narasi insight dinamis dan filter tahun/wilayah. Hasilnya menunjukkan bahwa <b>{fmt_num(TOTAL_COUNT)} balita stunting</b>
        pada {YEAR} terkonsentrasi di sedikit daerah, sehingga prioritas kebijakan perlu memadukan prevalensi dan beban absolut.
      </p>
    </article>
    <article class="panel">
      <div class="panel-kicker"><span class="num">02</span> Tujuan &amp; Pertanyaan Analitis</div>
      <p class="purpose"><b>Tujuan:</b> memetakan beban stunting antarwilayah dan merumuskan prioritas kebijakan berbasis bukti.</p>
      <ol class="question-list">{questions_html}</ol>
    </article>
  </section>

  <!-- METODOLOGI -->
  <section class="method">
    <div class="method-head">
      <div class="method-title"><span class="num">03</span> Metodologi End-to-End <span class="sub" style="color:#8a7f6d;font-weight:700;letter-spacing:.09em;">· Akuisisi → Wrangling → Visualisasi → Deployment</span></div>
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
      <div class="section-note">Data utama {YEAR} · 27 kabupaten/kota · snapshot {esc(SNAPSHOT_DATE_ID)}</div>
    </div>
    <div class="charts-grid">

      <article class="chart-card span7">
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
          <span>Lima daerah dengan beban terbesar menyumbang <b>{fmt_pct(TOP5_SHARE, 1)}</b> dari {fmt_num(TOTAL_COUNT)} balita stunting; <b>{esc(top1_name)}</b> tertinggi ({fmt_num(TOP_COUNT["stuntingCount"])} balita).</span>
        </div>
      </article>

      <article class="chart-card span5">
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
          <span><b>{esc(top1_name)}</b> dan <b>{esc(top2_name)}</b> hampir setara di puncak ({fmt_num(TOP_COUNT["stuntingCount"])} vs {fmt_num(SORTED_BY_COUNT[1]["stuntingCount"])} balita), diikuti {esc(top3_name)} ({fmt_num(SORTED_BY_COUNT[2]["stuntingCount"])}).</span>
        </div>
      </article>

      <article class="chart-card span6">
        <div class="chart-head">
          <div>
            <div class="chart-kicker">Prioritas Penanganan · {YEAR}</div>
            <h3 class="chart-title">Prevalensi vs beban absolut: 10 daerah prioritas</h3>
          </div>
          <span class="chart-badge">Median {fmt_pct(MEDIAN_PREVALENCE)} · {fmt_num(MEDIAN_COUNT)}</span>
        </div>
        <div class="chart-body">{quadrant_svg}</div>
        <div class="insight critical">
          <span class="tag">INSIGHT</span>
          <span><b>{PRIORITY_COUNT} dari 27 daerah</b> berada di kuadran prioritas; <b>{esc(top_prev_name)}</b> prevalensi tertinggi ({fmt_pct(TOP_PREV["stuntingPrevalence"])}), {esc(top1_name)} beban terbesar ({fmt_num(TOP_COUNT["stuntingCount"])} balita).</span>
        </div>
      </article>

      <article class="chart-card span6">
        <div class="chart-head">
          <div>
            <div class="chart-kicker">Tren 2015–2024 · Jumlah Balita</div>
            <h3 class="chart-title">Perkembangan jumlah balita stunting provinsi</h3>
          </div>
          <span class="chart-badge">Bar + garis · data tahunan</span>
        </div>
        <div class="chart-body">{trend_svg}</div>
        <div class="insight teal">
          <span class="tag">INSIGHT</span>
          <span>Dari puncak <b>{PEAK_TREND[0]} ({fmt_num(PEAK_TREND[1])})</b> turun ke terendah <b>{LOW_TREND[0]} ({fmt_num(LOW_TREND[1])})</b>, lalu naik <b>+{fmt_pct(COUNT_DELTA_PCT, 1)}</b> menjadi {fmt_num(TOTAL_COUNT)} pada 2024.</span>
        </div>
      </article>

    </div>
  </section>

  <!-- KESIMPULAN & REKOMENDASI -->
  <section class="bottom-grid">
    <article class="takeaways">
      <div class="bottom-kicker"><span class="num" style="padding:1px 4px;border-radius:4px;background:#0f6b66;color:#fffdf8;font-size:6.1px;letter-spacing:.04em;">05</span> Kesimpulan · 3 Temuan Utama</div>
      <ol class="bottom-list">
        <li><span class="bullet-num">1</span><span><strong>Beban terkonsentrasi.</strong> Lima daerah menyerap {fmt_pct(TOP5_SHARE, 1)} dari {fmt_num(TOTAL_COUNT)} balita stunting; {esc(top1_name)} ({fmt_num(TOP_COUNT["stuntingCount"])}) dan {esc(top2_name)} ({fmt_num(SORTED_BY_COUNT[1]["stuntingCount"])}) tertinggi.</span></li>
        <li><span class="bullet-num">2</span><span><strong>{PRIORITY_COUNT} dari 27 daerah prioritas.</strong> Prevalensi dan beban sama-sama di atas median ({fmt_pct(MEDIAN_PREVALENCE)}; {fmt_num(MEDIAN_COUNT)} balita); {esc(top_prev_name)} prevalensi tertinggi {fmt_pct(TOP_PREV["stuntingPrevalence"])}.</span></li>
        <li><span class="bullet-num">3</span><span><strong>Rebound 2024 setelah titik terendah 2023.</strong> Total naik +{fmt_pct(COUNT_DELTA_PCT, 1)} ({fmt_num(TOTAL_2023)} → {fmt_num(TOTAL_COUNT)}) dan median {fmt_pct(PREV_MEDIAN_2023)} → {fmt_pct(PREV_MEDIAN)}; posyandu aktif bertambah {fmt_num(POSYANDU_DELTA)} unit menjadi {fmt_num(POSYANDU_2024)}.</span></li>
      </ol>
    </article>
    <article class="recommend">
      <div class="bottom-kicker"><span class="num" style="padding:1px 4px;border-radius:4px;background:rgba(255,255,255,.16);color:#f6d8aa;font-size:6.1px;letter-spacing:.04em;">06</span> Rekomendasi Tindak Lanjut</div>
      <ol class="bottom-list">
        <li><span class="bullet-num">1</span><span><strong>Prioritaskan {PRIORITY_COUNT} daerah kuadran prioritas</strong> dengan alokasi berbasis beban absolut dan prevalensi, bukan peringkat tunggal.</span></li>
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
        <div class="footer-sub">{esc(IDENTITY_GROUP)} · Mata Kuliah {esc(IDENTITY_COURSE)} · Dosen Pengampu: {esc(IDENTITY_LECTURER)}</div>
      </div>
    </div>
    <div class="footer-links">
      <div class="footer-link-row"><span class="lbl">Dashboard</span><a class="primary" href="{APP_URL}">{APP_URL}</a></div>
      <div class="footer-link-row"><span class="lbl">Repositori</span><a href="{REPO_URL}">{REPO_URL}</a></div>
      <div class="footer-note">Snapshot data {esc(SNAPSHOT_DATE_ID)} · Sumber: Open Data Jawa Barat &amp; geoBoundaries · Data 2024 (27 kab/kota)</div>
    </div>
  </footer>

</main>
</body>
</html>
"""

    out_path = OUT_DIR / "index.html"
    out_path.write_text(html_doc, encoding="utf-8")
    print(f"Wrote {out_path} ({len(html_doc.encode('utf-8')) / 1024:.1f} KB)")


if __name__ == "__main__":
    main()
