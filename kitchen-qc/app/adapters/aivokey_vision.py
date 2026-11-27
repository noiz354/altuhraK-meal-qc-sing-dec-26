"""Adaptor aivokey vision (P1) — OpenAI-compatible, retry 2x lalu fail-open ke manusia.

Tidak ada model lokal. Test memakai httpx.MockTransport; tidak menyentuh jaringan.
"""
from __future__ import annotations

import base64
import json
import time

import httpx

from app import config
from app.ai_contract import AiResult

SYSTEM = (
    "Kamu inspektur keamanan pangan. Jawab HANYA JSON: "
    '{"verdict":"PASS|WARN|FAIL","confidence":0..1,"evidence":["..."]}. '
    "evidence wajib merujuk bagian foto yang terlihat (mis. 'talam: nasi 1/2'). "
    "Tanpa bukti, kembalikan evidence kosong."
)


class AivokeyVision:
    def __init__(self, api_key: str, base_url: str | None = None, model: str | None = None,
                 timeout: float = 30.0, transport: httpx.BaseTransport | None = None,
                 sleep=time.sleep):
        self.api_key = api_key
        self.base_url = (base_url or config.API_BASE).rstrip("/")
        self.model = model or config.VISION_MODEL
        self._sleep = sleep
        self._client = httpx.Client(timeout=timeout, transport=transport)

    @classmethod
    def from_config(cls) -> "AivokeyVision":
        return cls(api_key=config.API_KEY)

    def _payload(self, image_bytes: bytes, prompt_version: str) -> dict:
        image = base64.b64encode(image_bytes).decode()
        return {
            "model": self.model,
            "temperature": 0,
            "messages": [
                {"role": "system", "content": SYSTEM},
                {"role": "user", "content": [
                    {"type": "text", "text": f"prompt_version={prompt_version}"},
                    {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{image}"}},
                ]},
            ],
        }

    def classify(self, image_bytes: bytes, prompt_version: str) -> AiResult:
        started = time.monotonic()
        payload = self._payload(image_bytes, prompt_version)
        last_error = ""
        for attempt in range(3):
            try:
                response = self._client.post(f"{self.base_url}/chat/completions",
                                             headers={"Authorization": f"Bearer {self.api_key}"},
                                             json=payload)
                if response.status_code >= 500:
                    last_error = f"http_{response.status_code}"
                    if attempt < 2:
                        self._sleep(2 if attempt == 0 else 6)
                        continue
                    break
                response.raise_for_status()
                content = response.json()["choices"][0]["message"]["content"]
                parsed = json.loads(content)
                return AiResult(verdict=str(parsed["verdict"]),
                                confidence=float(parsed["confidence"]),
                                evidence=tuple(parsed.get("evidence") or ()),
                                model=self.model, prompt_version=prompt_version,
                                latency_ms=int((time.monotonic() - started) * 1000))
            except (httpx.HTTPError, KeyError, ValueError, TypeError) as exc:
                last_error = type(exc).__name__
                break
        return AiResult(verdict="needs_review", confidence=0.0, evidence=(),
                        model=self.model, prompt_version=prompt_version,
                        latency_ms=int((time.monotonic() - started) * 1000))
