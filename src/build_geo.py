"""Bangun GeoJSON batas 27 kab/kota Jawa Barat dari geoBoundaries (gbOpen IDN ADM2).

Sumber: geoBoundaries gbOpen IDN ADM2 (representasi 2020), sumber BPS/WFP/OCHA,
lisensi CC BY 3.0 IGO. Kode wilayah yang dipakai aplikasi = kode BPS 4 digit.
Output:
  - data/geo/jabar_kabkota_geoboundaries_raw.geojson  (27 fitur)
  - apps/web/public/geo/jabar-kabkota.geojson          (sederhana, untuk web)
  - data/processed/centroid_wilayah.csv                (titik representatif bubble map)
"""

from __future__ import annotations

import json
import urllib.request
from pathlib import Path

import pandas as pd
from shapely.geometry import mapping, shape

BASE_DIR = Path(__file__).resolve().parents[1]
GEO_DIR = BASE_DIR / "data" / "geo"
PUBLIC_GEO = BASE_DIR / "apps" / "web" / "public" / "geo"
PROCESSED_DIR = BASE_DIR / "data" / "processed"
GEOBOUNDARIES_URL = (
    "https://www.geoboundaries.org/data/snapshots/"
    "1c423398df24ddf6e730b116567d2181c9782778d0459c3f3b76ca2f9f12b6bc/"
    "gbOpen/IDN/ADM2/geoBoundaries-IDN-ADM2_simplified.geojson"
)
SIMPLIFY_TOLERANCE = 0.0035  # derajat; menjaga bentuk kota kecil tetap terbaca


def short_name(nama: str) -> str:
    return nama.replace("Kabupaten ", "Kab. ")


def gb_name_for(nama_wilayah: str) -> str:
    """'Kabupaten Bandung' -> 'Bandung'; 'Kota Bandung' -> 'Kota Bandung'."""
    if nama_wilayah.startswith("Kabupaten "):
        return nama_wilayah.replace("Kabupaten ", "", 1)
    return nama_wilayah


def main() -> None:
    GEO_DIR.mkdir(parents=True, exist_ok=True)
    PUBLIC_GEO.mkdir(parents=True, exist_ok=True)
    master = pd.read_csv(PROCESSED_DIR / "master_wilayah.csv", dtype={"kode_kabupaten_kota": str})

    req = urllib.request.Request(GEOBOUNDARIES_URL, headers={"User-Agent": "Mozilla/5.0 (academic dashboard)"})
    with urllib.request.urlopen(req, timeout=180) as resp:
        gb = json.loads(resp.read())

    by_name: dict[str, list[dict]] = {}
    for feat in gb["features"]:
        name = str(feat.get("properties", {}).get("shapeName", "")).strip()
        by_name.setdefault(name, []).append(feat)

    selected = []
    for _, row in master.iterrows():
        code = row["kode_kabupaten_kota"]
        name = row["nama_wilayah"]
        target = gb_name_for(name)
        hits = by_name.get(target, [])
        if len(hits) != 1:
            raise RuntimeError(f"Pencocokan geoBoundaries gagal untuk {name} ({target}): {len(hits)} fitur")
        feat = hits[0]
        rtype = "kota" if name.upper().startswith("KOTA ") else "kabupaten"
        selected.append(
            {
                "type": "Feature",
                "properties": {"code": code, "name": name, "shortName": short_name(name), "type": rtype},
                "geometry": feat["geometry"],
            }
        )

    selected.sort(key=lambda f: f["properties"]["code"])
    assert len(selected) == 27
    assert {f["properties"]["code"] for f in selected} == set(master["kode_kabupaten_kota"])

    raw_fc = {"type": "FeatureCollection", "name": "jabar_kabkota_geoboundaries", "features": selected}
    raw_path = GEO_DIR / "jabar_kabkota_geoboundaries_raw.geojson"
    raw_path.write_text(json.dumps(raw_fc, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    simplified = []
    centroids = []
    for feat in selected:
        geom = shape(feat["geometry"])
        if not geom.is_valid:
            geom = geom.buffer(0)
        simp = geom.simplify(SIMPLIFY_TOLERANCE, preserve_topology=True)
        point = simp.representative_point()
        centroids.append(
            {
                "kode_kabupaten_kota": feat["properties"]["code"],
                "nama_wilayah": feat["properties"]["name"],
                "centroid_lon": round(point.x, 6),
                "centroid_lat": round(point.y, 6),
            }
        )
        simplified.append({"type": "Feature", "properties": feat["properties"], "geometry": mapping(simp)})

    simp_fc = {"type": "FeatureCollection", "name": "jabar_kabkota", "features": simplified}
    out_path = PUBLIC_GEO / "jabar-kabkota.geojson"
    out_path.write_text(json.dumps(simp_fc, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    pd.DataFrame(centroids).to_csv(PROCESSED_DIR / "centroid_wilayah.csv", index=False, encoding="utf-8-sig")

    note = """Sumber batas wilayah: geoBoundaries gbOpen IDN ADM2 (boundaryYearRepresented 2020).
Sumber data: Badan Pusat Statistik (BPS), World Food Programme, OCHA ROAP.
Lisensi: Creative Commons Attribution 3.0 IGO (CC BY 3.0 IGO).
URL: https://www.geoboundaries.org/api/current/gbOpen/IDN/ADM2/
27 fitur kabupaten/kota Jawa Barat dicocokkan berdasarkan nama; kode wilayah memakai kode BPS 4 digit.
Geometri web disederhanakan dengan Shapely simplify (tolerance 0.0035 derajat).
"""
    (GEO_DIR / "SUMBER_DAN_LISENSI.txt").write_text(note, encoding="utf-8")

    print("GeoJSON siap:")
    print("  fitur:", len(selected))
    print("  raw   :", round(raw_path.stat().st_size / 1024, 1), "KB")
    print("  web   :", round(out_path.stat().st_size / 1024, 1), "KB")
    print("  centroid:", len(centroids), "wilayah")


if __name__ == "__main__":
    main()
