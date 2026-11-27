#!/usr/bin/env python3
"""Render docs/research/RESEARCH-GITHUB-200.md from the curated JSON.

Run after scripts/curate_github_repos.py.
"""

import collections
import json
from pathlib import Path

PURPOSE = {
    1: ("Offline-first / sync queue", 2),
    2: ("Food safety / HACCP / inspeksi dapur", 5),
    3: ("Program makan sekolah", 3),
    4: ("Vision QC porsi / sisa makanan", 3),
    5: ("Pengadaan publik Indonesia", 10),
    6: ("OCR nota tulis tangan", 9),
    7: ("Reverse logistics / wadah kembali", 1),
    8: ("Rute & geofence pengiriman", 1),
    9: ("Alert & eskalasi insiden", 4),
    10: ("Audit trail tahan ubah", 12),
    11: ("PWA perangkat murah", 2),
    12: ("Database gizi", 14),
    13: ("Multi-role / single operator", 13),
    14: ("Pipeline vision makanan", 15),
    15: ("FastAPI + [OI]-compatible client", 15),
}
NEEDTEXT = {
    1: "pelacakan ompreng fisik tanpa QR",
    2: "offline-first + sync saat masuk kota",
    3: "hitung sisa makanan per ompreng",
    4: "alert insiden + eskalasi",
    5: "kontrol operasional dapur (APD, timelapse)",
    9: "OCR nota tulis tangan pasar basah",
    10: "pembayaran & pencocokan SPPG-supplier",
    12: "audit trail hash chain",
    13: "aplikasi lapangan, 1 guru banyak peran",
    14: "database gizi bahan lokal",
    15: "pipeline vision porsi/kualitas",
}
THIN = {
    12: "Dataset gizi memang sedikit yang berlisensi terbuka. Yang ada: tabel komposisi China/India, tracker kalori pribadi, dan satu `awesome-*`.",
    9: "Repo on-call/alerting matang ada (versus-incident, IncidentRelay), tapi semuanya untuk infrastruktur IT, bukan eskalasi keracunan pangan ke orang tua/medis.",
    7: "Didominasi repo 1 bintang berspesifikasi satu baris. Tidak ada implementasi pelacakan wadah yang matang.",
    5: "Mayoritas alat penulisan dokumen tender berbahasa Mandarin. Yang berguna: `openprocurement.api` (API pengadaan publik sungguhan) dan dua parser LPSE/e-Katalog kecil.",
    2: "HACCP sungguhan hampir tidak ada. Sebagian besar deteksi APD berbasis YOLO kelas tugas akhir, 0-3 bintang.",
}


def main() -> None:
    data = json.loads(Path("docs/RESEARCH-GITHUB-200.json").read_text(encoding="utf-8"))
    per = collections.Counter(r["cluster"] for r in data)
    tags = collections.Counter(t for r in data for t in r["tags"])

    lines = [
        "# RESEARCH — Repo GitHub Inspiratif untuk Meal QC / MBG-SPPG",
        "",
        "Dihasilkan `scripts/scout_github_repos.py` → `scripts/curate_github_repos.py` → `scripts/render_research_md.py`.",
        "**Setiap baris berasal dari respons GitHub Search API yang benar-benar diterima** — tidak ada link dari ingatan.",
        "",
        f"Total: **{len(data)} repo** dari 974 kandidat mentah (15 cluster).",
        "",
        "| Metrik | Nilai |",
        "|---|---|",
        f"| Repo terpilih | {len(data)} |",
        "| Kandidat mentah | 974 |",
        f"| `NO-LICENSE` | {tags.get('NO-LICENSE', 0)} |",
        f"| `ARCHIVED` | {tags.get('ARCHIVED', 0)} |",
        f"| `STALE` (push > 2 tahun) | {tags.get('STALE', 0)} |",
        f"| `P1-KONFLIK` | {tags.get('P1-KONFLIK', 0)} |",
        "",
        "> Kolom **Kebutuhan** merujuk 15 kebutuhan di `docs/research/prompts/PROMPT-RESEARCH-GITHUB-200.md`.",
        "> `reviewed: false` — hanya metadata API yang diverifikasi; isi repo belum dibuka.",
        "",
        "## Ringkasan per cluster",
        "",
        "| # | Cluster | Repo | Kebutuhan |",
        "|---|---|---|---|",
    ]
    for cid in sorted(per):
        name, need = PURPOSE[cid]
        lines.append(f"| {cid} | {name} | {per[cid]} | {need} — {NEEDTEXT.get(need, '')} |")

    for cid in sorted(per):
        name, need = PURPOSE[cid]
        rows = sorted((r for r in data if r["cluster"] == cid), key=lambda r: -r["stars"])
        lines += [
            "",
            f"## Cluster {cid} — {name}",
            "",
            "| Repo | ★ | Push | Lisensi | Tag | Deskripsi (dari API) |",
            "|---|---|---|---|---|---|",
        ]
        for r in rows:
            tagstr = ", ".join(r["tags"]) if r["tags"] else "—"
            desc = (r["description"] or "").replace("|", "/")[:95]
            lines.append(
                f"| [{r['full_name']}]({r['html_url']}) | {r['stars']} | {r['pushed_at']} "
                f"| {r['license']} | {tagstr} | {desc} |"
            )

    lines += ["", "## Cluster tertipis", "",
              "Hasil nyata, bukan target. Cluster di bawah tidak mencapai 13 karena kandidatnya memang habis.", ""]
    for cid in sorted(per):
        if per[cid] < 13:
            lines.append(f"- **Cluster {cid} — {PURPOSE[cid][0]}** ({per[cid]} repo). {THIN.get(cid, 'Kandidat relevan habis setelah gerbang kualitas.')}")

    lines += [
        "",
        "## Kebutuhan yang TIDAK punya referensi OSS layak",
        "",
        "Jangan diisi dengan repo pengganti.",
        "",
        "| Kebutuhan | Status |",
        "|---|---|",
        "| 1 — Pelacakan ompreng fisik tanpa QR | **tidak ada.** Tidak ditemukan repo yang melacak wadah berpindah pemilik. Harus dirancang sendiri. |",
        "| 3 — Hitung sisa makanan per ompreng | **tipis.** Ada deteksi food waste dari foto; tidak ada yang mengaitkannya ke wadah atau sekolah. |",
        "| 5 — Kontrol operasional dapur (timelapse) | **tidak ada.** Tidak ada repo video timelapse area masak. |",
        "| 8 — Pantangan siswa (alergi) | **tidak ada.** Tidak ditemukan repo yang menangani alergi per siswa di konteks sekolah. |",
        "| 11 — Menu bulanan + redistribusi berlebih | **tipis.** Ada perencana menu; tidak ada yang menangani redistribusi ke sekolah lain. |",
        "| 13 — 1 guru banyak peran | **tidak ada.** Pustaka RBAC generik tidak menyelesaikan beban peran. |",
        "",
        "## Batas riset ini",
        "",
        "- Metadata (bintang, lisensi, tanggal push, deskripsi, topik) **terverifikasi dari API**.",
        "- Isi kode **belum ditinjau**. Buka dulu sebelum memakai pola apa pun.",
        "- 974 kandidat mentah ada di `docs/RESEARCH-GITHUB-CANDIDATES.json` untuk kurasi ulang.",
        "- Riset ini **tidak** mengubah status BUILD/PARTIAL/MISSING di `docs/research/AUDIT-MINDMAP-VS-DOCS.md`.",
    ]

    Path("docs/research/RESEARCH-GITHUB-200.md").write_text("\n".join(lines), encoding="utf-8")
    print(f"ditulis: {len(data)} repo, {len(lines)} baris")


if __name__ == "__main__":
    main()
