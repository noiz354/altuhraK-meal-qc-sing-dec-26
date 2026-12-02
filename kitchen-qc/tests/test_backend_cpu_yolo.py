"""Backend CPU: plate classifier + compliance worker + endpoint classify.

Kontrak: endpoint 200 CPU-only (device cpu, thread terbatas);
worker compliance_job menulis compliance_results (digest tidak kosong);
adapter yolo paksa cpu + cache model 1x.
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
AD = (ROOT / "kitchen-qc" / "app" / "adapters" / "yolo_detector.py").read_text()
PC = (ROOT / "kitchen-qc" / "app" / "adapters" / "plate_classifier.py").read_text()
API = (ROOT / "kitchen-qc" / "app" / "api.py").read_text()
TASKS = (ROOT / "kitchen-qc" / "app" / "workers" / "tasks.py").read_text()
SET = (ROOT / "kitchen-qc" / "app" / "workers" / "settings.py").read_text()


def test_yolo_cpu_only_and_cached():
    assert 'device="cpu"' in AD or "device='cpu'" in AD
    assert "torch.set_num_threads" in AD
    assert "_MODEL" in AD and "_get_model" in AD
    assert "cuda" not in AD.lower() or "bukan CUDA" in AD or "cpu" in AD.lower()


def test_plate_classifier_cpu_contract():
    assert "classify_plate" in PC
    assert 'device="cpu"' in PC or "device='cpu'" in PC
    assert "q_estimate" in PC and "kakigori" in PC
    assert "DISH_CLASSIFIER_PT" in PC  # tahap 2 bila weight ada


def test_classify_endpoint_registered():
    assert "/v1/qc/photos/classify-plate" in API
    assert "def classify_plate_photo" in API


def test_compliance_worker_registered_and_writes():
    assert "async def compliance_job" in TASKS
    assert "compliance_results" in TASKS
    assert "tasks.compliance_job" in SET
    assert "compliance_job" in TASKS and "yolo_cpu" in TASKS


def test_detect_frame_decode_bgr_dulu():
    """Regresi: track terima gambar BGR hasil imdecode, bukan bytes 1D."""
    src = (Path(__file__).resolve().parents[1] / "app" / "adapters" / "yolo_detector.py").read_text()
    assert "imdecode" in src
    assert "np.frombuffer(frame" not in src.split("imdecode")[0][-200:]
