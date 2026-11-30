"""AT-04 Slice 1 (b): POST /v1/kitchen-logs/tts dengan log_id + stub gateway.

Pola fungsi-fungsi dari Voice_Module (base64 JSON) + Nurby normalize_text,
tanpa hardcode vendor: TTS lewat stub speak() di test, tanpa jaringan.
"""
import base64
import io
import math
import struct
import time
import wave

from fastapi.testclient import TestClient

from app import config
from app.api import _wav_duration_ms, _wav_is_valid_16k_mono, create_app
from tests.test_api_f03_voice import FakeSTT, _post, _wav


class FakeTTS:
    """Stub gateway TTS: catat teks yang dikirim, balas WAV valid 16 kHz mono."""

    def __init__(self, audio=None, delay_s=0.0, fail=False, empty=False):
        self.audio = audio
        self.delay_s = delay_s
        self.fail = fail
        self.empty = empty
        self.sent: list[str] = []
        self.calls = 0

    def speak(self, text: str, prompt_version: str = "f03-tts-v1") -> bytes:
        self.calls += 1
        self.sent.append(text)
        if self.delay_s:
            time.sleep(self.delay_s)
        if self.fail:
            from app.adapters.llm_tts import TTSError
            raise TTSError("http_500", status=500)
        if self.empty:
            return b""
        if self.audio is not None:
            return self.audio
        buf = io.BytesIO()
        with wave.open(buf, "wb") as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(16000)
            frames = b"".join(
                struct.pack("<h", int(6000 * math.sin(2 * math.pi * 440 * i / 16000)))
                for i in range(16000))
            w.writeframes(frames)
        return buf.getvalue()


def _saved_log(stt=None, transcript=None):
    """POST /voice -> (client aplikasi sama, body)."""
    stt = stt or FakeSTT(transcript=transcript or "suhu sup 62 derajat, porsi 412")
    client = TestClient(create_app(stt=stt, voice_enabled=True))
    r = client.post("/v1/kitchen-logs/voice",
                    headers={"X-API-Key": config.QC_API_KEY},
                    files={"audio": ("log.wav", _wav(1), "audio/wav")},
                    data={"sppg_id": "SPPG-01"})
    assert r.status_code == 201, r.text
    return client, r.json()


def _tts_client(stt, tts):
    app = create_app(stt=stt, tts=tts)
    return TestClient(app), app.state.conn


def test_voice_tts_two_sentences():
    c, body = _saved_log()
    tts = FakeTTS()
    c.app.state.tts_override = tts
    r = c.post("/v1/kitchen-logs/tts", headers={"X-API-Key": config.QC_API_KEY},
               json={"log_id": body["id"]})
    assert r.status_code == 200, r.text
    data = r.json()
    assert data["log_id"] == body["id"]
    # teks yang dikirim ke adapter TEpat 2 kalimat, kalimat 1 memuat isi tersimpan
    assert len(tts.sent) == 1
    from app.ml.p2_confirm import count_sentences
    assert count_sentences(data["teks_konfirmasi"]) == 2
    assert data["teks_konfirmasi"].startswith("Tercatat: ")
    assert data["teks_konfirmasi"].endswith("Catatan sudah disimpan.")
    # audio tidak kosong dan dapat didekode
    audio = base64.b64decode(data["audio_base64"])
    assert len(audio) > 0
    assert _wav_duration_ms(audio) is not None
    assert data["durasi_audio_ms"] > 0


def test_voice_tts_latency_recorded():
    c, body = _saved_log()
    tts = FakeTTS(delay_s=0.05)
    c.app.state.tts_override = tts
    r = c.post("/v1/kitchen-logs/tts", headers={"X-API-Key": config.QC_API_KEY},
               json={"log_id": body["id"]})
    assert r.status_code == 200
    data = r.json()
    assert data["latensi_ms"] >= 50  # jeda buatan terukur
    assert data["tts_ms"] >= 50
    # stt_ms dari log tersimpan ikut total_ms
    assert data["latensi_ms"] == (data["stt_ms"] or 0) + data["tts_ms"]


def test_voice_tts_audio_decodable_and_duration():
    c, body = _saved_log()
    c.app.state.tts_override = FakeTTS()
    r = c.post("/v1/kitchen-logs/tts", headers={"X-API-Key": config.QC_API_KEY},
               json={"log_id": body["id"]})
    audio = base64.b64decode(r.json()["audio_base64"])
    assert _wav_is_valid_16k_mono(audio) is True
    assert 0 < r.json()["durasi_audio_ms"] <= config.TTS_MAX_AUDIO_MS


def test_voice_tts_model_missing_502():
    # tanpa provider (registry kosong + LLM_BASE_URL kosong): 502 kode operator,
    # tanpa URL gateway/kunci, log tetap ada, teks tetap tampil
    c, body = _saved_log()
    r = c.post("/v1/kitchen-logs/tts", headers={"X-API-Key": config.QC_API_KEY},
               json={"log_id": body["id"]})
    # registry kosong di env test -> dari provider gagal
    assert r.status_code == 502
    data = r.json()
    assert data["code"] == "tts_model_not_registered"
    assert "http" not in str(data["detail"])  # tanpa URL gateway
    assert data["teks_konfirmasi"].endswith("Catatan sudah disimpan.")  # teks tetap tampil


def test_voice_tts_down_operational_message():
    c, body = _saved_log()
    c.app.state.tts_override = FakeTTS(fail=True)
    r = c.post("/v1/kitchen-logs/tts", headers={"X-API-Key": config.QC_API_KEY},
               json={"log_id": body["id"]})
    assert r.status_code == 502
    assert r.json()["code"] == "tts_gateway_unavailable"
    assert r.json()["pesan"] == "layanan belum bisa menjawab sekarang"


def test_voice_tts_empty_audio_is_gateway_failure():
    c, body = _saved_log()
    c.app.state.tts_override = FakeTTS(empty=True)
    r = c.post("/v1/kitchen-logs/tts", headers={"X-API-Key": config.QC_API_KEY},
               json={"log_id": body["id"]})
    assert r.status_code == 502
    assert r.json()["code"] == "tts_gateway_unavailable"


def test_voice_tts_log_not_found_and_forbidden():
    c, _ = _saved_log()
    c.app.state.tts_override = FakeTTS()
    r = c.post("/v1/kitchen-logs/tts", headers={"X-API-Key": config.QC_API_KEY},
               json={"log_id": "log-tidak-ada"})
    assert r.status_code == 404
    assert r.json()["code"] == "log_not_found"
    r2 = c.post("/v1/kitchen-logs/tts", headers={"X-API-Key": "salah"},
                json={"log_id": "log-tidak-ada"})
    assert r2.status_code == 401
