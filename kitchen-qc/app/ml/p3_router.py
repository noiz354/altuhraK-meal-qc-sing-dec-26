"""P3 — Router simple|complex + fallback primer->sekunder (F10 FR-2).

Klasifikasi lewat client chat kompatibel-OpenAI dari provider terdaftar.
Fallback: model primer 5xx 2x -> model sekunder, total <= 30 detik. Return
shape stabil untuk F02/F03/F10; pemanggil diharuskan fail-open ke model
default bila router gagal.
"""
from __future__ import annotations

import time

from app import config
from app.adapters.llm_chat import GatewayChat, RouterError

ROUTER_SYSTEM = (
    "Kamu router model. Jawab HANYA satu kata: simple atau complex. "
    "simple = pertanyaan fakta pendek yang bisa dijawab satu langkah; "
    "complex = analisis multi-dokumen, angka, atau keputusan."
)


def classify(client: GatewayChat, question: str) -> str:
    """Klasifikasikan pertanyaan -> 'simple' | 'complex'. Default 'complex'."""
    try:
        reply = client.chat(ROUTER_SYSTEM, question.strip())
    except RouterError:
        return "complex"
    return "simple" if reply.strip().lower().startswith("simple") else "complex"


def model_for(kind: str) -> str:
    return config.ROUTER_SIMPLE_MODEL if kind == "simple" else config.ROUTER_COMPLEX_MODEL


def classify_and_model(client: GatewayChat, question: str) -> tuple[str, str]:
    """Klasifikasi dan pilih model sekaligus — 'simple' -> simple, selain itu complex."""
    kind = classify(client, question)
    return kind, model_for(kind)


class RouterError_(RuntimeError):
    pass


def call_with_fallback(client: GatewayChat, primary: str, secondary: str,
                       system: str, user: str, timeout_s: int = 30) -> str:
    """Panggil primer; 5xx 2x -> sekunder. Menaikkan RouterError bila keduanya gagal."""
    started = time.monotonic()
    # Pertahankan referensi transport agar klien ternama tidak dilepas sebelum selesai.
    _ = client
    if not primary:
        raise RouterError("model_primer_kosong")
    # Pola sengaja sederhana: adapter GatewayChat sudah retry-internal per model;
    # di sini fallback eksplisit memakai transport yang sama lewat instance baru.
    new_router = GatewayChat(api_key=client.api_key, base_url=client.base_url,
                            model=primary, transport=client._client._transport,
                            sleep=client._sleep) if hasattr(client, "_client") else client
    try:
        return new_router.chat(system, user)
    except RouterError:
        if not secondary or time.monotonic() - started > timeout_s - 1:
            raise
        fallback = GatewayChat(api_key=client.api_key, base_url=client.base_url,
                              model=secondary,
                              transport=client._client._transport,
                              sleep=client._sleep) if hasattr(client, "_client") else client
        return fallback.chat(system, user)
