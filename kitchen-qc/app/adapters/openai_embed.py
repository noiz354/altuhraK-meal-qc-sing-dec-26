"""Adapter embedding OpenAI-compatible (F02, pengganti aivokey yang tidak ada).

Provider: OpenRouter / OpenAI-compatible ([OI]) — DIPILIH via env
``EMBED_BASE_URL``/``EMBED_API_KEY``/``EMBED_MODEL`` (ADR-0009: aivokey-first,
provider tambahan seperlunya). Test memakai httpx.MockTransport; tidak
menyentuh jaringan. 5xx di-retry 2x lalu ``EmbedError`` — pemanggil wajib
fail-open (BM25 atau no_evidence), bukan diam-diam menjawab.
"""
from __future__ import annotations

import time

import httpx

from app import config


class EmbedError(RuntimeError):
    """Embedding gagal setelah retry."""

    def __init__(self, message: str, status: int | None = None) -> None:
        super().__init__(message)
        self.status = status


class OpenAIEmbed:
    """Client embedding [OI]-compatible (OpenRouter/OpenAI atau setara)."""

    def __init__(self, api_key: str, base_url: str | None = None, model: str | None = None,
                 timeout: float = 30.0, transport: httpx.BaseTransport | None = None,
                 sleep=time.sleep) -> None:
        self.api_key = api_key
        self.base_url = (base_url or config.EMBED_BASE_URL).rstrip("/")
        self.model = model or config.EMBED_MODEL
        self._sleep = sleep
        self._client = httpx.Client(timeout=timeout, transport=transport)

    @classmethod
    def from_config(cls) -> "OpenAIEmbed":
        return cls(api_key=config.EMBED_API_KEY)

    def embed(self, texts: list[str]) -> list[list[float]]:
        if not texts:
            return []
        last_error = ""
        last_status: int | None = None
        payload = {"model": self.model, "input": texts}
        for attempt in range(3):
            try:
                response = self._client.post(
                    f"{self.base_url}/embeddings",
                    headers={"Authorization": f"Bearer {self.api_key}"},
                    json=payload)
                if response.status_code >= 500:
                    last_error = f"http_{response.status_code}"
                    last_status = response.status_code
                    if attempt < 2:
                        self._sleep(2 if attempt == 0 else 6)
                        continue
                    break
                response.raise_for_status()
                data = response.json()["data"]
                return [list(item["embedding"]) for item in data]
            except (httpx.HTTPError, KeyError, ValueError, TypeError) as exc:
                last_error = type(exc).__name__
                break
        raise EmbedError(last_error or "embed_gagal", status=last_status)
