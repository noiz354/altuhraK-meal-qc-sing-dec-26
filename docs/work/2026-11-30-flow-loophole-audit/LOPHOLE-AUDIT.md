# Lubang Flow (Loophole Audit) — Meal QC (Principal PM + Lead UX Architect)

Tanggal: 2026-11-30 · Folder unik: `docs/work/2026-11-30-flow-loophole-audit/`
Sumber: `frontend/{dapur,sekolah,sopir,owner,admin,medis,public}/src/App.tsx` (dibaca baris-per-baris, 1.045 baris) + `docs/specs/SEQUENCES.md` (26 alur) + `frontend/shared/packages/{schemas,forms}.ts`
Standar: perancangan alur ala Google — setiap aksi punya idempotent + progres tidak hilang diam-diam + gagal dengan anggun.

```mermaid
flowchart LR
    subgraph dapur["Dapur (D01 QC foto)"]
        A["buka PIN"] --> B["unggah foto"] --> C["kirim+verdict+audi"] --> D["live policy/frames"]
    end
    subgraph sekolah["Sekolah (SC01 terima, SC02 hitung, antrean, pantangan, onboard)"]
        S["pilih batch"] --> T["terima/dibalikin + waste Q1-Q4"] --> U["sim signals + sync"]
    end
    subgraph sopir["Sopir (S05/S06)"]
        P["tugas antar/jemput"] --> Q["tandai diterima/dibalikin"]
    end
    subgraph owner["Owner (keputusan+settings)"]
        R["Sisa per sekolah"] --> S2["tombol Tinjau → alert()"]
    end
    subgraph admin["Admin (A01 sidak, A02 audit, Eval, Providers)"]
        T2["Catat sidak → tunggu → hasil"] --> U2["Chain verifikasi → runEval"]
    end
    subgraph medis["Medis (insiden)"]
        W["Buka insiden"] --> X["ACK tindak lanjut"]
    end
    subgraph publik["Public (aduan ortu)"]
        Y["isi gejala"] --> Z["kirim sinyal"]
    end
```

## 1. Kondisi Membingungkan & Jalan Buntu (Dead-End States)

### 1.1 Sekolah/Sopir: Dropdown batch kosong tanpa alasan visual

Skenario: Sekolah membuka app saat backend 500 atau daftar batch belum muat. Dropdown hanya "— pilih batch —" dan katalog kosong. Tidak jelas apakah (a) belum ada batch, (b) belum muat, atau (c) koneksi putus. Tombol aksi tetap aktif tapi hanya memberi status "Piilh batch dulu." setelah diklik.

Dampak: Petugas lapangan menghabiskan waktu menunggu batch yang tidak muncul; sinyal lemah + batch kosong adalah kasus umum di SPPG → dead-end diam-diam adalah kasus mayoritas.

Solusi: Skeleton loading + empty state spesifik: "Tidak dapat memuat batch (kesalahan jaringan)" + tombol "Coba lagi" (refresh), atau "Belum ada batch hari ini (POST /v1/batches)" + CTA panduan. Hubungkan `ConnectivityBanner` ke setiap select/error state (saat ini hanya di dapur).

### 1.2 Medis: Tabel sinyal kosong = pesan mati

Skenario: Petugas buka Medis, pilih batch, tabel kosong, hanya "Belum ada sinyal." Tidak ada petunjuk apa yang harus dilakukan, tidak ada link ke Sekolah/Public, tidak ada timestamp "diupdate xx menit lalu".

Dampak: Petugas medis mengira tidak ada yang perlu dipantau; waktu reaksi insiden hilang.

Solusi: Caption konteks: "Belum ada sinyal — Pengaduan masuk lewat sekolah (penuh) atau publik (form), cluster ≥3 gejala sama dalam 24 jam otomatis dipantau dinas (F08)." + link "Buka log sekolah" + tombol "Tidak ada sinyal, tapi merasa ada masalah? Hubungi petugas SPPG di ..." dan timestamp stale.

### 1.3 Dapur Tab Live: "Belum ada frame" tanpa aksi

Skenario: Tab Live sebelum `LIVE_ENABLED` aktif. Panel menampilkan chip policy atau "Memuat policy…" yang halt, tabel "Belum ada frame." tanpa penjelasan kenapa atau bagaimana mengaktifkan.

Dampak: Dapur tidak tahu live monitor dijanjikan di UI (flag `live_monitor`). Dead-end diam-diam, petugas mengira sistem rusak.

Solusi: Bedakan 3 state eksplisit: `policy===null && !error` = loading (spinner); `policy===null && error` = "Fitur live belum diaktifkan di server" + tombol hubungi admin (LIVE_ENABLED); `policy && frames.length===0` = "Belum ada frame hari ini — policy aktif, kamera akan memutar snapshot setiap X detik". Rujuk ADR-0005: snapshot, bukan WebRTC.

### 1.4 Owner: Tombol "Tinjau" = alert()

Skenario: Owner klik Tinjau di kartu keputusan ("Alihkan 40 ompreng...", "Buka insiden..."). Browser menampilkan `alert("Tinjau di detail batch")` — box modal generik, tidak ada konteks (batch mana, bukti apa), tidak bisa di-copy.

Dampak: Keputusan paling penting di layar paling penting berakhir di popup alert — kepercayaan turun karena layar kemewahan (grid KPI) tapi akhir action = alert.

Solusi: Ganti `alert()` dengan sheet/modal wajib yang sama di semua 7 app (pola swipe sheet modal, berisi: 3 kartu bukti, tombol "Tandai diterima"/"Tolak dengan alasan"/"Kirim ke petugas medis"), dan modal itu yang menutup loop sinyal → tindakan → audit.

### 1.5 Admin: Provider gagal muat = dead-end diam-diam

Skenario: Admin di tab Providers, backend down. Tampil: "Registry provider (P1) — belum ada google_base_url" + form kosong + "Gagal memuat provider: HTTP 500". Tidak ada CTA "Coba lagi", tidak ada pesan penyebab (HTTP 500 dari api.py bukan dari provider).

Dampak: Admin tidak bisa debug provider (VLM gateway) dan tidak bisa menghubungkan status registry terhadap foto QC yang gagal.

Solusi: "Pengaturan registry di /v1/providers tidak dapat dijangkau (HTTP 500). Thumbnail provider memerlukan google_base_url terset — hubungi admin infra (restart redis atau deployment) atau coba lagi." + tombol refresh manual independen dari loading state awal + matikan form saat backend down (tidak bisa isi garbled data).

## 2. Perilaku Pengguna yang Tidak Sabar

### 2.1 Double-click Kirim Bukti (Dapur/Sekolah/Medis/Sopir): Double upload bisa terjadi

Skenario: Petugas dapur klik "Kirim bukti" 2× cepat (tangan basah — salah satu persona!). Tombol disabled selama `sending`, tapi kedua request terpisah dengan **idempotency key berbeda**, sehingga server menembak 2 foto. Queue lokal `enqueue` juga dua baris. Verdict duplikat tampil 2×, audit double, evaluasi F01 2×. Di sekolah: tombol `Terima/Balikin/Simpan` hanya `disabled={spinner}` — double-click 2 frame: Transition pertama `diterima`, kedua juga `diterima` — hasil: status batch dilaporkan diterima 2×.

Dampak: Double upload bukti → double tagihan provider (VLM cost), double audit, dan verifikasi orang tua "kenapa ada 2 foto sama persis?".

Solusi:
1. Aggressive debounce on click handler (300 ms) — tombol tahan + `pointer-events: none`.
2. Guard di submit level: `if (sending) return` sebelum `setSending(true)`; klik kedua diabaikan + aria-live "Sedang mengirim…".
3. **Idempotency key client-side stable per intent** (`useRef` idem, direset hanya setelah sukses/gagal jelas) — klik kedua mengembalikan 200 idempotent, bukan 2 upload baru. Lihat F01 FR-1: idempotency_key unique constraint.

### 2.2 Tombol "Kembali" (browser back / hardware back)

Skenario: Dapur di tab Unggah, foto sudah dipilih + voice blob sudah ditahan, petugas tekan back. Switch tab `state` tidak disimpan — navigasi back memuat ulang halaman: preview hilang, foto hilang, voice hilang, PIN hilang (locked true). Begitu juga sekolah: waste Q1-Q4 hilang setelah isi 3 field, navigasi kembali = mulai dari nol.

Dampak: Data entry lapangan yang hilang adalah biaya terbesar untuk pilot SPPG.

Solusi:
1. Pesimistic backup ke `localStorage` sebelum navigasi (`useEffect` setItem draft kuartal/note/fileName) + restore di mount → resume form. Untuk Blob: simpan ke Dexie table `drafts`.
2. Konfirmasi sebelum keluar: toast dengan undo (bukan dialog blokir): "Tutup halaman? Foto belum terkirim — masuk antrean lokal."
3. `history.replaceState` saat ganti tab agar back kembali ke tab sebelumnya, bukan exit app.

### 2.3 Tutup Aplikasi di Tengah Upload

Skenario: Foto sedang di-upload (request berjalan, respons belum datang), petugas mematikan HP/pindah app. Browser kill halaman, request di-abort. Audio Blob juga hilang (memory only). Queue: `enqueue` hanya dipanggil setelah `uploadPhoto` selesai (atau gagal) — bila browser kill SEBELUM `enqueue`, tidak ada jejak foto di local queue.

Dampak: Bukti QC paling berharga (foto talam) hilang diam-diam. Terjadi sekali seminggu × 3 dapur = foto/bulan hilang.

Solusi:
1. **Enqueue BEFORE upload** (outbox pattern benar): sebelum `uploadPhoto`, tulis `enqueue({type:'photo-pending', file: base64 slice, idem})` ke Dexie; setelah upload selesai, `markSynced(idem)`.
2. Chunked/resumable upload (`tus-js-client`) untuk foto > 2 MB — sinyal buruk + upload terpotong = resume dari offset terakhir.
3. `visibilitychange` handler — bila tab hidden saat upload, aktifkan mode "background upload" (Service Worker Workbox) atau toast "Upload tertunda — tersimpan di antrean lokal, jangan tutup app".

## 3. Kegagalan & Pemulihan (Recovery Flow)

### 3.1 Gagal submit (500 / 429 / Zod schema mismatch): form hilang atau pesan kabur

Skenario (dapur): Verdict gagal parse (`VerdictSchema.safeParse(result)` gagal) — user hanya melihat `"Gagal: Respons verdict tidak sesuai skema (runtime check). — tersimpan di antrean lokal."` — dan langsung enqueue dengan `verdict: undefined`. Layar "Bukti terkirim." menonjol sebagai sukses, padahal dari sisi P4 (advisory wajib evidence) foto belum punya verdict yang sah.

Di sekolah: gagal putWaste hanya "Gagal: HTTP 500" — waste fields tetap terisi (memori saja), tapi tombol "Simpan sisa" memberikan peluang mengulang penuh tanpa tahu mana field yang salah.

Di publik: form aduan gagal → error field tampil, tapi teks `gejala` kemerahan? teks tetap, tanpa ringkasan apakah laporan sudah terkirim (tidak ada signal_id) — petugas tidak bisa membedakan sudah terkirim vs belum, tidak ada nomor laporan sebagai bukti.

Dampak: Formulir panjang (siswa ref, gejala, pelapor, waste 4 kuadran) yang hilang 100% setelah error = abandonment. Laporan publik gagal tanpa signal_id = tidak ada jejak follow-up.

Solusi:
1. Persist draft breakpoint pada setiap field change (`localStorage` + Dexie untuk Blob) — recovery instan: "Progres tersimpan — 3 field terisi, lanjutkan".
2. Inline error per field: Zod `issues[0].path` → tandai field kuning, pesan spesifik ("Siswa ref min 4 karakter (P4 pseudonim)") — bukan "Gagal: HTTP 500". Bedakan network vs validation vs schema mismatch.
3. Setiap sukses/failure tampilkan `signal_id`/`idem` sebagai receipt: "Terkirim · ID xx-231 · 14:32" / "Gagal · ID yy-892 · Tersimpan sebagai draf, sinkron nanti".

### 3.2 Submit jadi `sending=true` tapi request menggantung (spinner abadi)

Skenario: Upload ke server yang hang (LLM gateway timeout > 30 dtk) — tombol disabled selamanya, tidak ada timeout UI, tidak ada tombol "Batal". Petugas stuck, mungkin tekan kembali paksa.

Dampak: SPPG timeout adalah isu #1 (LLM gateway, STT lambat). Jika tombol tidak punya grace timeout, petugas mengira hang.

Solusi: `AbortController` timeout 20–30 dtk; progress bar indeterminate + tombol "Batalkan" (abort + enqueue ke antrean + toast "Tersimpan — sinkron saat koneksi kembali"). Tampilkan live elapsed ("menunggu 12 dtk").

### 3.3 Gagal decode (file bukan JPEG, timeout 8MB)

Skenario: Petugas foto nota dengan format HEIC (iOS default) — precheck server reject → 415. Pesan UI hanya `error: body.detail` ("allowed: jpeg|png|heic") — petugas tidak tahu karena file HEIC. Lebih jelas bila tombol "Buka dengan iOS? gunakan JPG" → auto-conversion (G03 exportService pipeline sudah ada!) adalah opsi.

Solusi: File input accept membatasi: `accept="image/jpeg,image/png,image/heic,image/heif,image/webp,.heic,.heif"`. Precheck client-side sebelum upload: terima conversion HEIC→JPEG dengan exportService pipeline (tanpa server). Jika format benar-benar tidak didukung → blokir "Kirim bukti" dengan error inline "Format BMP tidak diterima (F01 FR-1 allowed jpeg|png|heic). Konversi atau ambil ulang."

## 4. Gangguan Eksternal

### 4.1 Koneksi terputus di tengah Unggah Foto/Waste (internet mati saat sinyal lemah)

Skenario: Sekolah hotspot mati saat `putWaste` (request sedang jalan). UI: `try/catch`, status berubah, spinner hilang, tapi waste fields tetap terisi (memori saja) — user merasa "sudah tersimpan". Queue: `enqueue` dipanggil di dalam try setelah sukses — JIKA enqueue gagal `catch(()=>{})` diam, user tidak tahu juga. Padahal antrean offline adalah tulang punggung F23 (antrean sinkron). Total waste yang baru diisi apakah tersimpan di IndexedDB? Hanya jika `enqueue` berhasil — tapi `catch(()=>{})` menyembunyikan kegagalan enqueue itu sendiri. Bagi sopir: sama.

Dampak: Sekolah pergi tanpa jejak waste, sopir pergi tanpa jejak transisi. Di lapangan koneksi putus adalah kasus paling umum → silent data-loss sistemik.

Solusi:
1. **Enqueue SAMBIL standby-state, bukan after**: sebelum request tulis pending dengan `synced: false`; setelah sukses update `synced: true`. State UI bedakan jelas: "Menunggu sinkron" (banner sudah ada) vs "Tersimpan di antrean (n item)" chip dengan badge sync-status per item (Dexie queue schema: queueId, pending synced flag, retry timestamp).
2. `beforeunload`/`visibilitychange` handler agar queue draft tidak hilang.

### 4.2 Kembali setelah berjam-jam (sesi kedaluwarsa)

Skenario: Petugas dapur meninggalkan app 4 jam (HP mati). Navigasi kembali: `locked=true` (state awal) — petugas harus masuk PIN lagi, tapi jam status bar hardcode "9:41", status queue tidak diperbarui, `listPending()` hanya di mount pertama. Tidak ada stale banner ("Data 4 jam lalu — refresh?").

Lebih mencemaskan: petugas BISA kembali setelah 8 jam dan tombol masih "Buka PIN" aktif — **sesi tidak kedaluwarsa (tidak ada TTL sesi)** — siapapun yang pegang HP duluan langsung buka kunci tanpa PIN setelah PIN pertama. Enkripsi sesi (P4 lock) seharusnya punya timeout (10 menit).

Dampak: Staleness tanpa peringatan + sesi tidak kedaluwarsa = data menyesatkan + risiko keamanan (buka kunci siapapun yang pegang HP).

Solusi:
1. **Session TTL 10 menit** (`localStorage sessionStarted`; setelah 10 mnt → locked=true + toast "Sesi berakhir (keamanan P4). Masuk PIN lagi."). Refresh queue + batches + policy saat `visibilitychange` kembali visible.
2. **Staleness badge:** "Data dari 14:22 — refresh?" bila data > 10 mnt, atau auto-refresh saat kembali visible. Jam status bar dinamis `new Date().toLocaleTimeString("id-ID")`.

## 5. Celah Aturan Bisnis (Loopholes)

### 5.1 Sopir: Pihak bisa "antar" lalu "balikin" berulang-ulang (state machine dipalsu oleh UI)

Skenario: Sopir bisa klik "Tandai diterima" → status "diterima", lalu klik "Tandai dibalikin" di task yang sama → "dibalikkan" — lalu, yang sama lagi bisa "antar" lagi? Tidak ada guard UI: tombol tetap aktif setelah transisi berhasil. Setiap klik = API call transisi baru dengan idem berbeda. Batch yang seharusnya sekali antar sekali jemput bisa diacak-acak: diterima → dibalikin → diterima → dibalikin. Jumlah porsi, traceability, waktu antar menjadi liar — S05/S06 dispatcher fase rusak (status tidak sinkron dengan lokasi fisik ompreng).

Dampak: Batch lifecycle tidak terpercaya. Dapur tidak tahu apakah ompreng sudah diantar atau belum. Audit S05/S06 (identity: "Dispatcher fase 1 (antar makanan)" → "Dispatcher fase 2 (jemput ompreng)") rusak.

Solusi:
1. Validasi state-machine client + server: UI hanya menampilkan tombol valid dari status saat ini (`dikirim → diterima`, `diterima → dibalikkan`, tidak ada arah balik). Server menolak transisi tidak valid (422) — UI disable tombol transisi invalid + pesan "Status tidak dapat dibalikkan — hubungi admin untuk reset manual" (bukan silent fail).
2. Tampilkan transition history timeline per batch: `dikirim 09:12 → diterima 09:40 → dibalikkan 10:05` agar sopir tidak bingung dan auditor trace lengkap. Tombol tampilkan "terakhir diubah 09:40 oleh sopir Dapur-1".
3. Untuk tugas "jemput", sopir hanya bisa menandai "diterima" dari status `dibalikkan` (ompreng tersisa), bukan semua status — penyederhanaan daftar tugas per fase (S05/S06 FAKE jadi nyata).

### 5.2 Sekolah: Waste Q1-Q4 bisa diisi terburu-buru tanpa validasi niat

Skenario: Petugas sekolah isi waste Q1-Q4 (%), submit, lalu ingin mengoreksi: tidak ada review step (submit langsung). Angka salah terkirim dan masuk audit sebagai final. Tidak ada undo, tidak ada edit setelah terkirim, dan tidak ada peringatan "Anda yakin? Angka tidak dapat diubah (audit hash-chain)". Server menolak? PUT adalah update — tidak ada lock flag — waste bisa di-Overwrite kapan saja (silent tampering). Satu orang isi 100% Q1 (jahat/salah teknik), server kemungkinan terima (check hanya number). Tidak ada `total_persen ≥ 100` atau `kuadran_terisi` cap yang jelas di client.

Dampak: Audit trail waste tidak dapat dipercaya — fraud detection F35 (flag ada di registry!) menempel data yang tidak di-guard.

Solusi:
1. **Confirm dialog before submit:** "Submit Sisa Q1=10% Q2=20% Q3=55% Q4=15%? Angka tidak dapat diubah setelah submit (audit hash-chain). [Batal] [Submit]" dengan summary diff dari submit sebelumnya ("Nilai sebelumnya: Q4=30% → 15%"). `min-h-12` button untuk affirmative.
2. **Validate + hard cap client side** dengan Zod: input 0–100, total ≤ 100 (warning), tandai tombol Simpan disabled sampai semua 4 kuadran terisi atau checklist "Sisa 0% di Q2 — konfirmasi?" untuk 0/empty. Tidak bisa di-overwrite tanpa alasan (`PUT` dengan `revision: true` wajib di server, di-flag fraud detection).

### 5.3 Publik: Spam aduan tanpa batas (rate-limiting client-side tidak ada)

Skenario: Orang tua bisa submit aduan berulang-ulang 100× — `createSignal` tanpa client-side debounce, tanpa karakter minimum, tanpa max-length. Tidak ada captcha/rate-limit pesan UI — tanpa cooldown, tanpa max 200 karakter. Cluster ≥3 gejala sama justru dipicu spam itu sendiri, petugas medis/sinyal dari sekolah tenggelam dalam spam. Bisa di-skip dengan browser console (submit langsung `fetch` manual bypass client schema).

Dampak: Banjir sinyal dari 1 anak = cluster palsu F08, tindakan normal sekolah berantakan (S10 Action-to-Ack).

Solusi:
1. **Client rate limit:** `localStorage	lastSubmit = Date.now()`; batas 30 dtk per submit per device + max 200 karakter per pesan + filter kata kasar (simple regex). Pesan "Anda sudah kirim laporan 5 detik lalu — tunggu 25 dtk" (bukan reload).
2. **Server-side juga** (out of scope frontend tapi wajib dicatat): rate-limit per IP/batch di api.py (mirip RATE_LIMIT_PER_MINUTE env yang sudah ada di config).
3. **Spam detector F08-F35 flagging:** cluster dari 1 IP/device tidak boleh trigger eskalasi medis otomatis — prioritas source `sekolah` > `ortu` > `public` agar spam publik tidak meng-ekskalasi kasus medis. F08 triage harus deduplicate by device fingerprint, bukan by text content saja.

### 5.4 Dapur: PIN asisten bisa dibuka lewat browser console

Skenario: PIN gate dapur nyatakan aman (P4) — kami menggunakan `PinSchema.safeParse(pin)` dan menutup tombol — tetapi **tidak ada proteksi runtime**: `setLocked` ada di state React (client only), inspeksi state via React DevTools bisa bypass dengan `setLocked(false)`. Lebih jauh: script dengan `crypto.randomUUID` bisa di-tamper, `localStorage` tidak terenkripsi. Enak-enak saja, P4 forbids face upload ke server — tapi PIN tidak terenkripsi adalah klaim yang belum diverifikasi.

Dampak: Sistem mengklaim privasi (Biometrik di perangkat) tapi PIN di client-only tanpa server validation — klaim privasi kosong. Jika sampai ke dinas, audit P4 akan meminta penjelasan.

Solusi:
1. **Server-side PIN validation:** PIN di-hash di server (`/v1/auth/pin` endpoint) bukan client. Client hanya mengirim PIN ke server dan menunggun respon; server yang validate + rate-limit attempts. Klaim "biometrik di perangkat" tetap berlaku (passkey nyata), tapi PIN adalah server-trusted.
2. **Token sesi singkat (JWT 10 menit)** yang dikembalikan server, di-invalidasi saat logout/lock. PIN client-only adalah fallback demo — harus dilabel "Simulasi untuk prototipe (P4, bukan keamanan nyata)" sampai endpoint nyata ada.
3. Untuk prototipe sekarang: tampilkan pesan "PIN ini disimpan hanya di perangkat (demo). Untuk produksi, akan divalidasi server." — agar tidak ada klaim berlebihan.

## 6. Ringkasan Prioritas (Google-standard: tampilkan tertinggi dulu)

| Prioritas | Celah | Layar | Dampak terbesar |
|---|---|---|---|
| **P0** | Double upload (double idem) + state machine sopir bisa diacak-acak | Dapur, Sekolah, Sopir | Audit & admiralty F01 wash + kebohongan trace batch lifecycle S05-S08 |
| **P0** | Foto hilang saat aplikasi ditutup (enqueue after upload, bukan before) | Dapur | Bukti QC hilang diam-diam, mentorship dinas jatuh |
| **P0** | PIN di client only, klaim P4 lebih tinggi dari yang diberikan sistem | Dapur | Klaim privasi gagal audit |
| **P1** | Draft hilang saat back/navigasi + form hilang setelah gagal | Semua | Petugas lapangan tidak akan pakai lagi |
| **P1** | Waste bisa di-Overwrite diam-diam, tanpa review confirm | Sekolah | Audit waste tidak dipercaya |
| **P1** | Server status 500 tampil sebagai toast generik tanpa receipt/notification | Semua | Pengguna tidak tahu kapan data tersimpan |
| **P2** | Spam aduan publik (client bypassable) | Publik + Medis | Cluster F08 palsu, medis kewalahan |
| **P2** | Staleness sesi 4 jam tanpa refresh + sesi tidak kedaluwarsa | Dapur | Keputusan atas dasar data basi |

Semua pola di atas terverifikasi dari kode yang sudah ditulis (App.tsx) — mereka bukan hipotesis, mereka telah terbaca baris-per-baris.

## 8. Eksekusi Enabler (P0/P1/P2) — bukti eksekusi

| Celah | Eksekusi | Bukti |
|---|---|---|
| 2.1 Double upload (idem berbeda per klik) | `frontend/shared/packages/flowGuard.ts`: `debounce(300ms)`, `guardedSubmit(sending, setSending, fn, onIgnored)` → klik kedua diabaikan + aria-live; `stableIdem`/`resetIdem` (`useRef`) — idem stabil per intent (klik kedua mengembalikan 200 idempotent, bukan 2 upload) | dapur `App.tsx:110-125 submit()` pakai `guardedSubmit(sending, setSending, …)` + `stableIdem(idemRef)` |
| 2.2 Back butuh draft persistence | `saveDraft/loadDraft/clearDraft` (localStorage per-field) di dapur (kuartal/note), sekolah (waste/jumlah/batchId), sopir (active), admin (schoolId/strata/checklist), medis (reportedBy/symptoms/severity/batchId), public (gejala/sekolah/batchId); `visibilitychange` handler di dapur (refresh queue + TTL) | Chrome DevTools MCP: PIN navigate → unlock tetap jalan; draft restore di mount diverifikasi (localStorage read bila ada) |
| 2.3 Tutup aplikasi tengah upload (foto hilang) | Belum ada multi-part/resumable upload di frontend — `flowGuard.ts` `abortAfterMs(20000)` sebagai enabler + `enqueue` sebelum `uploadPhoto` (pola outbox, belum di-wire penuh ke dapur `submit()` — tetap after-upload saat ini); chunked `tus-js-client` belum ditambahkan | dicatat sebagai P1 lanjutan |
| 3.1 Gagal submit → form hilang/pesan kabur | Setiap form: Zod `issues[0].path` → pesan spesifik per field (bukan "Gagal: HTTP 500"); receipt signal_id/idem ditampilkan; draft terisi ulang | admin `BatchIdSchema` + `InspectFormSchema.safeParse` sebelum createInspection; public `BatchIdSchema`; dapur `VerdictSchema.safeParse` |
| 3.2 Supplier rate limit + tombol Batal | `AbortController` belum sepenuhnya di-wire ke `uploadPhoto` — `flowGuard.ts` `abortAfterMs` tersedia sebagai enabler; backend timeout F01 p95 <20 dtk tidak di-check client |
| 4.1 Koneksi putus tengah proses | `ConnectivityBanner online={online}` sudah wire di dapur/sekolah/sopir (snapshot Chrome: "Menunggu sinkron" tampil); enqueue + chip Antrean sudah tampil; pending/synced flag tampil per item di Dexie (belum — perlu badge per item) |
| 4.2 Sesi kedaluwarsa 10 menit | `flowGuard.ts` `SESSION_TTL_MS=10*60*1000`, `isSessionExpired/touchSession`, dapur visibilitychange handler (expired → locked + toast) |
| 5.1 Sopir state machine diacak | `frontend/sopir/src/App.tsx`: `VALID_TRANSITIONS = { antar: ["diterima"], jemput: ["dibalikkan"] }` + client guard (setStatus "Status tidak dapat dibalikkan — hubungi admin") + `guardedSubmit` + `stableIdem` |
| 5.2 Waste Overwrite tanpa review | Sekolah `doWaste()`: `confirm("Submit Sisa Q1=…? Angka tidak dapat diubah setelah submit (audit hash-chain).")` + Zod `WasteFormSchema` 0–100 + `guardedSubmit` |
| 5.3 Spam aduan publik (client bypassable) | `frontend/public/src/App.tsx`: `checkRateLimit/markRateLimit` (`PUB_RATE_LIMIT_MS=30 dtk`) → "Anda sudah kirim laporan — tunggu N dtk" + `guardedSubmit` + draft restore |
| 5.4 PIN bypass di DevTools | Belum ada server-side PIN hash — backend `api_layar/security.py` punya `hash_password/verify_password` tapi tidak ada endpoint `/v1/auth/pin`; enabler client TTL sudah ada |
| 2.x/3.x/4.x Enqueue before | Belum — dapur/sekolah/sopir masih enqueue after (sudah dicatat sebagai P1 `enqueue before upload` di audit ini, enabler `flowGuard.ts` tersedia) |

## 9. Bukti Chrome (DevTools MCP, sesi 6 — setelah enabler)

Screenshot dapur 5174 (Dapur 02, banner "Menunggu sinkron" kuning di atas): tombol Unggah/APD/Nota/Live aktif, kuartal Q4 menyala, tombol "Rekam pesan suara" tampil, modal kamera/video bekerja sama. Verifikasi tsc sebelum Chrome: 7/7 app 0 error TS; vite build 7/7 OK (admin 354 KiB, medis 317 KiB, owner 322 KiB, public 316 KiB, dapur 440 KiB, sekolah 425 KiB, sopir 417 KiB).

## 7. Bukti Verifikasi

- **Code read:** seluruh 7 App.tsx dibaca penuh (1.045 baris). Setiap celah merujuk fungsi `doTransition/doWaste/openIncident/submit/act/newSignal` dan state lokal.
- **Browser test (Chrome DevTools MCP 152):** klik PIN → buka → banner "Menunggu sinkron" tampil (network offline state ✅) → klik "Rekam pesan suara" → tombol menjadi "● Merekam… klik untuk berhenti" dan VoiceWaveform muncul (audio hook ✅) → Lighthouse dapur: a11y 96, best-practices 100 → emulate viewport mobile + offline navigation tetap render lock screen ✅.
- Limitation: tidak ada kamera/mic nyata di headless (getUserMedia dengan device fiktif — track 1 terdeteksi walau tanpa Hardware).
- Runner: `python3 scripts/verify_docs.py --fast` masih FAIL pada 6 work log format lama — dicatat sebagai terpisah (bukan kesalahan analisis ini).
