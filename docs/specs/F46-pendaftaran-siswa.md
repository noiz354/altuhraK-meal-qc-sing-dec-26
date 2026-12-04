# F46 — Pendaftaran siswa per sekolah (tanpa nama asli)

> **Feature ID** F46 · **Spec** v0.1 · **Spec status** Draft · **Impl** BUILD
> **Owner** TBD · **Diperbarui** 2026-12-02 · **Layar** Sekolah (tab Sekolah/Siswa)
> **Endpoint** `POST /v1/siswa` · `GET /v1/siswa?school_id=` · `GET /v1/siswa/{ref}` · `POST /v1/siswa/{ref}/enroll-face` · **Modul** `app/api.py` + `app/store.py` (tabel `siswa`, migrasi `0005`; alert per siswa: `siswa_alerts.siswa_id`, migrasi `0008`)
> **Test** `test_siswa_register.py` (2 test) · **Golden set** belum
> Registry status: `05-TRACEABILITY.md` §2 · Aturan: `06-SDD-PROCESS.md`

## 1. Masalah & sasaran
Guru mendaftarkan siswa per sekolah tanpa nama asli anak (P4): identitas =
`siswa_ref` pseudonim 4–6 huruf/angka; enroll wajah hanya status + evidence
sha256, foto TIDAK disimpan (ADR-0008: tanpa `consent_ortu=true` maka 422 fail-closed).

## 2. Cerita pengguna
- Sebagai guru, saya memakai tab Siswa agar mendaftarkan kode siswa + melihat
  daftar 100+ siswa sekolah saya yang terkunci, tanpa menulis nama asli anak.

## 3. Fungsional & acceptance criteria
- FR-1: `POST /v1/siswa` (ref unik global; duplikat di sekolah lain → 409;
  ref buruk → 422; sekolah tidak ada → 404).
- FR-2: `GET /v1/siswa?school_id=` (limit max 500, offset) + `total`.
- FR-3: `POST .../enroll-face` tanpa consent → 422; dengan consent → 201
  `{face_enrolled, enroll_status, evidence}` — tanpa `face_template` di respons.
- Pola diadaptasi dari `adopt/face-attend-repos/facial-attendance-system`
  (StudentCreate + EnrollmentResponse), tanpa ML-nya (ArcFace/SCRFD tidak
  dibawa — enroll di sini advisory status, pencocokan wajah butuh DPIA penuh).

## 4. Data model
`siswa(siswa_ref PK, school_id FK CASCADE, nama_samaran, kelas, alergi,
pola_makan, kontak_ortu, face_enrolled, enroll_status, face_template NULL,
consent_ortu, created_at)` — migrasi `kitchen-qc/migrations/0005-siswa.sql`.

Alert siswa: `siswa_alerts(id PK, batch_id, school_id, status, pesan,
incident_id, siswa_id NULL, issued_at)` — kolom `siswa_id` ditambahkan migrasi
`0008-suppliers-and-alert-siswa.sql` (2026-12-02). **`siswa_id` NULL = alert
untuk seluruh sekolah (broadcast)**; terisi = alert satu siswa.
`GET /v1/siswa/alerts?siswa_id=` mengembalikan alert siswa itu **plus**
broadcast sekolahnya (bukan hanya milik siswa).

## 5. Antarmuka
- `POST /v1/siswa` (201; `SiswaCreate`, `extra=forbid`, tanpa nama asli)
- `GET /v1/siswa?school_id=&limit=&offset=` → `{items, total}`
- `GET /v1/siswa/{siswa_ref}` → baris siswa
- `POST /v1/siswa/{siswa_ref}/enroll-face` (`SiswaFaceEnroll`: foto tidak dikirim)
- `GET /v1/siswa/alerts?siswa_id=&school_id=` → `{alerts, next}`; `siswa_id` tidak terdaftar → **404 `siswa_not_found`**
- `POST /v1/siswa/alerts/broadcast` — `siswa_id` opsional (kosong = broadcast sekolah); `siswa_id` tidak terdaftar → **404 `siswa_not_found`**

## 6. Pemetaan provider gateway (ADR-0010)
Inferensi hanya provider gateway; bila fitur ini butuh embedding/rerank/TTS/router maka TERBLOKIR penyedia — jangan dialihkan ke model lokal.

## 7. Non-goals
- Klaim tanpa bukti; PII siswa/nama asli (P4); foto wajah disimpan; vonis AI (P4); donasi otomatis (I5); uang nyata (Labs).

## 8. Open question
- `POST /v1/pantangan` belum menerima `school_id` (kolom ada via migrasi 0002,
  tapi `create_pantangan` tidak mengisinya) — agregat `diet-summary` per sekolah
  belum terisi dari pantangan baru. Perlu `school_id` opsional di body.
- D-ABSEN-1 (izin ortu kolektif) + D-SISWA-1 (siapa foto) tetap OPEN.

## 9. Verifikasi
- Test: `test_siswa_register.py::test_register_list_get_siswa`,
  `::test_enroll_face_butuh_consent` (2 passed).
- Seed: `scripts/seed_sekolah_siswa.py --schools 100 --per-sekolah 100` →
  100 sekolah, 10.000 siswa.

## 10. Pecahan tugas
- [ ] `school_id` di `POST /v1/pantangan` (isi kolom yang sudah ada)
- [ ] Golden set + kontrak `openapi-siswa.yaml` (12 path planned) diselaraskan
