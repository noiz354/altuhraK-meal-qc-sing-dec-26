# FEATURE FLAGS — Eksperimen Lomba

Status: **Draft** · Versi 1.0 · Diperbarui 2026-11-27
Registry ini adalah **satu-satunya sumber kebenaran** untuk fitur di luar MVP. Kode dan
prototipe membaca daftar ini; jangan membuat flag ad-hoc.

## 1. Aturan

1. Default **OFF**. OFF = tidak dirender, tidak memanggil API, tidak menulis data.
2. ON = wajib berlabel **“Eksperimen · data simulasi”** dan tidak boleh diklaim sebagai hasil nyata.
3. Flag tidak boleh melanggar konstitusi (`00-CONSTITUTION.md`): P1 gateway OpenAI-compatible via env (tanpa vendor lock-in; model lokal hanya bila owner menyetujui (P1)), P4 privasi/advisory,
   I5 donasi tidak otomatis, larangan PII/wajah siswa.
4. Flag tidak menggantikan acceptance criteria; fitur tetap butuh spec + AC sebelum keluar dari lab.
5. Evaluasi dilakukan sebelum submit: flag yang tidak menambah nilai demo dimatikan.

## 2. Registry

| Key | Fitur | Default | Status | Demo prototipe | Bergantung pada | Test (nama eksak) |
|---|---|---|---|---|---|---|
| `kitchen_cup` | Kitchen Cup / gamifikasi sekolah | OFF | Lab | Papan skor 3 sekolah (mock) | data sisa Q1–Q4 | `test_prototype_contracts::test_every_lab_flag_has_a_toggle` |
| `opt_out_realokasi` | Opt-out + realokasi porsi | OFF | Lab | Saklar + hitungan porsi dialihkan | kebijakan dinas (D6) | `test_prototype_contracts::test_every_lab_flag_has_a_toggle` |
| `supplier_payout` | Pencairan saldo supplier UMKM | OFF | Lab | Saldo + tombol “Simulasikan” | kontrak supplier (D10) | `test_prototype_contracts::test_every_lab_flag_has_a_toggle` |
| `quota_plans` | Kuota Free/Pro/Max | OFF | Lab | 3 paket + meter pemakaian | metering F10 | `test_prototype_contracts::test_every_lab_flag_has_a_toggle` |
| `fraud_detection` | Fraud price-to-portion | OFF | Lab | Kartu alert variance harga/porsi | data kontrak (D10) | `test_prototype_contracts::test_every_lab_flag_has_a_toggle` |
| `medical_portal` | Portal medis + alert RS | OFF | Lab | 3 kasus seed, tanpa data pasien | D6, kanal dinas | `test_prototype_contracts::test_every_lab_flag_has_a_toggle` |
| `cctv_analytics` | CCTV analytics + skor kru | OFF | Lab | 4 tile kamera placeholder | storage + privasi P4 | `test_prototype_contracts::test_every_lab_flag_has_a_toggle` |
| `native_apps` | Aplikasi native per aktor | OFF | Lab | Kartu status “link/QR” | — | `test_prototype_contracts::test_every_lab_flag_has_a_toggle` |
| `kitchen3d` | Dapur 3D skematik (three.js) | OFF | Lab | Denah 6 zona + status pengiriman | geometri fiktif; data per zona belum ada | `test_3d_module_contract`, `test_feature_modules_are_lazy_loaded` |
| `live_monitor` | Live pantau dapur T1 adaptif (F11) | OFF | Lab | Labs: 2 baris chip rung (L2/L1) + label “bukan bukti QC”; tanpa kamera nyata | `LIVE_ENABLED`, kamera CCTV (Q-F11-3) | `test_prototype_contracts::test_every_lab_flag_has_a_toggle` |
| `voice_note` | Voice note → log + TTS konfirmasi (F03) | OFF | Lab | Perekam WAV 16 kHz ≤120 dtk (IndexedDB, lazy-load) | endpoint F03, format wav/ogg, `Q-MED-1`, `VOICE_NOTE_ENABLED` (server, OFF→404) + `VOICE_ROLES` (owner,admin via `X-Role`) | `test_api_f03_voice` (9), `test_adapter_stt` (4), `test_wav_encoder_writes_valid_riff_header`, `test_voice_log` (13: flag OFF 404 + role 403) |
| `incident_clip` | Klip insiden 10–30 dtk (video) | OFF | Lab | Perekam WebM ≤30 dtk (IndexedDB, lazy-load, tanpa AI) | riset `MEDIA-CAPTURE-REUSE.md` | `test_media_module_contract`, `test_feature_modules_are_lazy_loaded` |
| `F07_NL_SQL_ENABLED` | F07 NL-to-SQL agregat (AT-02 Slice 2/3, BE+FE) | OFF | Lab | Kartu "Tanya data sisa" (owner, `VITE_F07_NL_SQL=1`) | D13, role `mealqc_ro`, LLM gateway | `test_nl_sql` (11), `test_nl_guard` (7), `test_nl_ui` (2) |

Catatan paket bersama (2026-11-30): `packages/audio` memakai `voice_note`, `packages/video` memakai `incident_clip`,
`packages/camera` memakai `live_monitor` — tidak ada flag baru di sini. `packages/networking` dan `packages/sandbox`
bukan fitur lab (banner connectivity + XSS sanitizer) sehingga tidak menambah registry — lihat `03-ARCHITECTURE-SPEC.md` §11.
| `passkey_login` | Login staf via passkey perangkat (Face ID/fingerprint) | OFF | Lab | Layar kunci Dapur: tombol wajah/jari + PIN fallback (simulasi) | HTTPS/WebAuthn, ADR-0007 | `test_passkey_lock_contract` (kontrak; alur klik belum otomatis — P5) |
| `face_login_server` | Face recognition di server untuk login | **LOCKED** | Ditolak | Kartu terkunci, alasan P4/DPIA | ADR-0007 | — (LOCKED, tidak boleh aktif) |
| `nota_d04` | Nota supplier D04 (AT-06: foto → baris → koreksi; total tidak final sampai dikonfirmasi) | OFF | Lab | Isi di layar Dapur (`#d04`, tanpa flag baru — kontrak lewat lazy `import("./d04-nota.js")`) | `POST /v1/invoices`, `PUT /v1/invoices/{id}/koreksi` | `test_invoice_d04_embedded`, `test_invoice_d04_shows_basis_and_mismatch` |
| `alt_provider` | Ganti vendor gateway (OpenAI-compatible, via env) | OFF | **Usang** | — (bukan fitur lab; kartu lama terkunci) | konfigurasi env `*_BASE_URL`/`*_MODEL` | — (usang 2026-11-28; tidak lagi LOCKED) |

Setiap baris wajib menyebut test eksak. Flag tanpa test hanya boleh berstatus
**Rencana/LOCKED** dan demo `—`; itu sebabnya `verify_docs.py` tidak menuntut toggle
untuk baris tersebut. Menambah flag tanpa test = menambah klaim tanpa bukti.

## 3. Demo di prototipe

`docs/inspiration/` punya layar **Labs**:

- Setiap flag punya saklar; status tersimpan di `localStorage` (`mealqc.flags.v1`).
- Saat ON, kartu demo muncul dengan label **Eksperimen · data simulasi**.
- `alt_provider` tidak lagi LOCKED (2026-11-28): mengganti vendor gateway adalah konfigurasi env, bukan fitur. `face_login_server` tetap tanpa saklar aktif (LOCKED, P4).
- `passkey_login` hanya simulasi; tidak ada WebAuthn/template di prototipe.
- **Reset demo** mengembalikan semua flag ke OFF.

## 4. Siklus hidup flag

```mermaid
stateDiagram-v2
  [*] --> Lab: flag dibuat, default OFF
  Lab --> Pilot: AC + spec + golden set lulus
  Pilot --> GA: metrik pilot terpenuhi
  Pilot --> Retired: tidak dipakai
  Lab --> Retired: tidak menambah nilai
  GA --> [*]
```

| Tahap | Syarat masuk | Syarat keluar |
|---|---|---|
| Lab | ada spec/ide + demo mock | AC ditulis, data simulasi jelas |
| Pilot | spec Approved, AC lulus, flag OFF di produksi | 20 kasus golden, metrik pilot |
| GA | lolos P5 + audit | flag dihapus atau jadi default ON |

## 5. Batasan keras

Flag **tidak boleh** mengaktifkan:

- model lokal atau inferensi di luar gateway OpenAI-compatible (P1);
- wajah/biometrik siswa, dan face recognition di server (P4); staf hanya passkey perangkat (ADR-0007);
- output AI sebagai vonis (P4);
- donasi otomatis dari sisa piring (I5);
- perpindahan uang nyata (payout hanya simulasi);
- pengiriman data ke pihak ketiga tanpa DPA.

## 6. Verifikasi

- `rg 'mealqc.flags' docs/inspiration` → hanya satu modul flag.
- Toggle ON/OFF tidak menghasilkan request jaringan (prototipe statis).
- Reset demo → semua OFF.
- Label “Eksperimen · data simulasi” terlihat pada setiap kartu ON.

## 7. AT-05 bukan flag (2026-11-30)

Control-room cold-chain F06/F29 (AT-05) tidak mendapat baris di registry ini
karena bukan eksperimen Lab: ia adalah fitur MVP di balik status konfigurasi,
bukan feature flag. Kontrolnya lewat environment 3-status di `config.py`:

| Kunci env | Nilai | Efek |
|---|---|---|
| `COLDCHAIN_AMBANG_STATUS` | `belum_diputuskan` / `sementara` / `diputuskan` | `belum_diputuskan` → panel `pemantauan_nonaktif`, bukan "Semua normal" |
| `COLDCHAIN_ESKALASI_STATUS` | sama | `belum_diputuskan` → timer eskalasi tidak berjalan, panel "eskalasi otomatis belum aktif" |
| `COLDCHAIN_ACK_ROLES` | daftar peran `X-Role` | di luar daftar → ack 403 |

Panel owner (`frontend/owner` Control-room) selalu dirender; yang berubah
hanya isi/ringkasan dari server. Tidak ada `three.js`/worker yang dimuat
sebelumnya — tidak ada mekanisme OFF = 0 byte di sini karena bukan flag.
