"""Q-adopt-01 — notifikasi in-app + push subscriptions (GET/POLL, mark-read, subscribe)."""
import uuid

import pytest
from fastapi.testclient import TestClient

from app import config, store
from app.api import create_app


def _client():
    return TestClient(create_app())


def _kc():
    return {"X-Api-Key": config.QC_API_KEY}


def _seed_notification(user_id="semua", title="Tes notif"):
    conn = store.connect()
    try:
        nid = uuid.uuid4().hex
        with conn.cursor() as cur:
            cur.execute(
                "INSERT INTO notifications (id, user_id, title, body, url, read, created_at) "
                "VALUES (%s,%s,%s,%s,%s,FALSE,%s)",
                (nid, user_id, title, "isi", "/medis", store._now()),
            )
        conn.commit()
        return nid
    finally:
        conn.close()


def test_list_notifications_empty():
    # user_id unik → kosong (alasan: user isolation)
    c = _client()
    r = c.get("/v1/notifications", headers={**_kc(), "X-User": f"empty-{uuid.uuid4().hex[:6]}"})
    assert r.status_code == 200
    assert r.json()["items"] == []


def test_list_notifications_401_without_key():
    c = _client()
    assert c.get("/v1/notifications").status_code == 401


def test_mark_read_and_list():
    user = f"user-{uuid.uuid4().hex[:6]}"
    hdr = {**_kc(), "X-User": user}
    nid = _seed_notification(user_id=user, title="Baca saya")
    c = _client()
    r = c.post(f"/v1/notifications/{nid}/read", headers=_kc())
    assert r.status_code == 200
    assert r.json() == {"id": nid, "read": True}
    items = c.get("/v1/notifications", headers=hdr).json()["items"]
    row = [i for i in items if i["id"] == nid][0]
    assert row["read"] is True
    assert row["title"] == "Baca saya"
    assert c.post("/v1/notifications/nonexistent/read", headers=_kc()).status_code == 404
    # bersihkan
    conn = store.connect()
    try:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM notifications WHERE id=%s", (nid,))
        conn.commit()
    finally:
        conn.close()


def test_push_subscribe_validation():
    c = _client()
    # endpoint tidak https → 422
    bad = c.post("/v1/push/subscribe", headers=_kc(), json={"endpoint": "http://x.example"})
    assert bad.status_code == 422
    good = c.post(
        "/v1/push/subscribe", headers=_kc(),
        json={"endpoint": "https://fcm.example/abc", "keys": {"p256dh": "x", "auth": "y"}},
    )
    assert good.status_code == 200
    assert good.json() == {"ok": True}
    conn = store.connect()
    try:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM push_subscriptions WHERE endpoint=%s", ("https://fcm.example/abc",))
        conn.commit()
    finally:
        conn.close()


def test_push_sender_disabled_without_vapid():
    from app import push_sender

    monkey = pytest.MonkeyPatch()
    monkey.setattr(push_sender.config, "VAPID_PUBLIC_KEY", "")
    monkey.setattr(push_sender.config, "VAPID_PRIVATE_KEY", "")
    assert push_sender.is_configured() is False
    assert push_sender.send_push("nobody", "t", "b") == {
        "sent": 0, "failed": 0, "expired": 0, "disabled": True,
    }
