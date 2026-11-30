import io
import wave

from fastapi.testclient import TestClient

from app import config
from app.ai_contract import AiResult
from app.api import create_app
from app.store import verify_chain


def _wav(seconds: float, rate: int = 8000, loud: bool = True) -> bytes:
    """WAV mono 16-bit; loud=True memberi sine (RMS > gate AC-3) agar test lama
    tidak dianggap hening. Test AC-3 eksplisit memakai loud=False."""
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        if loud:
            import math, struct
            frames = b"".join(
                struct.pack("<h", int(8000 * math.sin(2 * math.pi * 440 * i / rate)))
                for i in range(int(rate * seconds)))
            w.writeframes(frames)
        else:
            w.writeframes(b"\x00\x00" * int(rate * seconds))
    return buf.getvalue()


FIELDS = {"suhu_c": 62, "porsi": 412, "menu": "nasi ayam", "kategori": "operasional",
          "gejala": [], "jumlah_korban": None, "sekolah": None, "severity": None,
          "evidence": ["suhu sup enam puluh dua derajat"]}


class FakeSTT:
    def __init__(self, transcript="suhu sup enam puluh dua derajat, porsi empat ratus dua belas",
                 fields=None, fail=False):
        self.transcript = transcript
        self.fields = FIELDS if fields is None else fields
        self.fail = fail
        self.calls = 0

    def transcribe(self, audio_bytes, filename, content_type=""):
        self.calls += 1
        if self.fail:
            from app.adapters.llm_stt import STTError
            raise STTError("http_500")
        return self.transcript

    def extract(self, transcript, prompt_version):
        return AiResult(verdict=self.fields.get("kategori") or "needs_review",
                        confidence=0.0, evidence=tuple(self.fields.get("evidence") or ()),
                        model="fake-chat", prompt_version=prompt_version), self.fields


def _post(stt, data=None, name="log.wav", sppg_id="SPPG-01", key=None):
    client = TestClient(create_app(stt=stt, voice_enabled=True))
    headers = {"X-API-Key": key or config.QC_API_KEY}
    return client.post("/v1/kitchen-logs/voice", headers=headers,
                       files={"audio": (name, data if data is not None else _wav(1),
                                        "audio/wav")},
                       data={"sppg_id": sppg_id})


def test_voice_without_api_key_is_401():
    assert _post(FakeSTT(), key="salah").status_code == 401


def test_voice_wrong_format_is_415_and_never_calls_stt():
    stt = FakeSTT()
    assert _post(stt, name="log.mp3").status_code == 415
    assert stt.calls == 0


def test_voice_over_8mb_is_413(monkeypatch):
    monkeypatch.setattr(config, "MAX_UPLOAD_MB", 0)
    response = _post(FakeSTT(), data=b"x" * 10)
    assert response.status_code == 413
    assert response.json() == {"error": "max_120s_8_mb"}


def test_voice_wav_over_120_seconds_is_413():
    response = _post(FakeSTT(), data=_wav(121))
    assert response.status_code == 413
    assert response.json() == {"error": "max_120s_8_mb"}


def test_voice_missing_sppg_id_is_422():
    client = TestClient(create_app(stt=FakeSTT(), voice_enabled=True))
    response = client.post("/v1/kitchen-logs/voice",
                           headers={"X-API-Key": config.QC_API_KEY},
                           files={"audio": ("log.wav", _wav(1), "audio/wav")})
    assert response.status_code == 422


def test_voice_returns_numbers_not_words():
    response = _post(FakeSTT())
    body = response.json()
    assert response.status_code == 201
    assert body["suhu_c"] == 62 and isinstance(body["suhu_c"], int)
    assert body["porsi"] == 412 and body["menu"] == "nasi ayam"
    assert body["kategori"] == "operasional"
    assert body["gate"] == "needs_review"          # A1: STT tidak memberi skor keyakinan
    assert body["duration_checked"] is True
    assert body["evidence"]


def test_voice_ogg_skips_duration_check():
    response = _post(FakeSTT(), data=b"OggS" + b"\x00" * 200, name="log.ogg")
    body = response.json()
    assert response.status_code == 201
    assert body["duration_checked"] is False


def test_voice_stt_failure_is_502_not_fake_success():
    response = _post(FakeSTT(fail=True))
    assert response.status_code == 502
    assert response.json() == {"error": "stt_gagal"}


def test_voice_writes_audit_chain():
    client = TestClient(create_app(stt=FakeSTT(), voice_enabled=True))
    client.post("/v1/kitchen-logs/voice", headers={"X-API-Key": config.QC_API_KEY},
                files={"audio": ("log.wav", _wav(1), "audio/wav")},
                data={"sppg_id": "SPPG-01"})
    assert verify_chain(client.app.state.conn) is True
