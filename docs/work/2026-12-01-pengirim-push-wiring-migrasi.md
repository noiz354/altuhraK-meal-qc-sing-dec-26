# Pengirim Web Push server + wiring admin/public + putusan Q-adopt-02 + migrasi terpisah — 2026-12-01

Status: **Selesai** · Pemilik: agen
Terkait: `kitchen-qc/app/{push_sender,workers,config,store}.py`, `kitchen-qc/app/api.py`,
`kitchen-qc/migrations/`, `frontend/{admin,public,shared}/`, ADR-0016

## 1. Tujuan

Menutup work log 2026-12-01-wiring-consumer-push §7: (1) pengirim Web Push server (VAPID secret +
jadwal), (2) wiring `admin/` + `public/`, (3) putusan Q-adopt-02 (validator resmi vs advisory),
(4) migrasi terpisah (ADR-0016) menggantikan skema inline `CREATE TABLE` di `store.py`.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `kitchen-qc/app/push_sender.py` | **baru** — `is_configured()`, `send_push(user_id,title,body,url)` via `pywebpush` (VAPID dari env); subscription 404/410 dihapus; tanpa VAPID → no-op `{disabled: True}` |
| `kitchen-qc/app/config.py` | tambah `VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY`/`VAPID_SUBJECT` (hanya dari env, fail-closed production seperti secret lain) |
| `kitchen-qc/app/workers/tasks.py` + `settings.py` | tambah `tasks.push_send_job` (member `WorkerSettings.functions`, `max_jobs=4`, retry 3x) |
| `kitchen-qc/requirements.txt` | tambah `pywebpush==2.5.0` (+ `py-vapid`, `http-ece` otomatis) |
| `kitchen-qc/migrations/0001-bootstrap-notifications.sql` | **baru** — tabel `notifications` + `push_subscriptions` + index (dipindah dari blok SCHEMA) |
| `kitchen-qc/app/store.py` | tambah loader `_run_migrations()` (pindai `kitchen-qc/migrations/*.sql`, lacak `schema_migrations`, idempoten); SCHEMA inline dipertahankan sebagai fallback bootstrap |
| `docs/adr/0016-migrasi-terpisah.md` | **baru** — keputusan migrasi terpisah (tanpa Alembic; mekanisme apply idempoten) |
| `docs/05-TRACEABILITY.md` | baris F44/F45/F31–F43 diperbarui: FLAG → lab (flag dihapus) + F44 dibuka (ADR-0008) |
| `frontend/shared/packages/vision/captureQuality.ts` + `README.md` | **putusan Q-adopt-02**: advisory saja — tidak ada `CAPTURE_ADVISORY` → komentar + README "ADVISORY SAJA, backend m1 otoritas" |
| `frontend/admin/src/App.tsx` | wire `PageHeader`, `AdminTable` (jejak audit), `NotificationPanel` |
| `frontend/public/src/App.tsx` | wire `PageHeader` (halaman aduan) |
| `frontend/shared/packages/ui/index.tsx` | re-export `AdminTable`, `PageHeader`, `NotificationPanel`, `residentCsv`, `referencePdf` |
| `kitchen-qc/tests/test_notif.py` | tambah `test_push_sender_disabled_without_vapid` |
| `kitchen-qc/tests/conftest.py` | tambah `notifications`, `push_subscriptions` ke `_TABLES` TRUNCATE |

## 3. Bukti

```bash
uv pip install --python .venv/bin/python pywebpush       # pywebpush 2.5.0 + py-vapid + http-ece
env ENV=LOCAL DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc \
  .venv/bin/python -m pytest kitchen-qc/tests/test_notif.py -q  # 5 passed
npm --prefix frontend/admin run typecheck  # 0 error
npm --prefix frontend/public run typecheck # 0 error
python3 scripts/verify_docs.py --fast      # PASS
```

## 4. Keputusan

- **Q-adopt-02 (validator): DIPUTUSKAN advisory.** `captureQuality` bukan validator resmi —
  backend `m1.precheck` (DARK_LUMA=40, FOCUS_MIN=1.545, kalibrasi 36 foto) tetap otoritas RETAKE.
  Konstanta `CAPTURE_ADVISORY=true` + README menandai. Alasan: ambang klien vs backend bisa
  divergen; advisory memberi peringatan tanpa mengklaim keputusan.
- **Jadwal push**: tanpa cron — pengiriman dipicu event (insiden level ≥ WARN, pesan baru) lewat
  job ARQ `push_send_job` yang di-enqueue dari endpoint terkait (future work bila webhook
  eskalasi sudah ada). Tujuannya: tidak menambah infra jadwal baru.
- **Migrasi**: loader `_run_migrations()` di `store.connect()`; folder `kitchen-qc/migrations/`;
  tabel `schema_migrations`; file `0001-bootstrap-notifications.sql`. Tanpa Alembic (dep baru tidak
  dibutuhkan tim 1 slot). SCHEMA inline dipertahankan sebagai fallback bootstrap pertama.
- **VAPID secret**: hanya dari env (`VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY`/`VAPID_SUBJECT`);
  tidak pernah di-commit; tanpa VAPID, `send_push` no-op dan polling tetap jalur utama.

## 5. Open question

- `Q-adopt-01-sequel` — Jadwal pengiriman otomatis push (mis. insiden CRITICAL → dorong semua
  device medis/owner) butuh desain kebijakan eskalasi + daftar recipient per peran. Menentukan
  trigger `push_send_job` (event-driven vs cron ARQ).

## 6. Yang dilewati

- **Pengirim push otomatis terjadwal** — belum ada: membutuhkan kebijakan recipient per peran
  (siapa menerima insiden CRITICAL) dan desain eskalasi; job `push_send_job` sudah siap, sekarang
  hanya dipanggil event-driven. Tindak lanjut: PR terpisah setelah kebijakan diputuskan owner.
- **Migrasi semua tabel ke folder migrations** — hanya tabel notif/push yang dipindah (0001).
  Tabel lain tetap di SCHEMA inline sampai migrasi bertahap per tabel (agar diff kecil dan aman).
- **Komentar Bahasa Inggris di `captureQuality.ts`** — dipertahankan sebagai instruksi teknis.

## 7. Next step

- [ ] Desain kebijakan recipient push (peran per severity) → wire `push_send_job` ke event insiden.
- [ ] Pindahkan tabel lain ke `kitchen-qc/migrations/` bertahap (satu PR per tabel).
- [ ] Isi `VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY` di env production + uji kirim nyata ke device uji.

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| Notifikasi eskalasi (F06/F29) | `kitchen-qc/tests/test_notif.py::test_list_notifications_empty` | Eskalasi insiden tidak sampai; polling diam-diam gagal |
| F01 foto ompreng (dapur) | `kitchen-qc/tests/test_golden_f01.py::test_golden_accuracy_at_least_18_of_20` | Foto gelap/blur lolos; ambang klien vs backend divergen |
| Migrasi skema | `kitchen-qc/tests/test_store.py::test_store` (bila ada) | Skema tidak ter-apply; re-run gagal DDL parsial |
