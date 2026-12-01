# F45 — Provider alternatif (FLAG, gateway env)

> **Feature ID** F45 · **Spec** v0.3 · **Spec status** FLAG (2026-12-01, owner: semula RETIRED) · **Impl** FLAG
> **Owner** TBD · **Diperbarui** 2026-12-01 · **Layar** #screen-45 · FLAG
> **Endpoint** — (FLAG; ganti vendor = konfigurasi env, tanpa endpoint) · **Modul** —
> **Test** `test_providers_registry` · **Golden set** belum
> Registry status: `05-TRACEABILITY.md` §2 · Aturan: `06-SDD-PROCESS.md`
>
> Perubahan 2026-12-01 (owner): RETIRED → FLAG. Artinya layar provider dialihkan sebagai FLAG Labs (simulasi); prod tetap gateway env.

## 1. Masalah & sasaran
Dulu: "provider alternatif" dilarang karena P1 mengunci satu vendor. Sejak
rombakan P1 (2026-11-28), seluruh inferensi lewat **gateway OpenAI-compatible**
(`base_url`/`api_key`/`model` dari env) — mengganti vendor adalah konfigurasi
deploy biasa, bukan fitur. Yang tetap dilarang: **model lokal** dan panggilan
API non-kompatibel-OpenAI langsung dari kode.

## 2. Cerita pengguna
- Sebagai operator deploy, saya mengganti vendor gateway lewat env (`*_BASE_URL`/`*_API_KEY`/`*_MODEL`) tanpa mengubah kode, agar tidak terikat satu vendor.

## 3. Fungsional & acceptance criteria
- FR-1: perilaku sesuai `docs/fitur-layar/` layar terkait; klik utama mengubah state terlihat + audit +1.
  - Given layar dibuka, When aksi utama diklik, Then state berubah dan audit bertambah (nilai eksak di `acceptance-criteria.md` layar).

## 4. Data model
Lihat `docs/fitur-layar/` layar terkait + `docs/api/openapi.yaml` (bila ada endpoint).

## 5. Antarmuka
- — (tidak ada endpoint; state konfigurasi env saja).

## 6. Pemetaan gateway (P1)
Inferensi hanya lewat gateway OpenAI-compatible via env; modalitas yang belum
tersedia pada konfigurasi aktif ditandai "terbatas konfigurasi" — jangan
dialihkan ke model lokal.

## 7. Non-goals
- Klaim tanpa bukti; PII siswa (P4); vonis AI (P4); donasi otomatis (I5); uang nyata (Labs).

## 8. Open question
- Lihat `05-TRACEABILITY.md` §9 + `02-DOMAIN-SPEC.md` §6 (D11/D12/Q-UX1/D6 bila relevan; D4/D11 RESOLVED 2026-11-30).

## 9. Verifikasi
- Golden set belum; test `test_providers_registry`; bukti demo: `docs/work/evidence/mockup-*.png`.

## 10. Pecahan tugas
- [ ] Golden set + test bila naik dari SPEC_ONLY/FLAG.
