"""Daftarkan provider chat+router mistral-nemo OpenRouter (P1).

Key hanya dari env (OPENROUTER_KEY); ke DB hanya NAMA env. Tanpa hardcode secret.
Pemakaian: bash -ic 'source ~/.bashrc; cd repo && env ENV=LOCAL DATABASE_URL=... \
  .venv/bin/python kitchen-qc/tools/register_openrouter_chat.py'
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app import config  # noqa: E402
from app.api import create_app  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

CHAT_MODEL = os.environ.get("CHAT_MODEL", "mistralai/mistral-nemo")
PROVIDER_NAME = "openrouter-mistral-chat"
MODELS = {"chat": CHAT_MODEL, "router": CHAT_MODEL}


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
        payload = {
            "name": PROVIDER_NAME,
            "kind": "openai_compatible",
            "base_url": "https://openrouter.ai/api/v1",
            "api_key_env": "OPENROUTER_KEY",
            "models": MODELS,
            "is_default": True,
            "enabled": True,
        }
        if existing:
            pid = existing["id"]
            r = c.put(f"/v1/providers/{pid}", json=payload,
                      headers={"X-Api-Key": config.QC_API_KEY})
            print("update:", r.status_code)
        else:
            r = c.post("/v1/providers", json=payload,
                       headers={"X-Api-Key": config.QC_API_KEY})
            print("create:", r.status_code)
            pid = r.json().get("id") if r.status_code == 201 else None
        if pid is None:
            print(r.text[:400])
            return 1
        row = r.json()
        print("provider:", row["name"], row["models"], row["default_model"], row["has_key"])
        rp = c.post(f"/v1/providers/{pid}/test", json={"model": CHAT_MODEL},
                    headers={"X-Api-Key": config.QC_API_KEY})
        print("ping:", rp.status_code, rp.text[:400])
        return 0 if rp.status_code == 200 else 1


if __name__ == "__main__":
    raise SystemExit(main())
