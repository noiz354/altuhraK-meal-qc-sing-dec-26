"""Cek drift angka rung F11 antar dokumen (target presisi, bukan seluruh baris).

Dua pola yang diperiksa:
1. baris tabel kebijakan  -> harus memuat long_edge + quality yang benar
2. tuple pseudocode/rung  -> harus memuat min_kbps + interval yang benar
"""
import json
import pathlib
import re

data = json.loads(pathlib.Path("docs/research/data/live-frame-sizes.json").read_text())
R = {r["rung"]: r for r in data["summary"]}
R["L0b"] = {**data["l0b"], "min_kbps": 0, "ok": True}
docs = ["docs/specs/F11-live-kitchen-monitor.md", "docs/specs/F11-API-CONTRACT.md",
        "docs/specs/F11-CLIENT-ADAPTATION.md", "docs/research/LIVE-STREAMING.md",
        "docs/research/MEASURE-LIVE-T1.md", "docs/specs/SEQUENCES.md"]
STALE = {"143360", "61440", "51200", "30720", "18432", "1280×720", "1280 | 80"}
row_re = re.compile(r"^\s*\|\s*`?\*{0,2}(L4|L3|L2|L1|L0a|L0b)\*{0,2}`?\s*\|")
tuple_re = re.compile(r'\("(L4|L3|L2|L1|L0a|L0b)",\s*(\d+),\s*(\d+)\)')
bad = 0
for d in docs:
    text = pathlib.Path(d).read_text()
    for stale in STALE:
        if stale in text:
            print(f"DRIFT {d}: masih memuat angka lama {stale}"); bad += 1
    for line in text.splitlines():
        m = row_re.match(line)
        if m:
            r = R[m.group(1)]
            flat = line.replace(" ", "").replace("**", "").replace("*", "")
            if str(r["long_edge"]) not in flat or re.search(rf"\|{r['quality']}\|", flat) is None:
                print(f"ROW  {d} [{m.group(1)}]: {line.strip()[:100]}"); bad += 1
        for rid, kbps, iv in tuple_re.findall(line):
            r = R[rid]
            if int(kbps) != r["min_kbps"] or int(iv) != r["interval_s"]:
                print(f"TUP  {d} [{rid}]: kbps={kbps} interval={iv} "
                      f"harus {r['min_kbps']}/{r['interval_s']}"); bad += 1
print(f"dokumen: {len(docs)} | rung: {len(R)} | kasus: {data['cases']} | "
      f"anggaran OK semua: {all(r['ok'] for r in R.values())} | drift: {bad}")
raise SystemExit(1 if bad else 0)
