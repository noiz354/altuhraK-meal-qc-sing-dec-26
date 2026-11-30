"""CCTV-09 — Zone rules dapur (Shapely polygon)."""

from app.ml.zones import evaluate_zone_rules, zone_of_bbox


def test_zone_of_bbox_inside_outside():
    # bbox di kiri (zona raw-meat)
    assert zone_of_bbox([10, 10, 100, 100], 1000, 1000) == "raw-meat"
    # bbox di tengah (allergen)
    assert zone_of_bbox([400, 10, 600, 100], 1000, 1000) == "allergen"
    # bbox di kanan (clean)
    assert zone_of_bbox([800, 10, 950, 100], 1000, 1000) == "clean"
    assert zone_of_bbox([], 1000, 1000) is None


def test_zone_intrusion_sensitive():
    detections = [{
        "class": "person", "confidence": 0.9,
        "bbox_seq": [{"bbox": [10, 10, 100, 100], "track_id": 1}],
    }]
    alerts = evaluate_zone_rules(detections, 1000, 1000)
    assert any(a["type"] == "zone_intrusion" and a["zone"] == "raw-meat" for a in alerts)


def test_no_intrusion_in_clean_zone():
    detections = [{
        "class": "person", "confidence": 0.9,
        "bbox_seq": [{"bbox": [800, 10, 950, 100], "track_id": 2}],
    }]
    alerts = evaluate_zone_rules(detections, 1000, 1000)
    assert not [a for a in alerts if a["type"] == "zone_intrusion"]


def test_loitering_after_dwell():
    detections = [{
        "class": "person", "confidence": 0.9,
        "bbox_seq": [{"bbox": [800, 10, 950, 100], "track_id": 7}],
    }]
    history = {7: [1000.0, 1005.0, 1012.0]}
    alerts = evaluate_zone_rules(detections, 1000, 1000, history, now=1012.0)
    assert any(a["type"] == "loitering" for a in alerts)


def test_crowding_many_people():
    seq = [{"bbox": [800, 10, 950, 100], "track_id": i} for i in range(6)]
    detections = [{"class": "person", "confidence": 0.9, "bbox_seq": seq}]
    alerts = evaluate_zone_rules(detections, 1000, 1000)
    assert any(a["type"] == "crowding" and a["zone"] == "clean" for a in alerts)
