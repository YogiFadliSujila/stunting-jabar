"""Muat snapshot dashboard hasil ETL ke Supabase (dashboard_snapshots + aktivasi atomik).

Dipakai oleh GitHub Actions `.github/workflows/etl.yml` atau manual:

    python etl/load_supabase.py            # upload snapshot + raw CSV + aktivasi
    python etl/load_supabase.py --dry-run  # validasi lokal tanpa jaringan

Environment:
    SUPABASE_URL                (wajib untuk upload)
    SUPABASE_SERVICE_ROLE_KEY   (wajib untuk upload; JANGAN pernah ditaruh di frontend)
    GITHUB_SHA                  (opsional, dicatat sebagai git_sha)
"""


from __future__ import annotations

import argparse
import hashlib
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request
import uuid
from datetime import date, datetime, timezone
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parents[1]
DEFAULT_DASHBOARD = BASE_DIR / "apps" / "web" / "public" / "data" / "dashboard.json"
DEFAULT_QUALITY = BASE_DIR / "apps" / "web" / "public" / "data" / "quality-report.json"
DEFAULT_RAW_DIR = BASE_DIR / "data" / "raw"
STORAGE_BUCKET = "dashboard-raw"


def validate_snapshot(dashboard: dict, quality: dict) -> dict:
    meta = dashboard.get("meta", {})
    regions = dashboard.get("regions", [])
    records = dashboard.get("records", [])
    if meta.get("regionCount") != 27 or len(regions) != 27:
        raise SystemExit("Snapshot tidak valid: jumlah wilayah harus 27")
    if len(records) != 324:
        raise SystemExit(f"Snapshot tidak valid: records harus 324 baris (27 x 12 tahun), ditemukan {len(records)}")
    expected_codes = {region["code"] for region in regions}
    if len(expected_codes) != 27:
        raise SystemExit("Snapshot tidak valid: kode wilayah duplikat")
    for key in ("province", "quality", "correlations"):
        if key not in dashboard:
            raise SystemExit(f"Snapshot tidak valid: field '{key}' tidak ada")
    for key in ("datasets", "flags", "yearCoverage", "yearNotes", "caveats", "year2025"):
        if key not in quality:
            raise SystemExit(f"quality-report tidak valid: field '{key}' tidak ada")
    return {"regions": len(regions), "records": len(records), "datasets": len(quality["datasets"])}


def request_json(method: str, url: str, headers: dict, body: dict | bytes | None = None, timeout: int = 60) -> tuple[int, bytes]:
    data = None
    if body is not None:
        data = body if isinstance(body, (bytes, bytearray)) else json.dumps(body).encode("utf-8")
    req = urllib.request.Request(url, data=data, method=method, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as response:
            return response.status, response.read()
    except urllib.error.HTTPError as error:
        detail = error.read(500).decode("utf-8", errors="replace")
        raise SystemExit(f"{method} {url} gagal: HTTP {error.code} - {detail}") from error
    except urllib.error.URLError as error:
        raise SystemExit(f"{method} {url} gagal: {error.reason}") from error


def upload_raw_snapshot(supabase_url: str, service_key: str, raw_dir: Path, snapshot_date: str) -> int:
    files = sorted(raw_dir.glob("*.csv"))
    if not files:
        raise SystemExit(f"Tidak ada CSV mentah di {raw_dir}")
    uploaded = 0
    for path in files:
        object_path = f"raw/{snapshot_date}/{path.name}"
        url = f"{supabase_url}/storage/v1/object/{STORAGE_BUCKET}/{urllib.parse.quote(object_path)}"
        headers = {
            "apikey": service_key,
            "Authorization": f"Bearer {service_key}",
            "Content-Type": "text/csv",
            "x-upsert": "true",
        }
        status, _ = request_json("POST", url, headers, body=path.read_bytes())
        if status not in (200, 201):
            raise SystemExit(f"Upload {path.name} gagal: HTTP {status}")
        uploaded += 1
    return uploaded


def main() -> None:
    parser = argparse.ArgumentParser(description="Muat snapshot dashboard ke Supabase")
    parser.add_argument("--dashboard", type=Path, default=DEFAULT_DASHBOARD)
    parser.add_argument("--quality", type=Path, default=DEFAULT_QUALITY)
    parser.add_argument("--raw-dir", type=Path, default=DEFAULT_RAW_DIR)
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--skip-raw", action="store_true")
    args = parser.parse_args()

    dashboard_bytes = args.dashboard.read_bytes()
    quality_bytes = args.quality.read_bytes()
    dashboard = json.loads(dashboard_bytes)
    quality = json.loads(quality_bytes)
    stats = validate_snapshot(dashboard, quality)
    checksum = hashlib.sha256(dashboard_bytes).hexdigest()
    load_id = str(uuid.uuid4())
    snapshot_date = date.today().isoformat()
    source_note = f"snapshot {dashboard['meta'].get('generatedAt')} · {stats['records']} records"

    if args.dry_run:
        print("DRY RUN: snapshot valid, tidak ada data yang dikirim ke Supabase.")
        print(f"  load_id : {load_id}")
        print(f"  checksum: {checksum[:16]}...")
        print(f"  stats   : {stats}")
        return

    supabase_url = os.environ.get("SUPABASE_URL", "").rstrip("/")
    service_key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
    if not supabase_url or not service_key:
        raise SystemExit("SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY wajib diisi (atau gunakan --dry-run).")

    common = {
        "apikey": service_key,
        "Authorization": f"Bearer {service_key}",
        "Content-Type": "application/json",
    }

    uploaded_raw = 0
    if not args.skip_raw:
        uploaded_raw = upload_raw_snapshot(supabase_url, service_key, args.raw_dir, snapshot_date)
        print(f"Snapshot CSV mentah diunggah ke storage {STORAGE_BUCKET}/raw/{snapshot_date}/: {uploaded_raw} file")

    row = {
        "load_id": load_id,
        "git_sha": os.environ.get("GITHUB_SHA"),
        "source_note": source_note,
        "checksum": checksum,
        "payload": dashboard,
        "quality": quality,
    }
    status, _ = request_json(
        "POST",
        f"{supabase_url}/rest/v1/dashboard_snapshots",
        {**common, "Prefer": "return=minimal"},
        row,
    )
    if status not in (200, 201, 204):
        raise SystemExit(f"Insert snapshot gagal: HTTP {status}")

    status, activated = request_json(
        "POST",
        f"{supabase_url}/rest/v1/rpc/activate_dashboard",
        {**common, "Prefer": "return=representation"},
        {"p_load_id": load_id},
    )
    if status not in (200, 201):
        raise SystemExit(f"Aktivasi snapshot gagal: HTTP {status}")
    print("Snapshot aktif di Supabase:")
    print(f"  load_id : {load_id}")
    print(f"  checksum: {checksum[:16]}...")
    print(f"  response: {activated.decode('utf-8', errors='replace')[:300]}")
    print(f"  waktu   : {datetime.now(timezone.utc).isoformat()}")


if __name__ == "__main__":
    main()
