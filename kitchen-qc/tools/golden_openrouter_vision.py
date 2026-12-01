"""Golden nyata AT-08: foto nyata -> POST /v1/qc/photos via provider terdaftar.

Bukan unit test (butuh kunci+DB+provider). Dijalankan manual:
  bash -ic 'source ~/.bashrc; cd kitchen-qc && ENV=LOCAL DATABASE_URL=... \
    ../.venv/bin/python tools/golden_openrouter_vision.py'
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from pathlib import Path  # noqa: E402

from app import config  # noqa: E402
from app.api import create_app  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
CASES = [
    ("real_kitchen", ROOT / "kitchen-qc/tests/fixtures/real_kitchen.jpg"),
    ("035", ROOT / "assets/5-foto-foto-kafe-dapur-kota-desa/035_cozy-coffee-shop-interior-with-warm-lighting.jpg"),
    ("036", ROOT / "assets/5-foto-foto-kafe-dapur-kota-desa/036_cozy-coffee-shop-interior-with-customers.jpg"),
    ("blur-bokeh", ROOT / "kitchen-qc/tests/fixtures/bokeh.jpg"),
]


def main() -> int:
    with TestClient(create_app(vision=None, stt=None)) as c:
        for label, path in [
            ("real_kitchen", Path("kitchen-qc/tests/fixtures/real_kitchen.jpg")),
            ("036", Path("assets/5-foto-foto-kafe-dapur-kota-desa/036_cozy-coffee-shop-interior-with-customers.jpg")),
        ]:
            if not path.exists():
                print(f"{label}: MISSING {path}")
                continue
            data = path.read_bytes()
            r = c.post(
                "/v1/qc/photos",
                headers={"X-API-Key": config.QC_API_KEY},
                files={"file": (path.name, data, "image/jpeg")},
            )
            body = r.json() if r.status_code == 200 else {}
            print(
                f"{label}: status={r.status_code} verdict={body.get('verdict')} "
                f"confidence={body.get('confidence')} gate={body.get('gate')} "
                f"model={body.get('model')} prompt_version={body.get('prompt_version')} "
                f"evidence={body.get('evidence')!r} detail={body.get('detail')}"
            )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
