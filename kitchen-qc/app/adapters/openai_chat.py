"""HTTP client chat OpenAI-compatible untuk router (F10 FR-2) dan rerank (F02).

Provider: OpenRouter / OpenAI-compatible ([OI]) — DIPILIH via env
``ROUTER_BASE_URL``/``ROUTER_API_KEY``/``ROUTER_MODEL`` (ADR-0009). Test
memakai httpx.MockTransport; tidak menyentuh jaringan. 5xx di-retry 2x lalu
``RouterError`` — pemanggil wajib fail-open ke model default (P6).
"""
from __future__ import annotations

import time

import httpx

from app import config


class RouterError(RuntimeError):
    """Chat router/rerank gagal setelah retry."""


class OpenAIChat:
    """Client chat [OI]-compatible (menggantikan SystemOne aivokey yang tidak ada)."""

    def __init__(self, api_key: str, base_url: str | None = None, model: str | None = None,
                 timeout: float = 30.0, transport: httpx.BaseTransport | None = None,
                 sleep=time.sleep) -> None:
        self.api_key = api_key
        self.base_url = (base_url or config.ROUTER_BASE_URL).rstrip("/")
        self.model = model or config.ROUTER_MODEL
        self._sleep = sleep
        self._client = httpx.Client(timeout=timeout, transport=transport)

    @classmethod
    def from_config(cls) -> "OpenAIChat":
        return cls(api_key=config.ROUTER_API_KEY)

    def chat(self, system: str, user: str) -> str:
        last_error = ""
        payload = {"model": self.model, "temperature": 0,
                   "messages": [{"role": "system", "content": system},
                                {"role": "user", "content": user}]}
        for attempt in range(3):
            try:
                response = self._client.post(
                    f"{self.base_url}/chat/completions",
                    headers={"Authorization": f"Bearer {self.api_key}"},
                    json=payload)
                if response.status_code >= 500:
                    last_error = f"http_{response.status_code}"
                    if attempt < 2:
                        self._sleep(2 if attempt == 0 else 6)
                        continue
                    break
                response.raise_for_status()
                return str(response.json()["choices"][0]["message"]["content"]).strip()
            except (httpx.HTTPError, KeyError, ValueError, TypeError) as exc:
                last_error = type(exc).__name__
                break
        raise RouterError(last_error or "router_gagal")
