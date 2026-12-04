"""Kontrak seksi Keputusan waste (Opsi C) + deduplikasi api.js/api.ts.

Menangkap regresi 2026-12-02: file API owner ganda, error generik, JSON mentah,
form tanpa kunci waste, tanpa konfirmasi, eksperimen campur data nyata.
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "frontend" / "owner" / "src"
APP = (SRC / "App.tsx").read_text()
API = (SRC / "api.ts").read_text()
PANEL = (SRC / "WasteDecisionPanel.tsx").read_text()
SUPPLY = (SRC / "WasteSupplyExperiment.tsx").read_text()
VAL = (SRC / "wasteDecisions.ts").read_text()


def test_owner_api_single_source():
    # api.js dihapus 2026-12-02; semua impor ke api.ts (runtime Vite + typecheck).
    assert not (SRC / "api.js").exists(), "api.js harus sudah dihapus"
    assert '"./api.ts"' in (SRC / "App.tsx").read_text()
    assert '"./api.ts"' in (SRC / "SupplierDashboard.tsx").read_text()
    assert "acknowledgeIncident" in API and "confirmSignal" in API  # dibawa dari api.js
    assert "listSchools" in API


def test_owner_api_error_envelope():
    # Kode backend tidak boleh hilang: envelope {"detail": "<kode>"} -> ApiError.
    assert "class ApiError" in API and "readError" in API
    # Kompatibel cek lama: saveSetting tidak lagi throw "403" string,
    # readError memetakan detail "403" -> code "403".
    assert 'throw new Error("403")' not in API
    assert '"403"' in API


def test_owner_decision_uses_typed_api():
    assert "WasteDecisionBody" in API and "WasteDecision" in API
    assert "WastePredictionAlias" in API and "WasteSupplyPrediction" in API
    assert '"./api.ts"' in PANEL and "WasteDecisionBody" in PANEL
    assert '"./api.ts"' in SUPPLY


def test_owner_decision_no_raw_json_dump():
    # P1: tidak ada lagi JSON.stringify keputusan/prediksi di App.tsx.
    assert "onCreateDecision" not in APP and "onListDecisions" not in APP
    assert "onPredict" not in APP and "decForm" not in APP and "predHist" not in APP
    assert "WasteDecisionPanel" in APP and "WasteSupplyExperiment" in APP


def test_owner_decision_panel_contract():
    # Opsi C: badge waste, kunci jenis-taken, kunci waste-belum-dicatat, Sheet konfirmasi.
    for s in ("waste tercatat", "waste belum dicatat", "waste_belum_dicatat",
              "Tinjau &amp; catat", "Catat permanen", "keputusan_sudah_ada"):
        assert s in PANEL, s
    assert "formatWaktuWIB" in PANEL and "Asia/Jakarta" in VAL
    assert "PUT ditolak 405" in PANEL


def test_owner_supply_experiment_isolated():
    # Eksperimen: <details>, sembunyi saat 404, error inline, bukan JSON mentah.
    assert "<details>" in SUPPLY and "Eksperimen" in SUPPLY
    assert "not_found" in SUPPLY and "setHidden(true)" in SUPPLY
    assert "bukan JSON array valid" in SUPPLY


def test_owner_validation_rules():
    # Aturan validasi: 3 jenis, item = batch_id atau waste:*, maks 20, 409 refetch.
    # + pesan not_found/db untuk panel detail (kasus DB dev di-reset).
    for s in ("revisi_menu", "pertahankan_menu", "perlu_data_tambahan", '"waste:"',
              "Maksimal 20", "keputusan_sudah_ada", "waste_belum_dicatat",
              "evidence_tidak_milik_batch", "forbidden_role",
              "DB dev baru di-reset", "db_unavailable", "invalid_api_key"):
        assert s in VAL, s


def test_owner_detail_panel_contract():
    # P1 audit screenshot: auto-load, tabel manusiawi, triase advisory, state penuh.
    DETAIL = (SRC / "WasteBatchDetailPanel.tsx").read_text()
    for s in ("useEffect(load, [batchId])", "Muat ulang", "Salin ID",
              "Detail tidak dapat dimuat", "Triase belum tersedia",
              "belum punya foto QC", "Coba lagi", "Hasil AI hanya saran",
              "Pilih batch", "toUserMessage", "STATUS_LABEL", "Belum dicatat",
              "rounded-md", "mt-2"):
        assert s in DETAIL, s
    assert "JSON.stringify" not in DETAIL, "detail/triase tidak boleh JSON mentah"
    assert "WasteBatchDetailPanel" in APP
    assert "onDetail" not in APP and "onTriage" not in APP
    assert "detailOut" not in APP and "triageOut" not in APP
    assert '"./api.ts"' in DETAIL
