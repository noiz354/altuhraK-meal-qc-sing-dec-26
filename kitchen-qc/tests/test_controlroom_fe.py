"""AT-05 Slice 3 FE — kontrak panel X01 (BE kunci kontrak, FE render)."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
APP = ROOT / "frontend" / "owner" / "src" / "App.tsx"
API = ROOT / "frontend" / "owner" / "src" / "api.js"


def test_controlroom_x01_panel_all_normal_shows_status():
    src = APP.read_text()
    assert 'data-testid="controlroom-panel"' in src
    assert 'ringkasan === "semua_normal"' in src
    assert "Semua normal" in src
    assert "Diperbarui" in src


def test_controlroom_panel_groups_and_order():
    src = APP.read_text()
    for label in ("Perlu respons", "Tanpa data", "Sedang ditangani", "Normal"):
        assert label in src
    assert src.index("Perlu respons") < src.index("Tanpa data") < src.index("Sedang ditangani") < src.index("Normal")


def test_controlroom_panel_stale_data_banner():
    src = APP.read_text()
    assert "Data mungkin usang sejak" in src
    assert "30000" in src  # 2 interval refresh 15 dtk


def test_controlroom_ack_failure_not_shown_as_acked_fe():
    src = APP.read_text()
    assert "Pengakuan belum tersimpan, coba lagi" in src
    # tombol tidak mengubah label sebelum sukses: status hanya dari server
    assert 'disabled={acking === inc.incident_id || inc.pengakuan === "sudah"}' in src


def test_controlroom_recipient_and_next_escalation_shown_fe():
    src = APP.read_text()
    assert "Penerima:" in src
    assert "inc.penerima_saat_ini" in src
    assert "inc.eskalasi_label" in src


def test_controlroom_api_hook_polling():
    src = API.read_text()
    assert "useColdchainPanel" in src
    assert "/v1/coldchain/panel" in src
    assert "15000" in src
    assert "ackColdchainIncident" in src


def test_controlroom_reorder_keeps_reading_position():
    # FE me-render urutan server apa adanya (tanpa sort lokal); urutan baru
    # hanya lewat refresh (polling 15 dtk di api.js), bukan reorder diam-diam.
    src = APP.read_text()
    assert "data.perlu_respons.map" in src
    assert ".sort(" not in src.split("function ControlRoomPanel")[1].split("function")[0]
    assert "setInterval(refresh, 15000)" in API.read_text()
