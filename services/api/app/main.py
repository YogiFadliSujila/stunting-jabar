"""API baca-saja dashboard stunting balita Jawa Barat.

Sumber data:
  1. Supabase RPC `get_dashboard()` bila SUPABASE_URL + SUPABASE_ANON_KEY di-set.
  2. Fallback snapshot JSON lokal (`data/dashboard.json`) agar API tetap berfungsi
     untuk pengembangan lokal / preview tanpa Supabase.

API ini sengaja tipis: tidak ada pandas/scipy, tidak ada endpoint tulis, dan tidak
menyimpan service_role key. Envelop respons: { data: Dashboard, meta: {...} }.
"""

from __future__ import annotations

import json
import os
import time
from pathlib import Path
from typing import Any

import httpx
from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

BASE_DIR = Path(__file__).resolve().parents[1]
SNAPSHOT_PATH = Path(os.getenv("DASHBOARD_SNAPSHOT_PATH", str(BASE_DIR / "data" / "dashboard.json")))
CACHE_SECONDS = int(os.getenv("DASHBOARD_CACHE_SECONDS", "60"))
CACHE_HEADERS = {"Cache-Control": "public, s-maxage=300, stale-while-revalidate=600"}

app = FastAPI(
    title="Stunting Jabar Dashboard API",
    version="1.0.0",
    description="API baca-saja untuk dashboard stunting balita Jawa Barat (12 dataset, panel 2019–2024, 2025 terpisah).",
    docs_url="/api/docs",
    openapi_url="/api/openapi.json",
)

_origins = [origin.strip() for origin in os.getenv("ALLOWED_ORIGINS", "").split(",") if origin.strip()]
if not _origins:
    _origins = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
        "https://stunting-web.vercel.app",
    ]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_origins if "*" not in _origins else ["*"],
    allow_credentials=False,
    allow_methods=["GET", "OPTIONS"],
    allow_headers=["*"],
)

_cache: dict[str, Any] = {"key": None, "ts": 0.0, "envelope": None, "mode": None}


def _supabase_config() -> tuple[str, str] | None:
    url = os.getenv("SUPABASE_URL", "").rstrip("/")
    key = os.getenv("SUPABASE_ANON_KEY", "") or os.getenv("SUPABASE_PUBLISHABLE_KEY", "")
    if url and key:
        return url, key
    return None


def _load_local_envelope() -> dict[str, Any]:
    if not SNAPSHOT_PATH.exists():
        raise HTTPException(status_code=503, detail="Snapshot dashboard belum tersedia di server.")
    payload = json.loads(SNAPSHOT_PATH.read_text(encoding="utf-8"))
    if not isinstance(payload, dict) or "meta" not in payload or "records" not in payload:
        raise HTTPException(status_code=503, detail="Snapshot dashboard tidak valid.")
    return {
        "data": payload,
        "meta": {
            "load_id": None,
            "updated_at": payload.get("meta", {}).get("generatedAt"),
            "source": "local_snapshot",
        },
    }


def _fetch_from_supabase(config: tuple[str, str]) -> dict[str, Any]:
    url, key = config
    headers = {"apikey": key, "Authorization": f"Bearer {key}", "Content-Type": "application/json"}
    with httpx.Client(timeout=8.0) as client:
        response = client.post(f"{url}/rest/v1/rpc/get_dashboard", headers=headers, json={})
        response.raise_for_status()
        raw = response.json()
    if isinstance(raw, list):
        raw = raw[0] if raw else None
    if isinstance(raw, dict) and "get_dashboard" in raw and "data" not in raw:
        raw = raw["get_dashboard"]
    if not isinstance(raw, dict) or "data" not in raw:
        raise ValueError("RPC get_dashboard tidak mengembalikan envelope { data, meta }")
    envelope = raw
    envelope.setdefault("meta", {})
    envelope["meta"]["source"] = "supabase"
    return envelope


def get_envelope() -> tuple[dict[str, Any], str]:
    """Ambil envelope dashboard dengan cache singkat + fallback snapshot lokal."""
    config = _supabase_config()
    cache_key = f"{config[0]}:{config[1][:8]}" if config else "local"
    now = time.monotonic()
    if _cache["key"] == cache_key and _cache["envelope"] is not None and now - _cache["ts"] < CACHE_SECONDS:
        return _cache["envelope"], _cache["mode"] or "local_snapshot"

    if config:
        try:
            envelope = _fetch_from_supabase(config)
            mode = "supabase"
        except Exception:
            envelope = _load_local_envelope()
            mode = "local_snapshot_fallback"
    else:
        envelope = _load_local_envelope()
        mode = "local_snapshot"

    _cache.update({"key": cache_key, "ts": now, "envelope": envelope, "mode": mode})
    return envelope, mode


def _etag(envelope: dict[str, Any], mode: str) -> str:
    meta = envelope.get("meta", {})
    token = meta.get("load_id") or meta.get("updated_at") or "snapshot"
    return f'W/"{token}-{mode}"'


def _cached_json(request: Request, content: Any, etag: str, mode: str) -> Response:
    if request.headers.get("if-none-match") == etag:
        return Response(status_code=304, headers={**CACHE_HEADERS, "ETag": etag, "X-Data-Source": mode})
    return JSONResponse(
        content=content,
        headers={**CACHE_HEADERS, "ETag": etag, "X-Data-Source": mode},
    )


@app.get("/api/v1/health")
def health() -> dict[str, Any]:
    config = _supabase_config()
    snapshot_exists = SNAPSHOT_PATH.exists()
    return {
        "status": "ok",
        "mode": "supabase_configured" if config else "local_snapshot",
        "snapshot_available": snapshot_exists,
        "snapshot_generated_at": None,
        "docs": "/api/docs",
    }


@app.get("/api/v1/dashboard")
def dashboard(request: Request) -> Response:
    envelope, mode = get_envelope()
    return _cached_json(request, envelope, _etag(envelope, mode), mode)


@app.get("/api/v1/meta")
def meta(request: Request) -> Response:
    envelope, mode = get_envelope()
    data = envelope["data"]
    content = {
        "meta": data.get("meta"),
        "regions": data.get("regions"),
        "years": data.get("meta", {}).get("years"),
        "selectable_years": data.get("meta", {}).get("selectableYears"),
        "sumber": envelope.get("meta"),
    }
    return _cached_json(request, content, _etag(envelope, mode), mode)


@app.get("/api/v1/quality")
def quality(request: Request) -> Response:
    envelope, mode = get_envelope()
    data = envelope["data"]
    content = {"quality": data.get("quality"), "sumber": envelope.get("meta")}
    return _cached_json(request, content, _etag(envelope, mode), mode)


@app.get("/api/v1/regions/{code}")
def region(code: str, request: Request) -> Response:
    envelope, mode = get_envelope()
    data = envelope["data"]
    region_row = next((item for item in data.get("regions", []) if item.get("code") == code), None)
    if region_row is None:
        raise HTTPException(status_code=404, detail=f"Kode wilayah tidak dikenal: {code}")
    content = {
        "region": region_row,
        "records": [item for item in data.get("records", []) if item.get("code") == code],
        "province": data.get("province", []),
        "sumber": envelope.get("meta"),
    }
    return _cached_json(request, content, _etag(envelope, mode), mode)
