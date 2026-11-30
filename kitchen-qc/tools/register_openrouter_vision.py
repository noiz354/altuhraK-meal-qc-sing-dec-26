"""Daftarkan provider vision OpenRouter murah (AT-08, P1).

Key hanya dibaca dari env (OPENROUTER_KEY di ~/.bashrc); yang masuk ke DB
hanya NAMA env (api_key_env). Tanpa hardcode secret, tanpa commit secret.

Pemakaian:
  bash -ic 'source ~/.bashrc; cd kitchen-qc && ENV=LOCAL \
    DATABASE_URL=... /path/.venv/bin/python tools/register_openrouter_vision.py'
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app import config  # noqa: E402
from app import providers, store  # noqa: E402
from app.api import create_app  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

VISION_MODEL = os.environ.get(
    "VISION_MODEL", "deepseek/deepseek-v4-flash-vision-exp"
)
PROVIDER_NAME = "openrouter-vision-AT08"


def main() -> int:
    key = os.environ.get("OPENROUTER_KEY", "")
    if not key:
        print("OPENROUTER_KEY kosong — jalankan dalam bash -ic setelah source ~/.bashrc")
        return 1

    with TestClient(create_app(vision=None, stt=None)) as c:
        listing = c.get("/v1/providers", headers={"X-Api-Key": config.QC_API_KEY})
        existing = next(
            (p for p in listing.json()["items"] if p["name"] == PROVIDER_NAME), None
        )
        if existing:
            pid = existing["id"]
            r = c.put(
                f"/v1/providers/{pid}",
                json={
                    "name": PROVIDER_NAME,
                    "kind": "openai_compatible",
                    "base_url": "https://openrouter.ai/api/v1",
                    "api_key_env": "OPENROUTER_KEY",
                    "models": {"vision": VISION_MODEL},
                    "is_default": True,
                    "enabled": True,
                },
                headers={"X-Api-Key": config.QC_API_KEY},
            )
            print("update:", r.status_code)
        else:
            r = c.post(
                "/v1/providers",
                json={
                    "name": PROVIDER_NAME,
                    "kind": "openai_compatible",
                    "base_url": "https://openrouter.ai/api/v1",
                    "api_key_env": "OPENROUTER_KEY",
                    "models": {"vision": VISION_MODEL},
                    "is_default": True,
                    "enabled": True,
                },
                headers={"X-Api-Key": config.QC_API_KEY},
            )
            print("create:", r.status_code)
            pid = r.json().get("id") if r.status_code == 201 else None
        if pid is None:
            print(r.text[:400])
            return 1
        row = r.json()
        print("provider:", row["name"], row["models"], row["default_model"], row["has_key"])
        rp = c.post(
            f"/v1/providers/{pid}/test",
            json={"model": VISION_MODEL},
            headers={"X-Api-Key": config.QC_API_KEY},
        )
        print("ping:", rp.status_code, rp.text[:400])
        return 0 if rp.status_code == 200 else 1


if __name__ == "__main__":
    raise SystemExit(main())
