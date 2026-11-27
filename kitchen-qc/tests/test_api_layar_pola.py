from app.api_layar.batch import BatchStateMachine, InvalidTransition
from app.offline.queue import Outbox
from app.coldchain.webhook import sign, verify
from app.sop.retriever import search

def test_batch_can():
    m = BatchStateMachine()
    assert m.can("dikirim", "diterima")
    assert not m.can("dikirim", "dibalikkan")
    try:
        m.check("dikirim", "dibalikkan")
        raise AssertionError("harus InvalidTransition")
    except InvalidTransition:
        pass

def test_outbox_retry_backoff():
    o = Outbox()
    o.enqueue("Q-1", "POST", "/v1/batches/x/transitions", {"to": "diterima"})
    delay = o.bump("Q-1")
    assert delay == 2
    o.ack("Q-1")
    assert len(o.q) == 0

def test_webhook_hmac():
    raw = b'{"batch_id":"b1","suhu_c":9.0,"ts":"2026-11-28T00:00:00Z"}'
    sig = sign("s3cr3t", raw)
    assert verify("s3cr3t", raw, sig, 1700000000, now=1700000000)
    assert not verify("s3cr3t", raw, "sha256=" + "0"*64, 1700000000, now=1700000000)
    assert not verify("s3cr3t", raw, sig, 1700000000, now=1700000000 + 301)

def test_sop_empty_corpus_found_false():
    top, found = search([], "ayam halal")
    assert found is False
    assert top == []

def test_sop_keyword_hit():
    corpus = [
        "Ayam harus halal dan bersertifikat MUI untuk dapur SPPG.",
        "Suhu penyimpanan ayam dingin maksimal 8 derajat.",
    ]
    top, found = search(corpus, "ayam halal")
    assert found is True
    assert len(top) >= 1
    assert "halal" in top[0][0].lower()
