# Konsolidasi SDD, feature flag, dan penyelarasan token — 2026-11-27

Status: **Selesai** · Pemilik: agen (sesi SDD) · Terkait: `01`–`06`, `FEATURE-FLAGS.md`, `inspiration/`

## 1. Tujuan

Merapikan 29 dokumen menjadi satu set SDD yang bisa diaudit, menambahkan eksperimen lomba di
balik feature flag, dan menyelaraskan prototipe ke token kanonik.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `docs/00`–`06`, `FEATURE-FLAGS.md` | dokumen kanonik baru (produk, domain, arsitektur, UX, traceability, proses) |
| `docs/specs/F01..F10` | dipindah + metadata status/impl/test/golden |
| `docs/specs/SEQUENCES.md`, `_TEMPLATE.md` | alur 25 langkah + template spec |
| `docs/adr/0001..0004` | Vultr-only, HMAC, advisory gate, deviasi SQLite |
| `docs/design-system/` | kanonik UX; layar sekolah `F01–F06` → `SC01–SC06` |
| `docs/research/`, `docs/archive/` | riset/bukti dan dokumen usang |
| `docs/inspiration/` | Labs + 8 feature flag, token kanonik, Fira Sans/Code, CTA `#EA580C` |
| `scripts/render-diagrams.sh` | memindai `specs/`, `design-system/`, `research/`, `work/` |

## 3. Bukti

```bash
.venv/bin/python -m pytest kitchen-qc/tests -q
# 74 passed in 6.77s

./render-diagrams.sh
# blok: 55, gagal: 0, svg: 112

node --check docs/inspiration/app.js   # exit 0
python3 scripts/verify_docs.py         # PASS penuh (pytest + mermaid)
curl -s -o /dev/null -w '%{http_code}' http://localhost:8765/docs/inspiration/  # 200
```

- Link checker `docs/**/*.md` + `inspiration/*.html` → **0 path hilang**.
- Font: `document.fonts.check('16px "Fira Sans"')` → true; Fira Code true.
- Prototipe 390 px dan 1440 px → tanpa overflow horizontal; console bersih.
- Flag ON/OFF tidak memanggil API; `alt_provider` LOCKED.

## 4. Keputusan

- Fitur non-MVP **tidak dihapus**: jadi flag default OFF + demo mock di Labs; `alt_provider`
  permanen terkunci (P1).
- Kontrak yang berjalan menang atas spec saat drift: `POST /v1/qc/photos` + `verdict/evidence`,
  dicatat di `05` A1.
- Token prototipe mengikuti design system 27 Nov (Fira, primary `#2563EB`, accent `#EA580C`),
  bukan design system lama.
- Work log wajib per tugas (AGENTS §7) dengan routing dokumen per jenis pekerjaan.

## 5. Open question

- A1: pertahankan `/v1/qc/photos` atau tambah alias `/v1/qc/checks`? (blokir integrasi klien)
- A2/A4: idempotency key dan retensi 30 hari belum di kode.
- A5: `D37/D38` di `config.py` tidak ada di daftar global → ganti ke `Q-ML1/Q-ML2`.
- D2/D12/D17/D18: ambang confidence, suhu, waktu keputusan, p95.

## 6. Yang dilewati

- A1 (alias endpoint), A2/A4 (idempotency + retensi), A5 (`D37/D38`), D2/D12/D17/D18 (ambang).
- Rincian akumulasi: `docs/work/2026-11-27-yang-dilewati.md` §6.4–§6.5.

## 7. Next step

- [ ] Sambungkan prototipe ke `POST /v1/qc/photos` (mode demo, API key env).
- [ ] Tambah idempotency + lifecycle retensi sebelum pilot.
- [ ] Putuskan kontrak F01 (A1) dan migrasi Postgres (ADR-0004).
- [ ] Isi golden set untuk F02/F03/F05/F06/F08.

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| Semua fitur (status di `05`) | `scripts/verify_docs.py` (matriks §2, spec metadata, link) | Status fitur naik tanpa bukti; dokumen kanonik dan kode bercerita beda |
| Work log | `scripts/verify_docs.py` (`check_worklogs`) | Klaim "selesai" tanpa bagian bukti/dampak/yang dilewati |
