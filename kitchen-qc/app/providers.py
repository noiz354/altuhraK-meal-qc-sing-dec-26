"""Registry provider LLM — pendaftaran provider, bukan vendor lock-in.

Satu jalur HTTP untuk semua provider: endpoint kompatibel-OpenAI
(``/chat/completions``, ``/audio/*``, ``/embeddings``, ``/models``).
Google masuk lewat endpoint kompatibel-OpenAI resminya
(``generativelanguage.googleapis.com/v1beta/openai``), jadi ``kind=google``
hanya preset base_url + daftar model awal — bukan jalur kode terpisah.
Orkestrasi agen (Google ADK) adalah lapisan di atas modul ini, bukan
pengganti gateway.

Secret TIDAK disimpan di sini: baris provider hanya menyimpan NAMA env
(``api_key_env``); nilai dibaca dari environment saat dipakai (P2).
Resolusi dibaca dari DB tiap panggilan (tanpa cache) supaya ganti provider
di halaman admin berlaku tanpa restart.
"""
from __future__ import annotations

import os

import httpx

from app import config

CAPABILITIES = ("chat", "vision", "stt", "embed", "tts", "rerank", "router")
KINDS = ("openai_compatible", "google")
GOOGLE_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai"
OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1"

# Model gratis OpenRouter yang boleh dipilih di UI admin (AT-02).
# Daftar ini adalah pilihan model chat/router — bukan model vision.
OPENROUTER_FREE_MODELS = [
    "meta-llama/llama-4-scout:free",
    "meta-llama/llama-3.3-70b-instruct:free",
    "deepseek/deepseek-chat-v3-0324:free",
    "google/gemini-2.0-flash-001:free",
    "google/gemma-3-27b-it:free",
    "qwen/qwen3-coder:free",
    "qwen/qwen-2.5-72b-instruct:free",
    "mistralai/mistral-small-3.1-24b-instruct:free",
    "microsoft/mai-ds-r1:free",
    "z-ai/glm-4.5-air:free",
]
OPENROUTER_NL_MODEL = "mistralai/mistral-nemo"

# Preset model awal Google (Gemini) — ditimpa hasil /models live dari UI.
GOOGLE_PRESET_MODELS = {
    "chat": "gemini-2.5-flash",
    "vision": "gemini-2.5-flash",
    "embed": "gemini-embedding-001",
}

# AT-10: preset OpenRouter (router/rerank + embed Perplexity).
OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1"
OPENROUTER_FREE_MODELS = [
    "nvidia/nemotron-3.5-lightning:free",
    "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free",
    "google/gemma-4-31b-it:free",
    "google/gemma-4-26b-a4b-it:free",
    "upstage/solar-mini-4-5",
    "inclusionai/ling-3.0-flash",
    "mistralai/mistral-nemo",
]
OPENROUTER_NL_MODEL = "upstage/solar-mini-4-5"

# Default bila admin belum mendaftarkan provider apa pun (fallback env generik).
# Kosong = tidak ada provider; pemanggil wajib fail-open / 503 jujur.
ENV_FALLBACK = {
    "name": "env-default",
    "kind": "openai_compatible",
    "base_url": "",
    "api_key_env": "LLM_API_KEY",
    "models": {},
}


class ProviderError(RuntimeError):
    """Provider tidak tersedia / tidak terkonfigurasi untuk kemampuan ini."""


def api_key_for(row: dict) -> str:
    """Nilai secret dari env berdasarkan nama env pada baris provider."""
    return os.environ.get(str(row.get("api_key_env") or ""), "")


def resolve(conn, capability: str, store_module=None) -> dict:
    """Provider aktif untuk satu kemampuan.

    Urutan: provider default yang mengisi ``capability`` → provider enabled
    mana pun yang mengisi ``capability`` → fallback env generik (hanya bila
    ``LLM_BASE_URL`` terisi). Mengembalikan dict provider + ``model``.
    """
    from app import store as _store

    store_module = store_module or _store
    rows = store_module.list_providers(conn)
    enabled = [r for r in rows if r.get("enabled", True)]
    ordered = sorted(enabled, key=lambda r: (not r.get("is_default", False), r.get("name", "")))
    for row in ordered:
        model = (row.get("models") or {}).get(capability)
        if model:
            out = dict(row)
            out["model"] = model
            out["api_key"] = api_key_for(row)
            return out
    base = config.LLM_BASE_URL
    if base:
        out = dict(ENV_FALLBACK)
        out["base_url"] = base
        out["model"] = config.default_model_for(capability)
        out["api_key"] = os.environ.get("LLM_API_KEY", "")
        return out
    raise ProviderError(f"provider_unavailable:{capability}")


def resolve_all(conn, capability: str, store_module=None) -> list[dict]:
    """Semua provider yang bisa menangani ``capability``, urut prioritas.

    Urutan: default dulu, lalu nama. Provider yang `api_key_env`-nya kosong di
    environment DILEWATI (tidak ada gunanya mengirim request tanpa secret), jadi
    mendaftarkan provider cadangan aman walau key-nya belum diisi. Dipakai
    vision untuk failover OpenRouter -> Google Gemini.
    """
    from app import store as _store

    store_module = store_module or _store
    rows = store_module.list_providers(conn)
    enabled = [r for r in rows if r.get("enabled", True)]
    ordered = sorted(enabled, key=lambda r: (not r.get("is_default", False), r.get("name", "")))
    out: list[dict] = []
    for row in ordered:
        model = (row.get("models") or {}).get(capability)
        if not model:
            continue
        key = api_key_for(row)
        if not key:
            continue
        item = dict(row)
        item["model"] = model
        item["api_key"] = key
        out.append(item)
    if out:
        return out
    base = config.LLM_BASE_URL
    if base and os.environ.get("LLM_API_KEY"):
        item = dict(ENV_FALLBACK)
        item["base_url"] = base
        item["model"] = config.default_model_for(capability)
        item["api_key"] = os.environ.get("LLM_API_KEY", "")
        return [item]
    raise ProviderError(f"provider_unavailable:{capability}")


def fetch_models(row: dict, transport: httpx.BaseTransport | None = None) -> list[str]:
    """Daftar model live dari ``GET {base_url}/models`` milik provider."""
    key = api_key_for(row)
    base = str(row.get("base_url") or "").rstrip("/")
    if not base:
        raise ProviderError("base_url_kosong")
    with httpx.Client(timeout=30.0, transport=transport) as client:
        resp = client.get(f"{base}/models", headers={"Authorization": f"Bearer {key}"})
        resp.raise_for_status()
        data = resp.json().get("data") or []
    return sorted(str(m.get("id")) for m in data if isinstance(m, dict) and m.get("id"))


def ping(row: dict, model: str | None = None,
         transport: httpx.BaseTransport | None = None) -> dict:
    """Tes koneksi: satu panggilan chat minimum ke provider."""
    from app.adapters.llm_chat import GatewayChat

    chosen = model or (row.get("models") or {}).get("chat") or ""
    client = GatewayChat(api_key=api_key_for(row), base_url=str(row.get("base_url") or ""),
                         model=chosen, transport=transport, sleep=lambda *_: None)
    reply = client.chat("Kamu endpoint tes. Jawab satu kata.", "ping")
    return {"ok": True, "model": chosen, "reply": reply[:80]}
