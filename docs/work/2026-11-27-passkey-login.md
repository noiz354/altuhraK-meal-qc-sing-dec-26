# Login passkey staf (PIN + WebAuthn perangkat) — 2026-11-27

Status: **Selesai** · Pemilik: agen (SDD) · Terkait: `adr/0007-staff-auth-passkey.md`

## 1. Tujuan

Mengurangi friksi login kru dapur (tangan basah/sarung tangan, perangkat bersama) tanpa
menyimpan biometrik di server: PIN perangkat + passkey WebAuthn (Face ID/fingerprint,
template tidak keluar perangkat). Face recognition di server ditolak (P4).

## 2. Perubahan

| File | Perubahan |
|---|---|
| `docs/adr/0007-staff-auth-passkey.md` | ADR baru: PIN + passkey; face-server LOCKED; syarat peninjauan ulang (DPIA/liveness/vendor Vultr) |
| `docs/inspiration/index.html` | Kartu Labs `passkey_login` + `face_login_server` (LOCKED); layar kunci `#dapur-lock` di Dapur; 2 symbol Lucide inline; chip “13 flag lab · 2 terkunci”; ADR-0007 |
| `docs/inspiration/app.js` | `FLAG_DEFAULTS` + `passkey_login`; `renderFlags()` kendalikan lock; klik biometrik simulasi 0,9 dtk; klik PIN; reset OFF ulang mengunci |
| `docs/inspiration/styles.css` | `.lock` overlay + badge + tombol; tetap token kanonik |
| `docs/FEATURE-FLAGS.md` | Registry: `passkey_login` (Lab) + `face_login_server` (LOCKED); aturan demo, lifecycle, batasan P4 |
| `docs/00-CONSTITUTION.md` | Amandemen biometrik: wajah siswa dilarang; staf PIN + passkey; face-server dilarang |
| `docs/02-DOMAIN-SPEC.md` | I4: tanpa face recognition di server; login staf = PIN + passkey |
| `docs/01-PRODUCT-SPEC.md` | Tabel flag + non-goals keras (face-server) |
| `docs/04-UX-SPEC.md` | §5.2 autentikasi staf: tombol ≥64 px, privasi, sesi/revoke, penolakan |
| `docs/03-ARCHITECTURE-SPEC.md` | §10 ADR: `adr/0007-staff-auth-passkey.md` |
| `docs/05-TRACEABILITY.md` | §6 ringkasan flag diperbarui (13 lab + 2 LOCKED; termasuk voice/klip agen paralel) |
| `docs/inspiration/README.md` | Baris Labs & flag diperbarui |
| `docs/inspiration/screenshots/labs-flags.png` | Screenshot Labs: 13 toggle OFF + 2 kartu LOCKED (face-server ADR-0007, provider P1) |
| `docs/inspiration/screenshots/dapur-lock-passkey.png` | Screenshot lock Dapur: badge D2, tombol “Buka dengan wajah/jari” + “Pakai PIN dapur” |

Catatan: nomor ADR awalnya 0006 lalu digeser ke **0007** karena `0006-batch-centric-api.md`
sudah ada — repo punya dua file ADR-0006 sebelum perbaikan. Semua referensi diselaraskan.

## 3. Bukti

```bash
node --check docs/inspiration/app.js        # exit 0
python3 scripts/verify_docs.py --fast      # PASS (lihat §4)
python3 scripts/verify_docs.py             # PASS penuh (hasil di §7 log 05; pytest mencakup F03 voice + adapter STT/Vultr)
```

- Uji browser (DevTools pageId 2, server `http://localhost:8765/docs/inspiration/`):
  - flag `passkey_login` ON → layar Dapur menampilkan lock (`lockVisible: true`).
  - klik biometrik → 0,9 dtk → lock hilang (`afterBio: false`), toast
    “Sesi dibuka · passkey perangkat (simulasi)”.
  - OFF lalu ON ulang → lock muncul lagi; klik PIN → lock hilang, toast
    “PIN dapur diterima (simulasi)”.
  - OFF → demo `passkey_login` hidden (`true`); chip Labs “13 flag lab · 2 terkunci”.
  - `face_login_server` hanya kartu LOCKED, tanpa toggle (tidak bisa diaktifkan).
- Screenshot: `labs-flags.png` (Labs penuh) + `dapur-lock-passkey.png` (lock Dapur). File lama `dapur-passkey.png` digantikan keduanya.

## 4. Keputusan

- Passkey perangkat dipilih karena template biometrik tidak pernah ke server; server hanya
  public key credential — alternatif: face recognition server (ditolak: P4, consent/DPIA,
  liveness anti-spoof, biaya/latensi 2G).
- PIN tetap sebagai fallback (perangkat lama/tanpa biometrik); SMS OTP ditolak (tergantung sinyal).
- Demo prototipe murni simulasi 0,9 dtk; tidak ada WebAuthn nyata, tidak ada foto/template.
- `FLAG_DEFAULTS` dilengkapi `live_monitor: false, passkey_login: false` agar reset
  benar-benar mengembalikan semua toggle OFF (sebelumnya dua key hilang dari default).
- `face_login_server` dan `alt_provider` permanen LOCKED tanpa saklar (P4/P1).
- Checker `verify_docs.py` tidak diubah: flag rencana (`voice_note`/`incident_clip`, demo
  “— (belum…)”) dan LOCKED memang dikecualikan dari kewajiban toggle.

## 5. Open question

- `Q-AUTH1` — Perangkat dapur target mendukung WebAuthn/passkey? Butuh audit perangkat;
  tanpa itu, passkey tetap Lab. Dampak: jadwal pilot.
- `Q-AUTH2` — Kebijakan revoke + PIN cadangan saat perangkat hilang diganti? Butuh dinas/SPPG.
- `Q-AUTH3` — Apakah layar kunci juga dibutuhkan untuk peran Lapangan/Owner, atau cukup Dapur?
- `Q-NET1` — p95 upload 1 MB/8 MB yang layak untuk SPPG pulau (dari prompt benchmark).

## 4b. Temuan paralel (agen lain, sesi sama)

- `verify_docs.py --fast` gagal: toggle `voice_note`/`incident_clip` ada di prototipe tapi
  belum di registry (pekerjaan agen paralel: perekam `media-capture.js` lazy-load + IndexedDB).
- Diperbaiki tanpa menghapus: registry → Lab + deskripsi demo nyata; `FLAG_DEFAULTS` +
  `voice_note`/`incident_clip`; chip “13 flag lab · 2 terkunci”; README + §6 05 diselaraskan.
- Checker memang benar menangkap drift registry-vs-prototipe — itulah gunanya.

## 6. Yang dilewati

Rincian lengkap di register akumulasi `docs/work/2026-11-27-yang-dilewati.md` §6.1 (P1–P5):
P1 WebAuthn nyata (simulasi 0,9 dtk), P2 audit perangkat, P3 revoke/PIN cadangan,
P4 lock hanya Dapur, P5 tanpa test unlock otomatis.

## 7. Next step

> Semua yang dilewati sesi ini dikumpulkan di `docs/work/2026-11-27-yang-dilewati.md`
> (§1 P1–P5 untuk passkey). Checklist di bawah hanya yang harus dikerjakan duluan.

- [ ] Audit perangkat dapur (WebAuthn/biometrik/HTTPS) → isi `Q-AUTH1` (rincian: `yang-dilewati.md` §1 P2)
- [ ] Tulis spec login staf (endpoint challenge/credential/revoke + audit) bila naik ke Pilot
- [ ] Jalankan prompt benchmark konektivitas; pakai p95 untuk AC sesi offline
- [ ] `python3 scripts/verify_docs.py` → PASS penuh sebelum serah

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| passkey_login | `test_prototype_contracts.py::test_passkey_lock_contract` (kontrak); alur klik belum otomatis — P5 | Layar Dapur terkunci tanpa jalan keluar, atau kunci tidak muncul saat flag ON |
| Semua flag Lab | `test_prototype_contracts.py::test_every_lab_flag_has_a_toggle` | Saklar passkey hilang dari Labs sementara registry masih memintanya |
