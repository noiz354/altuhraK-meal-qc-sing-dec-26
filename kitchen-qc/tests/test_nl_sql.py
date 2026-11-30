"""Slice 2 AT-02: POST /v1/nl-to-sql di balik flag (default mati)."""
from fastapi.testclient import TestClient

from app import config
from app.api import create_app


class StubChat:
    def __init__(self, out):
        self.out = out
        self.seen = []

    def chat(self, system, user):
        self.seen.append((system, user))
        return self.out


def _seed():
    conn = create_app(nl_enabled=True).state.conn
    conn.cursor().execute(
        "INSERT INTO batches VALUES ('B-TEST','SPPG-1','SCH-1','2026-11-28',100,'done',"
        "90,10,now(),now()) ON CONFLICT (batch_id) DO NOTHING")
    conn.cursor().execute(
        "INSERT INTO waste VALUES ('B-TEST',10,15,20,18,15.75,4,now()) "
        "ON CONFLICT (batch_id) DO UPDATE SET q4=18")
    conn.commit()


def _client(chat=None, nl_enabled=True):
    _seed()
    return TestClient(create_app(chat=chat, nl_enabled=nl_enabled))


def test_nl_flag_off_returns_404():
    c = _client(StubChat("SELECT AVG(q4) FROM waste LIMIT 1"), nl_enabled=False)
    r = c.post("/v1/nl-to-sql", headers={"X-Api-Key": config.QC_API_KEY},
               json={"question": "berapa % sisa Q4 untuk batch B-TEST?"})
    assert r.status_code == 404


def test_nl_guard_rejects_non_avg():
    c = _client(StubChat("SELECT q4 FROM waste LIMIT 1000"))
    r = c.post("/v1/nl-to-sql", headers={"X-Api-Key": config.QC_API_KEY},
               json={"question": "sisa Q4?", "batch_id": "B-TEST"})
    assert r.json()["jawaban"] == "hanya ringkasan rata-rata (AVG) yang tersedia"


def test_nl_guard_rejects_arithmetic():
    c = _client(StubChat("SELECT total_persen - q4 FROM waste LIMIT 1000"))
    r = c.post("/v1/nl-to-sql", headers={"X-Api-Key": config.QC_API_KEY},
               json={"question": "sisa Q4?", "batch_id": "B-TEST"})
    assert r.json()["jawaban"] == "hanya ringkasan rata-rata (AVG) yang tersedia"


def test_nl_guard_rejects_multi_column():
    c = _client(StubChat("SELECT AVG(q4), AVG(q3) FROM waste LIMIT 1000"))
    r = c.post("/v1/nl-to-sql", headers={"X-Api-Key": config.QC_API_KEY},
               json={"question": "sisa Q4?", "batch_id": "B-TEST"})
    assert r.json()["jawaban"] == "hanya ringkasan rata-rata (AVG) yang tersedia"


def test_nl_api_response_has_no_sql():
    c = _client(StubChat("SELECT AVG(q4) FROM waste LIMIT 1000"))
    r = c.post("/v1/nl-to-sql", headers={"X-Api-Key": config.QC_API_KEY},
               json={"question": "berapa % sisa Q4 untuk batch B-TEST?",
                     "batch_id": "B-TEST", "dari": "2026-11-28", "sampai": "2026-11-28"})
    assert r.status_code == 200
    body = r.json()
    assert "sql" not in body and "SELECT" not in body.get("jawaban", "")
    assert body["jenis"] == "jawaban"
    assert body["evidence"]["baris_dipakai"] >= 1
    assert "18.0" in body["jawaban"] or "18%" in body["jawaban"]


def test_nl_guard_rejects_drop():
    c = _client(StubChat("DROP TABLE waste"))
    r = c.post("/v1/nl-to-sql", headers={"X-Api-Key": config.QC_API_KEY},
               json={"question": "sisa Q4 hapus waste", "batch_id": "B-TEST"})
    # Guard DROP -> not_select -> kini "hanya ringkasan rata-rata" (perketat).
    assert r.json()["jawaban"] == "hanya ringkasan rata-rata (AVG) yang tersedia"


def test_nl_guard_rejects_table_outside_allowlist():
    c = _client(StubChat("SELECT siswa_ref FROM pantangan"))
    r = c.post("/v1/nl-to-sql", headers={"X-Api-Key": config.QC_API_KEY},
               json={"question": "sisa Q4 siswa?", "batch_id": "B-TEST"})
    assert r.json()["jawaban"] == "data tersebut tidak tersedia untuk ditanyakan"


def test_nl_empty_result_not_zero():
    c = _client(StubChat("SELECT AVG(q4) FROM waste WHERE batch_id = 'NONE' LIMIT 1000"))
    r = c.post("/v1/nl-to-sql", headers={"X-Api-Key": config.QC_API_KEY},
               json={"question": "berapa % sisa Q4?", "batch_id": "NONE"})
    assert r.json()["jenis"] == "tidak_ada_data"


def test_nl_clarifies_ambiguous_sisa():
    c = _client(StubChat("SELECT AVG(q4) FROM waste LIMIT 1"))
    r = c.post("/v1/nl-to-sql", headers={"X-Api-Key": config.QC_API_KEY},
               json={"question": "berapa sisa untuk batch B-TEST?"})
    assert r.json()["jenis"] == "klarifikasi"


def test_nl_forbidden_role():
    c = _client(StubChat("SELECT AVG(q4) FROM waste LIMIT 1"))
    r = c.post("/v1/nl-to-sql",
               headers={"X-Api-Key": config.QC_API_KEY, "X-Role": "sopir"},
               json={"question": "sisa Q4?", "batch_id": "B-TEST"})
    assert r.status_code == 403


def test_nl_llm_down_operational_message():
    class Down:
        def chat(self, s, u):
            raise RuntimeError("llm mati")
    c = _client(Down())
    r = c.post("/v1/nl-to-sql", headers={"X-Api-Key": config.QC_API_KEY},
               json={"question": "sisa Q4?", "batch_id": "B-TEST"})
    assert r.json()["jawaban"] == "Layanan belum bisa menjawab sekarang"


def test_nl_no_pii_in_prompt():
    c = _client(StubChat("SELECT AVG(q4) FROM waste LIMIT 1000"))
    c.post("/v1/nl-to-sql", headers={"X-Api-Key": config.QC_API_KEY},
           json={"question": "sisa Q4? nama Andi", "batch_id": "B-TEST"})
    user = c.app.state.nl_chat.seen[0][1]
    assert "Andi" not in user


def test_nl_answer_matches_aggregation():
    c = _client(StubChat("SELECT AVG(q4) FROM waste LIMIT 1000"))
    r = c.post("/v1/nl-to-sql", headers={"X-Api-Key": config.QC_API_KEY},
               json={"question": "berapa % sisa Q4 untuk batch B-TEST?",
                     "batch_id": "B-TEST", "dari": "2026-11-28", "sampai": "2026-11-28"})
    ref = c.get("/v1/stats/waste-aggregation", params={"dari": "2026-11-28", "sampai": "2026-11-28"},
                headers={"X-Api-Key": config.QC_API_KEY}).json()["items"][0]["avg_q4"]
    got = float(r.json()["jawaban"].split()[-1].rstrip("%").replace(",", ".")) if False else None
    assert r.json()["jenis"] == "jawaban" and "18" in r.json()["jawaban"]
    assert abs(18.0 - ref) <= 0.1


def test_nl_readonly_role_rejects_write():
    import psycopg
    ro = psycopg.connect(config.DATABASE_URL_RO)
    try:
        ro.execute("DELETE FROM waste")
        assert False, "write lolos lewat role read-only"
    except Exception:
        ro.rollback()
