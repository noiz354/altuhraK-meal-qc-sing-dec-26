"""Gateway vision AT-06 — nota supplier dibaca per baris (F04/F20/F26).

Tiru protokol `LLMClient.generate_json` dari `adopt/dokudata/pipeline/llm.py`:
satu method `extract_invoice()` yang mengembalikan JSON terstruktur yang
divalidasi skema ketat di pemanggil (`api.py`). Transport: gateway
OpenAI-compatible (P1) — bukan Anthropic SDK. Model diganti lewat registry
provider (`providers.resolve(conn, "vision")`), tanpa hardcode.

Hasil valid (skema ketat):
    {
      "klasifikasi": "nota" | "bukan_nota",
      "supplier_teks": str | null,
      "total_tercetak": str | null,
      "rows": [ { "nama": str, "qty": str|number|null,
                  "unit": str|null, "harga_satuan": str|null,
                  "total": str|null, "confidence": float|null }, ... ]
    }
Angka moneter diminta sebagai **string apa adanya**; parse+hitung di server
(`invoice_rules.py`). Field asing dibuang oleh skema (AC-11).
"""

from __future__ import annotations

import base64
import json
import time

import httpx

from app import providers

INVOICE_SYSTEM = (
    "Kamu pembaca nota supplier Indonesia. Jawab HANYA JSON dengan skema: "
    '{"klasifikasi":"nota|bukan_nota","supplier_teks":"str|null",'
    '"total_tercetak":"str|null","rows":[{"nama":"str","qty":"str|number|null",'
    '"unit":"str|null","harga_satuan":"str|null","total":"str|null",'
    '"confidence":0..1|null}]}. '
    "Angka tulis apa adanya seperti tercetak (mis. \"12.500\"); jangan "
    "menerjemahkan, jangan menebak: yang tidak terbaca tulis null."
)


class VisionError(RuntimeError):
    """Gateway vision tidak bisa dipakai (matikan/timeout/output invalid)."""

    def __init__(self, code: str, detail: str = ""):
        super().__init__(code)
        self.code = code
        self.detail = detail or code


class InvoiceVisionResult:
    """Hasil mentah gateway — dipARSE dan dihitung server, bukan diadapter."""

    def __init__(self, data: dict, model: str = "", latency_ms: int = 0):
        self.data = data if isinstance(data, dict) else {}
        self.model = model
        self.latency_ms = latency_ms

    @property
    def supplier(self) -> str | None:
        v = self.data.get("supplier_teks")
        return v if isinstance(v, str) and v.strip() else None

    @property
    def total_tercetak_raw(self) -> str | None:
        v = self.data.get("total_tercetak")
        if v is None:
            return None
        return str(v)

    @property
    def rows_raw(self) -> list[dict]:
        rows = self.data.get("rows")
        return rows if isinstance(rows, list) else []


class GatewayVisionInvoice:
    """Membaca nota per baris via gateway OpenAI-compatible. Klien bisa
    disuntik untuk test (pola `FakeVision` di F01), tanpa jaringan."""

    def __init__(self, api_key: str, base_url: str | None = None, model: str | None = None,
                 timeout: float = 30.0, transport: httpx.BaseTransport | None = None,
                 sleep=time.sleep):
        self.api_key = api_key
        self.base_url = (base_url or "").rstrip("/")
        self.model = model or ""
        self._sleep = sleep
        self._client = httpx.Client(timeout=timeout, transport=transport)

    @classmethod
    def from_provider(cls, conn) -> "GatewayVisionInvoice":
        row = providers.resolve(conn, "vision")
        return cls(api_key=row["api_key"], base_url=row["base_url"], model=row["model"])

    def _payload(self, image_bytes: bytes, prompt_version: str) -> dict:
        image = base64.b64encode(image_bytes).decode()
        return {
            "model": self.model,
            "temperature": 0,
            "messages": [
                {"role": "system", "content": INVOICE_SYSTEM},
                {"role": "user", "content": [
                    {"type": "text", "text": f"prompt_version={prompt_version}"},
                    {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{image}"}},
                ]},
            ],
        }

    def extract_invoice(self, image_bytes: bytes, prompt_version: str) -> InvoiceVisionResult:
        """Baca nota -> JSON skema ketat.

        Kegagalan -> `VisionError` dengan code:
        - `vision_gateway_unavailable` (http >= 500 setelah retry, atau koneksi gagal)
        - `vision_timeout` (timeout)
        - `vision_output_invalid` (bukan JSON / bukan dict)
        """
        started = time.monotonic()
        payload = self._payload(image_bytes, prompt_version)
        last_error: Exception | None = None
        for attempt in range(3):
            try:
                response = self._client.post(
                    f"{self.base_url}/chat/completions",
                    headers={"Authorization": f"Bearer {self.api_key}"},
                    json=payload,
                )
                if response.status_code >= 500:
                    last_error = RuntimeError(f"http_{response.status_code}")
                    if attempt < 2:
                        self._sleep(2 if attempt == 0 else 6)
                        continue
                    raise VisionError("vision_gateway_unavailable",
                                      f"gateway http_{response.status_code}")
                response.raise_for_status()
                content = response.json()["choices"][0]["message"]["content"]
                parsed = json.loads(content)
                if not isinstance(parsed, dict):
                    raise VisionError("vision_output_invalid", "output bukan objek JSON")
                return InvoiceVisionResult(parsed, model=self.model,
                                            latency_ms=int((time.monotonic() - started) * 1000))
            except VisionError:
                raise
            except httpx.TimeoutException as exc:
                raise VisionError("vision_timeout", "gateway timeout") from exc
            except json.JSONDecodeError as exc:
                raise VisionError("vision_output_invalid", "output bukan JSON valid") from exc
            except (httpx.HTTPError, KeyError, ValueError, TypeError) as exc:
                raise VisionError("vision_gateway_unavailable", type(exc).__name__) from exc
        raise VisionError("vision_gateway_unavailable",
                          type(last_error).__name__ if last_error else "unknown")
