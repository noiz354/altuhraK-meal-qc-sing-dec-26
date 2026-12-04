"""Client vision kompatibel-OpenAI — foto ompreng → AiResult (F01).

Retry 2x lalu naikkan GatewayError (pemanggil membalas 502 detail, AC-5).
Model lokal hanya bila owner menyetujui (P1).
Test memakai httpx.MockTransport; tidak menyentuh jaringan.
"""
from __future__ import annotations

import base64
import json
import time

import httpx

from app import providers
from app.ai_contract import AiResult

class GatewayError(RuntimeError):
    """Gateway vision tidak tersedia — pemanggil: 502 detail, bukan verdict dummy."""


SYSTEM = (
    "Kamu inspektur keamanan pangan. Jawab HANYA JSON: "
    '{"verdict":"PASS|WARN|FAIL","confidence":0..1,"evidence":["..."]}. '
    "evidence wajib merujuk bagian foto yang terlihat (mis. 'talam: nasi 1/2'). "
    "Tanpa bukti, kembalikan evidence kosong."
)


class GatewayVision:
    def __init__(self, api_key: str, base_url: str | None = None, model: str | None = None,
                 timeout: float = 30.0, transport: httpx.BaseTransport | None = None,
                 sleep=time.sleep):
        self.api_key = api_key
        self.base_url = (base_url or "").rstrip("/")
        self.model = model or ""
        self._sleep = sleep
        self._client = httpx.Client(timeout=timeout, transport=transport)

    @classmethod
    def from_provider(cls, conn) -> "GatewayVision":
        row = providers.resolve(conn, "vision")
        return cls(api_key=row["api_key"], base_url=row["base_url"], model=row["model"])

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
                if not isinstance(content, str):
                    # Sebagian provider mengembalikan content sebagai list blok
                    # (mis. [{"type":"text","text":"..."}]) — gabungkan teksnya.
                    try:
                        content = "".join(
                            str(b.get("text", "")) for b in content
                            if isinstance(b, dict))
                    except TypeError:
                        content = str(content)
                # Gemini/OpenRouter kadang membungkus JSON dalam blok kode
                # markdown (```json ... ```) — kupas dulu sebelum json.loads.
                import re as _re
                _m = _re.search(r"```(?:json)?\s*([\s\S]*?)\s*```", content)
                if _m:
                    content = _m.group(1)
                parsed = json.loads(content)
                return AiResult(verdict=str(parsed["verdict"]),
                                confidence=float(parsed["confidence"]),
                                evidence=tuple(parsed.get("evidence") or ()),
                                model=self.model, prompt_version=prompt_version,
                                latency_ms=int((time.monotonic() - started) * 1000))
            except (httpx.HTTPError, KeyError, ValueError, TypeError) as exc:
                # Sertakan potongan pesan asli (max 120 char): nama tipe saja
                # tidak bisa didiagnosis (mis. TypeError dari confidence:null
                # vs content:list vs evidence:str — semua "TypeError").
                detail = f"{type(exc).__name__}:{exc}".strip()
                last_error = detail[:120] if len(detail) > 120 else detail
                break
        raise GatewayError(f"vision_gagal:{last_error or 'unknown'}")


class FailoverVision:
    """Coba beberapa provider vision berurutan (mis. OpenRouter -> Google Gemini).

    Dipakai supaya satu vendor mati/quota habis tidak mematikan penilaian foto.
    `classify` hanya menaikkan GatewayError bila SEMUA provider gagal; pesannya
    menyebut tiap provider + alasan supaya bisa didiagnosis dari respons 502.
    """

    def __init__(self, clients: list[tuple[str, GatewayVision]]):
        self._clients = [c for c in clients if c[1] is not None]

    @property
    def model(self) -> str:
        return ",".join(f"{name}:{c.model}" for name, c in self._clients)

    def classify(self, image_bytes: bytes, prompt_version: str):
        errors: list[str] = []
        for name, client in self._clients:
            try:
                return client.classify(image_bytes, prompt_version)
            except Exception as exc:  # GatewayError, jaringan, skema salah
                errors.append(f"{name}={type(exc).__name__}:{exc}")
        raise GatewayError("vision_gagal:" + ("; ".join(errors) or "tidak_ada_provider"))
