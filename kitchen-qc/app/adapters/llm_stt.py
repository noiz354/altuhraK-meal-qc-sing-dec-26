"""Client STT + ekstraksi log dapur kompatibel-OpenAI (F03).

Model lokal hanya bila owner menyetujui (P1). Test memakai httpx.MockTransport; tidak menyentuh
jaringan. Kegagalan STT dikembalikan sebagai error ke pemanggil (bukan
transcript kosong), supaya petugas tahu laporannya tidak tercatat.
"""
from __future__ import annotations

import json
import time

import httpx

from app import providers
from app.ai_contract import AiResult

EXTRACT_SYSTEM = (
    "Kamu mengekstrak log dapur dari transkrip laporan petugas. Jawab HANYA JSON: "
    '{"suhu_c":number|null,"porsi":int|null,"menu":string|null,'
    '"kategori":"operasional|kesehatan|insiden","gejala":[string],'
    '"jumlah_korban":int|null,"sekolah":string|null,"severity":1|2|3|4|null,'
    '"evidence":[string]}. '
    "Angka wajib bilangan, bukan kata. evidence wajib mengutip potongan transkrip; "
    "tanpa bukti kembalikan evidence kosong."
)


class STTError(RuntimeError):
    """STT gagal setelah retry — jangan diam-diam jadi transcript kosong."""


class GatewaySTT:
    def __init__(self, api_key: str, base_url: str | None = None, model: str | None = None,
                 chat_model: str | None = None, timeout: float = 60.0,
                 transport: httpx.BaseTransport | None = None, sleep=time.sleep):
        self.api_key = api_key
        self.base_url = (base_url or "").rstrip("/")
        self.model = model or ""
        self.chat_model = chat_model or ""
        self._sleep = sleep
        self._client = httpx.Client(timeout=timeout, transport=transport)

    @classmethod
    def from_provider(cls, conn) -> "GatewaySTT":
        row = providers.resolve(conn, "stt")
        try:
            chat_row = providers.resolve(conn, "chat")
            chat_model = chat_row["model"]
        except providers.ProviderError:
            chat_model = row["model"]
        return cls(api_key=row["api_key"], base_url=row["base_url"], model=row["model"],
                   chat_model=chat_model)

    def transcribe(self, audio_bytes: bytes, filename: str,
                   content_type: str = "application/octet-stream") -> str:
        last_error = ""
        for attempt in range(3):
            try:
                response = self._client.post(
                    f"{self.base_url}/audio/transcriptions",
                    headers={"Authorization": f"Bearer {self.api_key}"},
                    files={"file": (filename, audio_bytes, content_type)},
                    data={"model": self.model, "language": "id"})
                if response.status_code >= 500:
                    last_error = f"http_{response.status_code}"
                    if attempt < 2:
                        self._sleep(2 if attempt == 0 else 6)
                        continue
                    break
                response.raise_for_status()
                return str(response.json().get("text") or "").strip()
            except (httpx.HTTPError, ValueError) as exc:
                last_error = type(exc).__name__
                break
        raise STTError(last_error or "stt_gagal")

    def extract(self, transcript: str, prompt_version: str) -> tuple[AiResult, dict]:
        started = time.monotonic()
        payload = {
            "model": self.chat_model,
            "temperature": 0,
            "messages": [
                {"role": "system", "content": EXTRACT_SYSTEM},
                {"role": "user", "content": f"prompt_version={prompt_version}\n\n{transcript}"},
            ],
        }
        try:
            response = self._client.post(f"{self.base_url}/chat/completions",
                                         headers={"Authorization": f"Bearer {self.api_key}"},
                                         json=payload)
            response.raise_for_status()
            parsed = json.loads(response.json()["choices"][0]["message"]["content"])
        except (httpx.HTTPError, KeyError, ValueError, TypeError):
            return AiResult(verdict="needs_review", confidence=0.0, evidence=(),
                            model=self.chat_model, prompt_version=prompt_version,
                            latency_ms=int((time.monotonic() - started) * 1000)), {}
        # Ekstraksi terstruktur tanpa skor keyakinan dari model -> 0.0, selalu needs_review (A1).
        return AiResult(verdict=str(parsed.get("kategori") or "needs_review"),
                        confidence=0.0,
                        evidence=tuple(parsed.get("evidence") or ()),
                        model=self.chat_model, prompt_version=prompt_version,
                        latency_ms=int((time.monotonic() - started) * 1000)), parsed
