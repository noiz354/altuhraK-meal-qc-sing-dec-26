# ADR-0007 — Login staf: PIN + passkey perangkat (bukan face recognition server)

Status: **Partially superseded 2026-12-01** · Tanggal 2026-11-27 · P4 · Terkait F11/privasi
> §2 (larangan server) diganti oleh ADR-0008: face recognition server diperbolehkan dengan
> DPIA/consent/liveness/enkripsi wajib. §1 (passkey utama) tetap berlaku.

## Konteks

Di lapangan, kru dapur memakai perangkat bersama dengan tangan basah/sarung tangan. Mengetik
PIN berulang menambah friksi. Permintaan: “face recognition untuk login”. Namun face recognition
di server berarti menyimpan biometrik (data sensitif), membutuhkan consent/DPIA, liveness
anti-spoof, dan model — yang berisiko melanggar P4 dan P1 (model lokal).

## Keputusan

1. Login staf memakai **PIN perangkat** (fallback) + **passkey WebAuthn** yang memanfaatkan
   biometrik platform (Face ID/fingerprint). Template biometrik **tidak pernah** dikirim ke
   server; server hanya menyimpan public key credential.
2. Face recognition di server **diperbolehkan** sejak 2026-12-01 (ADR-0008), dengan syarat
   DPIA/consent/liveness/enkripsi/retensi/hak hapus wajib terpenuhi. Larangan absolut ini
   sudah dicabut oleh owner; §3–§4 di bawah tetap sebagai latar penolakan historis.
3. Passkey adalah jalur utama; face recognition server adalah opsi tambahan bila DPIA lulus.
4. `face_login_server` bukan lagi flag LOCKED — tidak ada fitur flag di produk ini sejak 2026-12-01.

## Konsekuensi

- Mengurangi friksi tanpa menyimpan biometrik; Face ID/fingerprint ditangani OS.
- Butuh HTTPS (WebAuthn) dan dukungan browser; perangkat lama → PIN tetap.
- Perangkat bersama: tiap kru mendaftarkan passkey sendiri; PIN perangkat tetap untuk fallback.
- Kehilangan perangkat → revoke credential + PIN; audit login wajib.
- Demo prototipe hanya **simulasi** (tidak ada WebAuthn nyata), diberi label simulasi.

## Alternatif yang ditolak

- Face recognition server (ditolak: P4, consent, spoofing, biaya/latensi 2G).
- Wajah sebagai PIN biometric lokal (ditolak: model lokal melanggar P1; akurasi/spoofing).
- SMS OTP (ditolak: bergantung sinyal; pulau terpencil).
- PIN saja (tetap ada sebagai fallback, bukan solusi friksi utama).

## Bila face recognition server ingin ditinjau ulang

Wajib: DPIA + dasar hukum/consent, liveness, enkripsi template, retensi, hak hapus,
penyedia di luar registry (ADR-0010), flag terkunci, review legal. Tanpa itu, tetap **dilarang**.
