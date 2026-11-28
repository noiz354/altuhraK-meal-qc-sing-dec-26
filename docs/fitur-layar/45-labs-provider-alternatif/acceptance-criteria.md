# Acceptance Criteria (Final-State) — Layar 45 — Labs Provider alternatif

> Layar ini pensiun sebagai flag. Kriteria final menilai kejelasan arahan ke
> registry provider, bukan larangan mengganti provider.

| ID | Given (kondisi) | When (aksi) | Then (nilai eksak) |
|---|---|---|---|
| AC-1 | Layar dibuka | — | chip 'RETIRED · P1' tampil; penjelasan registry tampil |
| AC-2 | Inspeksi switch | DOM | tidak ada `<input type=checkbox data-flag-toggle>` untuk kunci ini |
| AC-3 | Admin membuka Admin → Provider | mendaftarkan provider `google` | base URL preset terisi; model awal dapat diganti dari hasil `GET /models` |
| AC-4 | Admin membuka Admin → Provider | mendaftarkan provider `openai_compatible` | base URL wajib diisi; model per kemampuan dapat dipilih/diketik |
| N-AC1 | Nilai API key dimasukkan ke form provider | — | DITOLAK oleh desain UI: form hanya menerima nama env (`api_key_env`) |

## Verifikasi

| Level | Perintah | Hasil yang diharapkan |
|---|---|---|
| Backend | `.venv/bin/python -m pytest kitchen-qc/tests/test_providers_registry.py -q` | lulus |
| Frontend | `npm --prefix frontend/admin run build` | sukses |
| Dokumen | `python3 scripts/verify_docs.py` | PASS |
