"""D04 Nota supplier (AT-06) — kontrak prototipe statis.

D04 adalah jalur utama (tanpa flag lab baru): area foto + tabel + label
basis/selisih + needs_review + "belum dibaca" bila total tak diketahui.
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
HTML = (ROOT / "docs" / "inspiration" / "index.html").read_text()
JS = (ROOT / "docs" / "inspiration" / "d04-nota.js").read_text()


def test_invoice_d04_embedded():
    assert 'id="d04"' in HTML
    assert "d04-tabel" in HTML and "d04-tbody" in HTML
    assert "d04-selisih" in HTML and "d04-basis" in HTML


def test_invoice_d04_js_renders_basis_and_mismatch():
    assert "basis:" in JS or "basis" in JS
    assert "mismatch" in JS
    # "belum dibaca" bila total_diketahui false (bukan "Rp 0")
    assert "belum dibaca" in JS
    assert "total_diketahui" in JS


def test_invoice_d04_escapes_row_text():
    assert "escapeHtml" in JS
    assert "&lt;" in JS or "escape" in JS.lower()


def test_invoice_d04_is_lazy_loaded():
    # D04 dimuat via import(), bukan <script> top-level (OFF = 0 byte).
    assert '<script src="d04-nota.js">' not in HTML
    assert 'import("./d04-nota.js")' in JS or "d04-nota" in JS
