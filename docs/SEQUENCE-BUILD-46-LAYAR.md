# SEQUENCE DIAGRAM - Urutan Build 46 Layar (F01–F11 + Lintasan + Labs)

Tanggal: 2026-11-28 - Bahasa: Indonesia sederhana - Pemilik: pemilik produk
Terkait: `05-TRACEABILITY.md`, `REFERENCE-UTAMA.md`, `MATRIKS-45-FITUR-FE-FRONTEND-UIUX.md`

Dokumen ini adalah jawaban: **apa yang harus dibuat, dalam urutan apa.**
Diagram ini tidak boleh dibaca sebagai "yang di kiri dibuat dulu" - urutannya adalah
*nilai demo terbesar per effort terkecil* dan *batas konstitusi*, bukan nomor layar.

## Cara baca diagram ini

- Panah ke **bawah** = urutan pengerjaan.
- `alt` = pilihan (cabangkan ke satu bila kondisi tak terpenuhi).
- `Note` = aturan yang tidak boleh dilanggar (konstitusi).
- Nomor di setiap langkah = nomor layar di `mockup/index.html`.

## Diagram utama

```mermaid
sequenceDiagram
    autonumber
    participant U as Pengguna
    participant F as Frontend mockup
    participant B as Backend FastAPI
    participant DB as SQLite + Audit
    participant AI as provider gateway Vision/STT

    Note over U,AI: LANGKAH 1 - Pasang fondasi dulu sudah jadi sebagian
    U->>B: GET /openapi.json
    B-->>U: kontrak 18 path 21 operasi
    Note over U,AI: F01 layani klien nyata duluan sisanya jangan ditebak

    Note over U,AI: LANGKAH 2 - satu layar yang sudah BUILD nyata QC foto
    U->>F: buka #screen-09
    F->>B: POST /v1/qc/photos (foto)
    B->>DB: simpan hash chain
    B->>AI: vision <model vision/chat terdaftar>
    AI-->>B: verdict + confidence + evidence
    B-->>F: verdict, evidence, model, prompt_version
    F-->>U: chip PASS/WARN/FAIL + advisory

    Note over U,AI: LANGKAH 3 - antrean offline semua layar guru
    U->>F: input tanpa sinyal 04 05 06 08
    F->>F: simpan ke IndexedDB localStorage
    F->>B: kirim dengan Idempotency-Key
    alt HTTP 2xx
        B-->>F: SINKRON
    else gagal
        F->>F: retry 2x lalu tandai GAGAL
    end
    F-->>U: chip MENUNGGU SINKRON SINKRON GAGAL

    Note over U,AI: LANGKAH 4 - lifecycle ompreng inti hero flow
    U->>B: Terima ompreng screen-04
    B->>DB: event diterima selisih dicatat
    Note over U,AI: selisih adalah temuan bukan error
    U->>B: Hitung sisa Q1-Q4 screen-05
    B->>DB: simpan 4 nilai terpisah
    U->>B: Balikin ompreng #screen-06
    B->>DB: event dibalikin, selisih jadi WARN
    B->>DB: tulis event ke audit trail (13)
    Note over U,AI: tiap transisi satu event. Tidak satu pun boleh hilang.

    Note over U,AI: LANGKAH 5 - owner memutuskan (Hero flow )
    U->>F: buka #screen-01 Audit sisa Q1–Q4
    F->>B: GET batch + sisa
    B->>DB: sisa per kuadran
    B->>AI: rekomendasi revisi menu (advisory)
    AI-->>B: confidence + bukti
    B-->>F: kartu kuadran + evidence
    F-->>U: Tandai Perlu Revisi
    U->>B: konfirmasi revisi
    B->>DB: audit: revisi tercatat
    U->>F: buka #screen-03 Keputusan menu
    F->>B: POST /v1/menu-plans
    B->>AI: pilih kombinasi bahan (chat)
    AI-->>B: 10 menu day 1..10
    B->>B: hitung gizi deterministik
    alt DB bahan tidak ada padanan TKPI
        B-->>F: basis estimasi + label "tidak lengkap"
    else DB terisi (D4 RESOLVED)
        B-->>F: basis hitung
    end
    B->>DB: simpan menu_plan
    B-->>F: menu_plan + shopping_list
    F-->>U: Tetapkan Rencana / Lainnya

    Note over U,AI: LANGKAH 6 - triase sinyal dan eskalasi
    U->>F: buka #screen-02 Triase
    F->>B: GET sinyal (voice, klip, laporan)
    U->>F: Konfirmasi Tindak Lanjut (2-tap)
    F->>B: ACK sinyal
    B->>DB: tutup alert, catat ack
    alt verdict FAIL dan N menit tanpa ACK
        B->>B: eskalasi level 2 (Kepala SPPG)
        alt lagi M menit tanpa ACK
            B->>B: eskalasi level 3 (Dinas)
        end
    end
    B->>DB: riwayat ACK (14)
    Note over U,AI: N dan M belum ditentukan (OPEN-QUESTION)

    Note over U,AI: LANGKAH 7 - audit & verifikasi (sudah ada store.py)
    U->>F: buka #screen-13 Verifikasi rantai
    F->>B: GET audit_logs
    B->>DB: cek prev_hash -> hash
    B-->>F: utuh / terputus di baris <id>
    Note over U,AI: hash chain MENDeteksi perubahan, tidak mencegahnya.
    Note over U,AI: KLAIM TAMPER-PROOF = SALAH.

    Note over U,AI: LANGKAH 8 - cold chain + alert (F06)
    U->>F: buka #screen-14 Alert + eskalasi
    F->>B: sensor suhu -> webhook HMAC
    alt suhu di luar ambang D12
        B->>B: alert level 1
    end
    B->>DB: catat suhu per jam
    Note over U,AI: ambang suhu belum ditentukan (D12).

    Note over U,AI: LANGKAH 9 - nota supplier + sidak + pantangan
    U->>F: foto nota tulis tangan #screen-11
    F->>B: POST /v1/invoices (presign)
    B->>AI: VLM OCR per baris
    AI-->>B: baris nama qty satuan harga + confidence
    B-->>F: tabel + label Perlu dicek
    Note over U,AI: total tidak final sampai manusia konfirmasi.

    Note over U,AI: LANGKAH 10 - rantai pasok + onboarding (layar 15-25)
    U->>B: Daftar SPPG #screen-16
    U->>B: Daftar sekolah #screen-17
    U->>B: Tetapkan rute pasok #screen-18
    U->>B: Jadwal mingguan #screen-19
    U->>B: Pemberangkatan batch #screen-20
    Note over U,AI: ini fondasi siapa MENERIMA dari siapa.
    Note over U,AI: tanpanya lifecycle ompreng gantung (langkah 4).

    Note over U,AI: LANGKAH 11 - layar SPEC_ONLY (26-29, TIDAK dibangun untuk demo)
    U->>F: buka #screen-26 SOP & Halal
    F-->>U: chip OPEN-QUESTION D3 (korpus SOP belum ada)
    Note over U,AI: dilarang diisi fungsi. Tombol mati = pelanggaran.
    Note over U,AI: F02 juga terblokir provider (no embedding/rerank).

    Note over U,AI: LANGKAH 12 - Labs (30-45), default OFF, label simulasi
    U->>F: buka #screen-30 Labs & flag
    F->>F: toggle flag Lab
    alt flag LOCKED (44 face server / 45 alt provider)
        F-->>U: kartu terkunci, alasan P4 / P1
    else flag Lab
        F->>F: muat modul lazy (tanpa byte sebelum ON)
        F-->>U: kartu demo berlabel Eksperimen - data simulasi
    end

    Note over U,AI: LANGKAH 13 - Diurutkan berdasar nilai demo / effort
    Note over U,AI: Gelombang 1 sampai 8 silakan lihat tabel di bawah
    Note over U,AI: 9 sampai 10 fondasi pasok dulu 11 jangan
    Note over U,AI: 12 labs terakhir banyak yang terblokir provider
```

## Pembagian per gelombang (urut build, bukan urut layar)

| Gel | Hapus dari sini | Apa yang dibuat | Bukti selesai |
|---|---|---|---|
| 1 | Layar 18–25 + endpoint dulu | Endpoint fondasi: SPPG, sekolah, rute, jadwal, batch + tabel + audit | pytest hijau |
| 2 | Layar 09 | QC foto end-to-end nyata | `POST /v1/qc/photos` 201 + golden 20 lulus |
| 3 | Layar 04–08 | Lifecycle ompreng + antrean offline (IndexedDB) | Chip SINKRON + idempotency anti-duplikat |
| 4 | Layar 01, 03 | Audit Q1–Q4 + Keputusan menu (advisory) | Owner bisa tandai revisi + tetapkan menu |
| 5 | Layar 02, 13, 14 | Triase sinyal + Verifikasi rantai + Alert eskalasi | ACK menutup alert, hash chain utuh |
| 6 | Layar 10–12, 21–25 | Retake, Nota supplier (OCR), Sidak, Pantangan,Supplier, Rekap | Total nota tak final sebelum konfirmasi |
| 7 | Layar 15 + 26–29 | Onboarding - 26–29 tetap SPEC_ONLY (tidak dibangun) | Layar 26–29 berlabel OPEN-QUESTION |
| 8 | Layar 30–45 | Labs, default OFF, label simulasi | Semua kartu berlabel Eksperimen |

> Perhatikan: Gel 1 (layar 18–25) didahulukan dibanding lifecycle (langkah 4),
> karena tanpa SPPG/sekolah/rute, tidak ada batch yang bisa diterima/di-
> eksploitasi. Urutan di atas adalah urutan dependency, bukan urutan pikir.

## Status akumulasi (dari 05-TRACEABILITY.md)

| Status | Jumlah | Layar yang masuk |
|---|---|---|
| BUILD | 1 fitur (F01) | 09 |
| PARTIAL | 6 fitur | 01–08, 13 sebagian |
| SPEC_ONLY | 4 fitur | 26–29 + D04/D05/A01 |
| LAB | 13 flag | 30–45 (default OFF) |
| LOCKED | 2 | 44, 45 |

## Verifikasi cepat

```bash
python3 scripts/verify_docs.py --fast   # link + spec + work log
.venv/bin/python -m pytest kitchen-qc/tests -q    # 98 passed
./render-diagrams.sh                    # 56 blok, 0 gagal
```


