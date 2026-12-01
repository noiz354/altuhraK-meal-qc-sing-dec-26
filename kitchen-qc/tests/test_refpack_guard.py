"""AT-11 Slice 1: guard asal-usul (AC-1..AC-5). Fixture tmp_path, tanpa DB."""
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
GUARD = ROOT / "scripts/check_pattern_provenance.py"


def _run(tmp_path, src_lines, ref_lines, register):
    (tmp_path / "kitchen-qc").mkdir(exist_ok=True)
    (tmp_path / "frontend").mkdir(exist_ok=True)
    (tmp_path / "kitchen-qc" / "a.py").write_text(src_lines)
    ref = tmp_path / "ref"
    ref.mkdir(exist_ok=True)
    (ref / "r.py").write_text(ref_lines)
    reg = tmp_path / "reg.json"
    reg.write_text(json.dumps(register), encoding="utf-8")
    return subprocess.run(
        [sys.executable, str(GUARD), "--check", "--root", str(tmp_path),
         "--ref", str(ref), "--register", str(reg)],
        capture_output=True, text=True)


def _reg(**kw):
    e = {"pola": "p", "repo_sumber": "mbghub", "lisensi": "LGPL-3.0",
         "lisensi_status": "terverifikasi", "tipe": "pola_saja",
         "berkas_meixa": ["kitchen-qc/a.py"], "tanggal_cek": "2026-11-30"}
    e.update(kw)
    return [e]


def test_refpack_register_entries_complete(tmp_path):
    r = _run(tmp_path, "x = 1\n", "y = 2\n", _reg())
    assert r.returncode == 0, r.stdout + r.stderr


def test_refpack_register_missing_field_fails(tmp_path):
    e = _reg()[0]
    del e["lisensi"]
    r = _run(tmp_path, "x = 1\n", "y = 2\n", [e])
    assert r.returncode == 1 and "lisensi" in r.stdout


def test_refpack_register_file_missing_fails(tmp_path):
    r = _run(tmp_path, "x = 1\n", "y = 2\n", _reg(berkas_meixa=["tidak/ada.py"]))
    assert r.returncode == 1 and "tidak/ada.py" in r.stdout


def test_refpack_header_scan_detects_lgpl(tmp_path):
    r = _run(tmp_path, "GNU LESSER GENERAL PUBLIC LICENSE v3\nx=1\n", "y=2\n", _reg())
    assert r.returncode == 1 and "kitchen-qc/a.py:1" in r.stdout


def test_refpack_header_scan_detects_agpl_spdx(tmp_path):
    r = _run(tmp_path, "SPDX-License-Identifier: AGPL-3.0\nx=1\n", "y=2\n", _reg())
    assert r.returncode == 1


def test_refpack_header_scan_ignores_node_modules_and_lockfiles(tmp_path):
    (tmp_path / "frontend").mkdir(exist_ok=True, parents=True)
    (tmp_path / "frontend" / "package-lock.json").write_text("GNU AFFERO GENERAL PUBLIC LICENSE\n")
    (tmp_path / "kitchen-qc" / "node_modules").mkdir(exist_ok=True, parents=True)
    (tmp_path / "kitchen-qc" / "node_modules" / "evil.py").write_text("GNU AFFERO GENERAL PUBLIC LICENSE\n")
    r = _run(tmp_path, "x = 1\n", "y = 2\n", _reg())
    assert r.returncode == 0, r.stdout


def test_refpack_header_scan_clean_tree_passes(tmp_path):
    r = _run(tmp_path, "x = 1\nprint(x)\n", "y = 2\n", _reg())
    assert r.returncode == 0 and "OK" in r.stdout


def test_refpack_copy_scan_detects_verbatim_block(tmp_path):
    block = "".join(f"line({i})   \n" for i in range(9))
    r = _run(tmp_path, block, block, _reg())
    assert r.returncode == 1 and "verbatim" in r.stdout


def test_refpack_copy_scan_ignores_short_overlap(tmp_path):
    block = "".join(f"line({i})\n" for i in range(5))
    r = _run(tmp_path, block, block, _reg())
    assert r.returncode == 0, r.stdout


def test_refpack_copy_scan_normalizes_whitespace(tmp_path):
    block = "".join(f"  f( {i} )\n" for i in range(9))
    tight = "".join(f"f({i})\n" for i in range(9))
    r = _run(tmp_path, block, tight, _reg())
    assert r.returncode == 1


def test_refpack_unverified_license_pola_saja_only(tmp_path):
    ok = _run(tmp_path, "x=1\n", "y=2\n",
              _reg(lisensi="ISC (README; tanpa LICENSE)", lisensi_status="tidak_terverifikasi"))
    assert ok.returncode == 0
    bad = _run(tmp_path, "x=1\n", "y=2\n",
               _reg(lisensi_status="tidak_terverifikasi", tipe="salinan_dengan_atribusi",
                    disetujui_owner=True))
    assert bad.returncode == 1 and "pola_saja" in bad.stdout


def test_refpack_copy_entry_requires_notice_and_owner(tmp_path):
    base = _reg(lisensi="MIT", lisensi_status="terverifikasi",
                tipe="salinan_dengan_atribusi", disetujui_owner=False)
    assert _run(tmp_path, "x=1\n", "y=2\n", base).returncode == 1
    base[0]["disetujui_owner"] = True
    assert _run(tmp_path, "x=1\n", "y=2\n", base).returncode == 1  # tanpa NOTICE
    (tmp_path / "NOTICE").write_text("salinan dari MIT\n")
    assert _run(tmp_path, "x=1\n", "y=2\n", base).returncode == 0


def test_refpack_lgpl_entry_pola_saja_only(tmp_path):
    assert _run(tmp_path, "x=1\n", "y=2\n", _reg(tipe="salinan_dengan_atribusi")).returncode == 1


def test_refpack_guard_exit_codes(tmp_path):
    good = _run(tmp_path, "x=1\n", "y=2\n", _reg())
    bad = _run(tmp_path, "GNU LESSER GENERAL PUBLIC LICENSE\n", "y=2\n", _reg())
    assert (good.returncode, bad.returncode) == (0, 1)


def test_refpack_guard_zero_files_scanned_exit_2(tmp_path):
    (tmp_path / "kitchen-qc").mkdir(exist_ok=True)
    (tmp_path / "kitchen-qc" / "a.py").write_text("x=1\n")
    # hapus semua berkas sumber -> 0 berkas dipindai -> exit 2
    for f in (tmp_path / "kitchen-qc").glob("*"):
        f.unlink()
    ref = tmp_path / "ref"
    reg = tmp_path / "reg.json"
    reg.write_text(json.dumps(_reg(berkas_meixa=[])), encoding="utf-8")
    r = subprocess.run([sys.executable, str(GUARD), "--check", "--root", str(tmp_path),
                        "--ref", str(ref), "--register", str(reg)], capture_output=True, text=True)
    assert r.returncode == 2 and "0" in r.stdout


def test_refpack_guard_reference_missing_exit_2(tmp_path):
    (tmp_path / "kitchen-qc").mkdir(exist_ok=True)
    (tmp_path / "kitchen-qc" / "a.py").write_text("x=1\n")
    reg = tmp_path / "reg.json"
    reg.write_text(json.dumps(_reg()), encoding="utf-8")
    r = subprocess.run([sys.executable, str(GUARD), "--check", "--root", str(tmp_path),
                        "--ref", str(tmp_path / "tak-ada"), "--register", str(reg)],
                       capture_output=True, text=True)
    assert r.returncode == 2 and "tidak dapat" in r.stdout
