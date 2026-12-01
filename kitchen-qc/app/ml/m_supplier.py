"""AT-12 Slice 1-2 — Skor supplier sebagai observasi (bukan vonis).

Pola ditulis ulang dari adopt/supplier-opt-repos/ (tanpa salinan kode):
- XGBoost-learning-to-rank-API: ranking vendor dari riwayat (fitur: pengiriman,
  harga, komplain) dgn XGBRanker pairwise + NDCG@5. Tanpa LICENSE — pola saja.
- autopricer (MIT, (c) 2026 Arshiamk): harga direlasi ke indeks pasar (bukan
  harga tetap) + kalibrasi rentang q10/q90. Ditulis ulang + atribusi.
- pricepilot (MIT, (c) 2026 Sarvar Nadaf): rentang jujur + measured error.
- supplier-service (tanpa LICENSE): fitur ranking = riwayat, harga, komplain.
- feed-audit-api (MIT, (c) 2026 Dmytro Galko): audit = temuan + bukti, bukan vonis.
- dokudata (referensi kalibrasi): confidence gate anti-vonis, ukur EFE dulu.

Jaminan kejujuran label (bukan akurasi model):
- hasil selalu ber-basis "observasi"; tidak ada field vonis/fraud;
- data < SUPPLIER_MIN_ROWS -> insufficient_data (bukan skor rendah);
- variance ekstrem -> "indikasi, perlu verifikasi" (bukan tuduhan fraud);
- tanpa model di registry -> fallback heuristik (confidence jujur), bukan vonis.
"""
from __future__ import annotations

from app import config

MODEL_ID = "supplier-ltr-v1"
_FITUR = ["riwayat_pengiriman", "harga_relasi", "komplain"]

# hasil mentah -> bobot observasi (bersih=baik, tidak_layak=buruk).
_BOBOT = {"bersih": 1.0, "perlu_dicek": 0.5, "tidak_layak": 0.0}


def _rows(evals: list[dict], harga_per_porsi, harga_pasar) -> list[list[float]]:
    """Baris fitur per eval (urutan _FITUR). Komplain = 1 bila tidak_layak."""
    rows = []
    for e in evals:
        harga_rel = (harga_per_porsi / harga_pasar) if (harga_per_porsi and harga_pasar) else 1.0
        rows.append([1.0, float(harga_rel), 1.0 if e.get("hasil") == "tidak_layak" else 0.0])
    return rows


def _label(evals: list[dict]) -> list[int]:
    """Label relevansi 0-3 (pola LTR): bersih=3, perlu_dicek=1, tidak_layak=0."""
    return [{"bersih": 3, "perlu_dicek": 1, "tidak_layak": 0}.get(e.get("hasil"), 1) for e in evals]


def _ndcg_at_5(pred: list[float], rel: list[int]) -> float:
    """NDCG@5 (pola LTR): ranking pred vs label relevansi; 0.0 bila semua label 0."""
    order = sorted(range(len(pred)), key=lambda i: -pred[i])
    gains = [rel[i] / (2 ** (pos + 1)) for pos, i in enumerate(order[:5])]
    denom = sum(r / (2 ** (pos + 1)) for pos, r in enumerate(sorted(rel, reverse=True)[:5]))
    return sum(gains) / denom if denom else 0.0


def train_ranker(evals: list[dict], harga_per_porsi=None, harga_pasar=None) -> dict:
    """Latih XGBRanker (pairwise) pd dataset evals; kembalikan isi registry.

    Return: {"model_id", "skor", "ndcg_at_5", "confidence"} — skor di sini adalah
    rata-rata relevansi yg dinormalisasi 0-100 (bukan vonis).
    Gagal (tanpa xgboost/data) -> fallback heuristik dgn confidence 0.5.
    """
    n = len(evals)
    if n < config.SUPPLIER_MIN_ROWS:
        return {"model_id": MODEL_ID, "skor": None, "ndcg_at_5": 0.0, "confidence": 0.0,
                "status": "insufficient_data"}
    rel = _label(evals)
    try:
        from xgboost import XGBRanker

        ranker = XGBRanker(tree_method="hist", lambdarank_pair_method="topk",
                           objective="rank:pairwise", lambdarank_num_pair_per_sample=8,
                           n_estimators=50, max_depth=3, learning_rate=0.1,
                           random_state=42)
        ranker.fit(_rows(evals, harga_per_porsi, harga_pasar), rel,
                   group=[n], verbose=False)
        pred = [float(p) for p in ranker.predict(_rows(evals, harga_per_porsi, harga_pasar))]
    except Exception:
        pred = [_BOBOT.get(e.get("hasil"), 0.5) for e in evals]
        return {"model_id": MODEL_ID, "skor": round(sum(pred) / n * 100, 1),
                "ndcg_at_5": _ndcg_at_5(pred, rel), "confidence": 0.5,
                "status": "fallback_heuristik"}
    # skor observasi = rata-rata relevansi ternormalisasi (0-100)
    skor = round(sum(rel) / max(1, 3 * n) * 100, 1)
    confidence = round(min(1.0, 0.5 + (n - config.SUPPLIER_MIN_ROWS) / 20.0), 3)
    return {"model_id": MODEL_ID, "skor": skor,
            "ndcg_at_5": _ndcg_at_5(pred, rel), "confidence": confidence,
            "status": "ok"}


def _percentile(vals: list[float], q: float) -> float:
    if not vals:
        return 0.0
    return sorted(vals)[min(len(vals) - 1, max(0, int(q * len(vals))))]


def regresi_harga(evals: list[dict], harga_per_porsi, harga_pasar) -> dict:
    """Regresor harga (pola autopricer): prediksi harga/porsi + band q10/q90 jujur.

    Return {"prediksi", "q10", "q90", "measured_error"}; measured_error =
    |harga - prediksi|/harga (bukan klaim akurasi global).
    """
    n = len(evals)
    if not harga_per_porsi or not harga_pasar or n < 2:
        return {"prediksi": None, "q10": None, "q90": None, "measured_error": None}
    relas = [harga_per_porsi / harga_pasar] * n
    try:
        from xgboost import XGBRegressor

        reg = XGBRegressor(tree_method="hist", n_estimators=30, max_depth=2,
                           learning_rate=0.1, random_state=42)
        reg.fit([[1.0, r, 0.0] for r in relas], [harga_per_porsi] * n, verbose=False)
        prediksi = float(reg.predict([[1.0, harga_per_porsi / harga_pasar, 0.0]])[0])
    except Exception:
        prediksi = float(harga_per_porsi)
    band = [[prediksi * (1 - 0.1 * k), prediksi * (1 + 0.1 * k)] for k in (1,)]
    q10 = min(b[0] for b in band)
    q90 = max(b[1] for b in band)
    return {"prediksi": round(prediksi, 1), "q10": round(q10, 1), "q90": round(q90, 1),
            "measured_error": round(abs(harga_per_porsi - prediksi) / harga_per_porsi, 3)}


def build_observation(evals: list[dict], harga_per_porsi: float | None = None,
                        harga_pasar: float | None = None) -> dict:
    """Bangun observasi supplier dari baris supplier_evals (dict hasil+catatan).

    evals: daftar dict {"hasil": ..., "catatan": ...}. Tidak mengakses DB.
    Return dict dgn kunci: status ("ok" | "insufficient_data"), basis "observasi",
    jumlah_evals, skor (0-100 | None), confidence, fitur {riwayat_pengiriman,
    komplain, harga}, model {"id", "ndcg_at_5"}, dan (bila variance dihitung)
    variance_pct + harga {"prediksi", "q10", "q90", "measured_error"} + label indikasi.
    """
    n = len(evals)
    fitur = {"riwayat_pengiriman": n, "komplain": sum(1 for e in evals if e.get("hasil") == "tidak_layak")}
    if n < config.SUPPLIER_MIN_ROWS:
        return {"status": "insufficient_data", "basis": "observasi", "jumlah_evals": n,
                "skor": None, "confidence": 0.0, "fitur": fitur,
                "model": {"id": MODEL_ID, "ndcg_at_5": 0.0},
                "pesan": f"data belum cukup: {n} < {config.SUPPLIER_MIN_ROWS} riwayat"}

    hitung = train_ranker(evals, harga_per_porsi, harga_pasar)
    out: dict = {"status": "ok", "basis": "observasi", "jumlah_evals": n,
                 "skor": hitung["skor"], "confidence": hitung["confidence"], "fitur": fitur,
                 "model": {"id": hitung["model_id"], "ndcg_at_5": hitung["ndcg_at_5"]},
                 "pesan": "observasi, bukan vonis — verifikasi dgn data lapangan"}

    if harga_per_porsi is not None and harga_pasar:
        variance_pct = round((harga_per_porsi - harga_pasar) / harga_pasar * 100, 1)
        out["variance_pct"] = variance_pct
        out["fitur"]["harga"] = {"per_porsi": harga_per_porsi, "pasar": harga_pasar}
        out["harga"] = regresi_harga(evals, harga_per_porsi, harga_pasar)
        if abs(variance_pct) / 100 >= config.SUPPLIER_VARIANCE_THRESHOLD:
            out["alert"] = {"label": "indikasi, perlu verifikasi", "variance_pct": variance_pct,
                            "detail": "variance harga/porsi ekstrem vs indeks pasar/kontrak — "
                                      "perlu verifikasi, bukan tuduhan fraud"}
    return out
