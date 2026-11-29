# F08 SPEC — Aduan Ortu/Sekolah Triage Agent

> **Feature ID** F08 · **Spec** v0.2 · **Spec status** Draft · **Impl status** PARTIAL
> **Owner** TBD · **Diperbarui** 2026-11-27 · **Layar** O02, X01
> **Endpoint** `POST /v1/triage` (target) · **Modul** `app/ml/m3_triage.py`
> **Test** `test_ml_m3_triage` · **Golden set** belum
> Registry status: `05-TRACEABILITY.md` §2 · Aturan: `06-SDD-PROCESS.md`

## 1. Masalah & Sasaran
Aduan orang tua/sekolah (porsi kurang, makanan dingin, anak mual) masuk dari banyak kanal dan lambat ditindak. Fitur ini mengklasifikasi aduan otomatis, menentukan severity, menjawab standar, dan — yang terpenting — mendeteksi **klaster gejala wabah dini** (suspek keracunan massal) untuk eskalasi < 10 menit.

## 2. Cerita Pengguna
- Sebagai ortu, saya melapor "anak mual setelah makan siang" dan menerima balasan tiket seketika.
- Sebagai dinas kesehatan, saya menerima alert saat ≥ 3 gejala sama di satu sekolah dalam 24 jam.

## 3. Fungsional & Acceptance Criteria
- FR-1: `POST /v1/aduan` (`{"channel":"wa|web","sekolah_id":"SDN-5","sppg_id":str,"text":str}`) → `{"ticket_id":uuid,"kategori":"kualitas|porsi|keterlambatan|kesehatan|alergi|lainnya","severity":1..4,"balasan_standar":str}`.
  - Given "anak saya mual dan pusing setelah makan siang", When triage, Then `kategori:"kesehatan"` dan `severity` ≥ **3**; `balasan_standar` berisi saran medis singkat + nomor kontak SPPG (teks id-ID).
  - Given "nasinya dingin", Then `kategori:"kualitas"`, `severity:2`.
  - Latency p95 < **15 detik**. Deterministik: input sama dikirim **3×** → `kategori` & `severity` identik ketiganya (temperature 0).
- FR-2: Deteksi klaster wabah: ≥ **3** aduan `kategori:"kesehatan"` dengan gejala sama (dari set {mual, muntah, diare, demam}) di `sekolah_id` sama dalam **24 jam** → cluster `OUTBREAK_SUSPECTED` dibuat, seluruh aduan anggota ber-`cluster_id` sama, alert ke dinas + BGN (webhook P3, D6) terkirim dalam **≤ 10 menit** sejak aduan ketiga.
  - Given 3 aduan "mual" di SDN-5 (jam 08, 10, 11), Then tepat **1** cluster, ketiga tiket punya `cluster_id` sama, `alerts` berisi 1 baris `OUTBREAK_SUSPECTED` dalam 10 menit.
  - Given 2 aduan saja, Then **nol** cluster (batas eksak ≥ 3).
- FR-3: Kanal WhatsApp (webhook masuk, signature provider) dan web form — sumber data sama ke tabel `aduan` (`channel` dibedakan).

## 4. Data Model
`aduan(id, channel, sekolah_id, sppg_id, text, kategori, severity, balasan_standar, cluster_id uuid null, created_at)` · `outbreak_clusters(id, sekolah_id, gejala, member_count, status, created_at)`

## 5. Antarmuka
- `POST /v1/aduan` (201) · `GET /v1/aduan?sekolah_id=&kategori=` · `GET /v1/clusters` (status wabah).

## 6. Pemetaan provider gateway
Serverless Inference chat (klasifikasi; temperature 0) + embeddings (pengelompokan gejala serupa) · Managed PostgreSQL · Cloud Compute + Load Balancer (webhook WhatsApp).

## 7. Non-Goals
- Chatbot percakapan panjang dengan ortu (balasan standar sekali kirim). Diagnosis medis (hanya triase + saran umum). Moderasi media sosial.

## 8. Open Question
- `D6` kanal eskalasi resmi dinas/BGN (global). `OPEN-QUESTION (D14)` (baru): definisi "gejala sama" untuk klaster — padanan kata (mual = perut mual?) yang disepakati tim epidemiologi; asumsi sementara: 4 gejala canonical di FR-2.

## 9. Verifikasi
Golden set 30 aduan (label manusia: kategori + severity): akurasi kategori ≥ **80%**; 5 kasus kesehatan → severity ≥ 3 **100%**; simulasi 3+1 aduan (3 mual + 1 telat) di 2 sekolah → tepat 1 cluster di sekolah pertama, 0 di kedua; determinisme 3× identik.

## 10. Pecahan Tugas
- [ ] Endpoint aduan (web + webhook WhatsApp) + schema respons
- [ ] Klasifier kategori/severity temperature 0 + balasan standar
- [ ] Mesin klaster gejala 24 jam (≥ 3 kasus) + alert webhook (P3)
- [ ] Halaman status cluster sederhana
- [ ] Golden set 30 aduan + skrip evaluasi
