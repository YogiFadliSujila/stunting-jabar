from __future__ import annotations

import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

API_DIR = Path(__file__).resolve().parents[1]
if str(API_DIR) not in sys.path:
    sys.path.insert(0, str(API_DIR))

from app.main import app  # noqa: E402

client = TestClient(app)


@pytest.fixture(autouse=True)
def _no_supabase(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("SUPABASE_URL", raising=False)
    monkeypatch.delenv("SUPABASE_ANON_KEY", raising=False)
    monkeypatch.delenv("SUPABASE_PUBLISHABLE_KEY", raising=False)


def test_health_reports_local_snapshot() -> None:
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["mode"] == "local_snapshot"
    assert body["snapshot_available"] is True


def test_dashboard_envelope_matches_etl_snapshot() -> None:
    response = client.get("/api/v1/dashboard")
    assert response.status_code == 200
    payload = response.json()
    assert set(payload) == {"data", "meta"}
    dashboard = payload["data"]
    assert dashboard["meta"]["regionCount"] == 27
    assert len(dashboard["regions"]) == 27
    assert len(dashboard["records"]) == 324
    assert len(dashboard["province"]) == 12
    assert len(dashboard["quality"]["datasets"]) == 12
    assert len(dashboard["quality"]["year2025"]) == 12
    assert payload["meta"]["source"] == "local_snapshot"
    assert "public" in response.headers["cache-control"]
    assert response.headers["etag"]


def test_dashboard_supports_etag_304() -> None:
    first = client.get("/api/v1/dashboard")
    etag = first.headers["etag"]
    second = client.get("/api/v1/dashboard", headers={"If-None-Match": etag})
    assert second.status_code == 304
    assert second.content == b""


def test_meta_quality_and_region_endpoints() -> None:
    meta = client.get("/api/v1/meta")
    assert meta.status_code == 200
    assert meta.json()["meta"]["selectableYears"] == [2019, 2020, 2021, 2022, 2023, 2024]
    assert len(meta.json()["regions"]) == 27

    quality = client.get("/api/v1/quality")
    assert quality.status_code == 200
    quality_data = quality.json()["quality"]
    assert len(quality_data["flags"]) == 9
    assert sum(item["count"] for item in quality_data["flags"]) == 122

    region = client.get("/api/v1/regions/3278")
    assert region.status_code == 200
    region_data = region.json()
    assert region_data["region"]["shortName"] == "Kota Tasikmalaya"
    assert len(region_data["records"]) == 12
    rec_2024 = next(item for item in region_data["records"] if item["year"] == 2024)
    assert rec_2024["stuntingPrevalence"] == 17.08

    missing = client.get("/api/v1/regions/9999")
    assert missing.status_code == 404
