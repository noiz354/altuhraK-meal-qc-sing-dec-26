"""AT-07 #5 FE React: kontrak LiveTile.tsx (owner/dapur).

Cek struktur file (bukan runtime React): HLS dari MediaMTX + snapshot +
galeri + alert manual, tanpa person/skor kru, label kontrak.
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
LIVE_TILE = (ROOT / "frontend/shared/packages/cctv/LiveTile.tsx").read_text()
HLC = (ROOT / "frontend/shared/packages/camera/HlsPlayer.tsx").read_text()
CCTV_PAGE = (ROOT / "frontend/owner/src/CctvPage.tsx").read_text()
DAPUR_LIVE = (ROOT / "frontend/dapur/src/DapurLiveCctv.tsx").read_text()
MEDIAMTX = (ROOT / "infra/mediamtx/mediamtx.yml").read_text()
VITE_OWNER = (ROOT / "frontend/owner/vite.config.js").read_text()
VITE_DAPUR = (ROOT / "frontend/dapur/vite.config.js").read_text()

FORBIDDEN = ["person", "face", "skor kru", "crew_score", "jumlah orang"]


def _norm(s):
    return s.lower()


def test_live_tile_component_contract():
    assert "export function LiveTile" in LIVE_TILE
    assert "export function LiveGallery" in LIVE_TILE
    assert "export function LiveAlertForm" in LIVE_TILE
    assert "Pemantauan — bukan bukti QC" in LIVE_TILE


def test_live_tile_hls_and_snapshot():
    assert "HlsPlayer" in LIVE_TILE
    assert "hlsUrlFor" in LIVE_TILE and "snapshotUrlFor" in LIVE_TILE
    assert "playlist.m3u8" in LIVE_TILE
    # hls.js dimuat lazy di consumer (HlsPlayer), bukan di LiveTile
    assert 'import("hls.js")' in HLC


def test_live_tile_no_people_judging():
    low = _norm(LIVE_TILE)
    for bad in FORBIDDEN:
        assert bad not in low


def test_live_tile_alert_manual_posts():
    assert "/v1/qc/live/alerts" in LIVE_TILE
    assert "textarea" in LIVE_TILE
    assert "Pemantauan" in LIVE_TILE


def test_live_tile_gallery_uses_media_endpoint():
    assert "/v1/qc/live/frames/" in LIVE_TILE
    assert ".jpg" in LIVE_TILE


def test_owner_and_dapur_use_livetile():
    assert "LiveTile" in CCTV_PAGE and "LiveAlertForm" in CCTV_PAGE
    assert "LiveTile" in DAPUR_LIVE and "LiveAlertForm" in DAPUR_LIVE


def test_owner_and_dapur_have_no_direct_hls_import():
    # hls.js hanya boleh di shared HlsPlayer, bukan di CctvPage/DapurLiveCctv
    assert 'import("hls.js")' not in CCTV_PAGE
    assert 'import("hls.js")' not in DAPUR_LIVE
    assert 'import("hls.js")' in HLC


def test_mediamtx_config_serves_hls_and_recordings():
    assert "rtspAddress: :8554" in MEDIAMTX
    assert "hlsAddress: :8888" in MEDIAMTX
    assert "webrtcAddress: :8889" in MEDIAMTX
    assert "record: true" in MEDIAMTX
    assert "recordPath:" in MEDIAMTX


def test_vite_proxy_hls():
    assert "'/hls'" in VITE_OWNER
    assert "'/hls'" in VITE_DAPUR
