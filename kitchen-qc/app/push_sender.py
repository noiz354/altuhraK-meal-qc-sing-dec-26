"""Pengirim Web Push server (Q-adopt-01, 2026-12-01).

Tanpa VAPID_PUBLIC_KEY/VAPID_PRIVATE_KEY di env, modul ini no-op (returns 0)
sehingga polling /v1/notifications tetap menjadi jalur utama. Secret hanya
dari env (P2). Subscription 404/410 dihapus dari DB (mirip lib/push.ts BARANGAY).
"""
from __future__ import annotations

import json

from . import config, store


def is_configured() -> bool:
    return bool(config.VAPID_PUBLIC_KEY and config.VAPID_PRIVATE_KEY)


def vapid_sub() -> str:
    """Sub (contact) untuk VAPID; default mailto:ops@mealqc.local."""
    return config.VAPID_SUBJECT or "mailto:ops@mealqc.local"


def send_push(user_id: str, title: str, body: str, url: str = "/") -> dict:
    """Kirim push ke user; return {sent, failed, expired}."""
    if not is_configured():
        return {"sent": 0, "failed": 0, "expired": 0, "disabled": True}
    try:
        from pywebpush import WebPushException, webpush
    except ImportError:
        return {"sent": 0, "failed": 0, "expired": 0, "disabled": True}

    conn = store.connect()
    try:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT endpoint, subscription FROM push_subscriptions WHERE user_id = %s",
                (user_id,),
            )
            rows = cur.fetchall()
    finally:
        conn.close()

    sent = failed = expired = 0
    payload = json.dumps({"title": title, "body": body, "url": url})
    for endpoint, sub in rows:
        info = sub if isinstance(sub, dict) else json.loads(sub)
        try:
            webpush(
                subscription_info=info,
                data=payload,
                vapid_private_key=config.VAPID_PRIVATE_KEY,
                vapid_claims={"sub": vapid_sub()},
            )
            sent += 1
        except WebPushException as e:
            code = getattr(e, "response", None)
            status = getattr(code, "status_code", None)
            if status in (404, 410):
                expired += 1
                conn = store.connect()
                try:
                    with conn.cursor() as cur:
                        cur.execute(
                            "DELETE FROM push_subscriptions WHERE endpoint = %s", (endpoint,)
                        )
                    conn.commit()
                finally:
                    conn.close()
            else:
                failed += 1
        except Exception:
            failed += 1
    return {"sent": sent, "failed": failed, "expired": expired}
