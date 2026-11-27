import json
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "kitchen-qc" / "tools"))

from ingest_fixture import ingest  # noqa: E402


def test_ingest_copies_and_writes_provenance(tmp_path):
    dest_dir = tmp_path / "heic"
    dest = ingest(ROOT / "kitchen-qc" / "tests" / "fixtures" / "real.heic", dest_dir,
                  note="uji pipeline")
    assert dest.exists()
    readme = (dest_dir / "README.md").read_text()
    assert readme.count(dest.name) >= 2
    assert "uji pipeline" in readme


def test_ingest_rejects_non_heic(tmp_path):
    with pytest.raises(ValueError):
        ingest(ROOT / "kitchen-qc" / "tests" / "fixtures" / "real_kitchen.jpg", tmp_path)


def test_ingest_rejects_fake_extension(tmp_path):
    fake = tmp_path / "fake.heic"
    fake.write_bytes(b"bukan heic")
    with pytest.raises(Exception):
        ingest(fake, tmp_path / "out")


def test_golden_precheck_set_has_20_cases():
    path = Path(__file__).parent / "golden" / "f01_precheck.jsonl"
    cases = [json.loads(line) for line in path.read_text().splitlines() if line.strip()]
    assert len(cases) == 20
