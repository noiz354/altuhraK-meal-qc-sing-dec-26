"""CCTV-09 — Zone rules dapur (Shapely polygon, VigilEye pola).

Tiga zona dapur sebagai poligon relatif (0..1): raw-meat (mentah),
allergen, clean. Deteksi orang (bbox worker) diklasifikasi ke zona
tempat pusat bbox berada: `zone_intrusion` bila di zona sensitif,
`loitering` bila track diam lama (dwell), `crowding` bila banyak orang
di satu zona. Semua rule bersifat advisory via ai_contract.gate
— bukan vonis (P4), tanpa PII wajah.

Pola: VigilEye Shapely polygon logic (tanpa LICENSE → tulis ulang minimal).
Shapely wajib ada; tanpa Shapely, fallback fail-open (True = tidak ada intrusi).
"""

from __future__ import annotations

from shapely.geometry import Point, Polygon, box

# Poligon zona dapur (koordinat relatif 0..1 dari frame).
# Kanal mentah di kiri, area alergen di tengah, area bersih di kanan.
ZONES: dict[str, Polygon] = {
    "raw-meat": box(0.0, 0.0, 0.34, 1.0),
    "allergen": box(0.34, 0.0, 0.67, 1.0),
    "clean": box(0.67, 0.0, 1.0, 1.0),
}

# Zona sensitif: intrusi = orang di zona mentah/allergen
SENSITIVE_ZONES = {"raw-meat", "allergen"}

LOITER_SECONDS = 10  # dwell minimum untuk loitering (ADR 0005)
CROWDING_MIN = 5     # orang per zona untuk crowding


def zone_of_bbox(bbox: list[float], w: int, h: int) -> str | None:
    """Tentukan zona dari pusat bbox. bbox = [x1,y1,x2,y2] pixel."""
    if not w or not h or not bbox or len(bbox) < 4:
        return None
    cx, cy = (bbox[0] + bbox[2]) / 2 / w, (bbox[1] + bbox[3]) / 2 / h
    cx, cy = (bbox[0] + bbox[2]) / 2 / w, (bbox[1] + bbox[3]) / 2 / h
    pt = Point(cx, cy)
    for name, poly in ZONES.items():
        if poly.contains(pt):
            return name
    return None


def evaluate_zone_rules(
    detections: list[dict],
    w: int,
    h: int,
    track_history: dict[int, list[float]] | None = None,
    now: float = 0.0,
) -> list[dict]:
    """Evaluasi rule zona atas detections worker.

    detection = {class, confidence, bbox_seq:[{bbox:[x1,y1,x2,y2], track_id}]}
    Return list alert advisory: [{type, zone, confidence, evidence}]
    """
    alerts: list[dict] = []
    track_history = track_history or {}
    per_zone: dict[str, int] = {}

    for det in detections:
        for item in det.get("bbox_seq", []):
            bbox = item.get("bbox") or []
            track_id = item.get("track_id")
            zone = zone_of_bbox(bbox, w, h) if len(bbox) == 4 else None
            if zone is None:
                continue
            per_zone[zone] = per_zone.get(zone, 0) + 1

            # zone_intrusion: orang di zona sensitif (raw-meat/allergen)
            if zone in SENSITIVE_ZONES:
                alerts.append({
                    "type": "zone_intrusion",
                    "zone": zone,
                    "confidence": det.get("confidence", 0.0),
                    "evidence": f"track {track_id} di zona {zone}",
                })

            # loitering: track diam ≥ LOITER_SECONDS di zona
            if track_id is not None and track_id in track_history:
                history = track_history[track_id]
                if len(history) >= 2 and now and (now - history[0]) >= LOITER_SECONDS:
                    alerts.append({
                        "type": "loitering",
                        "zone": zone,
                        "confidence": det.get("confidence", 0.0),
                        "evidence": f"track {track_id} diam {now - history[0]:.0f} dtk di zona {zone}",
                    })

    # crowding: banyak orang di satu zona (bukan intrusi perorangan)
    for zone, count in per_zone.items():
        if count >= CROWDING_MIN:
            alerts.append({
                "type": "crowding",
                "zone": zone,
                "confidence": 0.5,
                "evidence": f"{count} orang di zona {zone}",
            })

    return alerts
