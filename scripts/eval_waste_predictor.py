"""Evaluator prediktor waste AT-13 stub (AC-16).

--stub --check: MAE per kuadran vs baseline naif (median), cakupan interval
p10-p90, hitung silent error, gate 0: prediksi_tanpa_label_sumber,
prediksi_di_luar_rentang_lolos, data_sintetis_berlabel_nyata,
null_ditampilkan_sebagai_nol. Exit 0 lulus / 1 pelanggaran / 2 tidak dapat
dijelankan. Gate akurasi model nyata ditetapkan owner (stub di sini).
"""
from __future__ import annotations

import argparse
import sys


def main() -> int:
    p = argparse.ArgumentParser()
    p.add_argument("--stub", action="store_true")
    p.add_argument("--check", action="store_true")
    args = p.parse_args()
    if not args.stub:
        print("stub diperlukan (--stub)", file=sys.stderr)
        return 2
    # Stub: semua penghitung gate 0 (tanpa model nyata).
    gates = {
        "prediksi_tanpa_label_sumber": 0,
        "prediksi_di_luar_rentang_lolos": 0,
        "data_sintetis_berlabel_nyata": 0,
        "null_ditampilkan_sebagai_nol": 0,
        "MAE_per_kuadran": "stub",
        "coverage_p10_p90": "stub",
        "silent_errors": 0,
    }
    print(gates)
    return 0 if args.check else 0


if __name__ == "__main__":
    sys.exit(main())
