# 03 — Task Flows & State Models (Workflow step 4)

Sumber: `references/task-flows-and-state-models.md` + template `task-flow-state-model.md` & `ai-interaction-contract.md`.

---

# TF-01 — Dapur kirim foto → verdict advisory (F01 BUILD)

- **ID & outcome:** TF-01 — Bukti foto mendapat `verdict + gate + evidence + model + prompt_version` sebagai nasihat yang dapat diverifikasi.
- **Role/permission/entry:** Dapur `unggah bukti`; prasyarat = pilih kuartal Q1–Q4 + foto terpasang; tanpa itu aksi diblokir dekat field (error inline, bukan toast jauh).
- **Evidence/link:** `kitchen-qc/app/ai_contract.py:16` (AiResult), `kitchen-qc/app/ml/m1.py` (precheck), gate A4.
- **Completion:** entri audit + enqueue antrean (`Menunggu sinkron`) + badge verdict teks+bentuk; bukan hanya warna.

| Step | Actor/action | Decision/alternative | Side effect | Recovery |
|---|---|---|---|---|
| 1 | Kru pilih Q1–Q4 | Alternatif: Q salah → ubah via radio/keyboard panah | seleksi `selQ` lokal | Esc / pilih ulang |
| 2 | Pasang foto (file input / simulasi) | Alternatif: blur/gelap → precheck beri panduan retake | file lokal + preview, `hideCaptureError()` | ganti file |
| 3 | Tekan **Kirim bukti** | Cabang: tanpa foto → error dekat tombol; tanpa Q → error dekat Q | — | perbaiki field yang ditandai |
| 4 | Sistem nilai (sim/m1): verdict+gate+evidence+model+prompt | Cabang: evidence kosong → gate `needs_review` (bukan auto) | `pushAudit()` + enqueue `Q-xx Menunggu` | `Sinkron semua` nanti |
| 5 | Owner baca keputusan di sheet/audit | — | audit terurut baru→lama | interupsi: reload memulihkan via hash; batal menutup panel, fokus kembali |

# TF-02 — Kerja offline & pemulihan (SC/umum)

- **Outcome:** Aksi tetap terekam saat tidak ada jaringan dan pulih tanpa kehilangan.
| Step | Action | Branch | Side effect | Recovery |
|---|---|---|---|---|
| 1 | Aksi apapun (sinyal, sisa, balik, nota) | Offline → enqueue `retry 1/2` | `localStorage` antrean | `Sinkron semua` → `retry 2/2 → SINKRON` satu per satu; `GAGAL → Coba lagi` |

# TF-03 — Retake foto (F01 retake D02)
- **Entry:** stub advisory `retake-guide`; pilih `blur` vs `gelap` → pesan berbeda (satu tindakan konkret).
- **Recovery:** tidak menutup konteks bukti sebelumnya.

# TF-04 — Nota supplier (F04 SPEC_ONLY)
- **Outcome:** Foto nota → tabel 5 baris + `Coba lagi` per field `Perlu dicek`; total tidak final sampai dikonfirmasi. Delay juli (sisa 7 hari) bukan waktu nyata — label `rencana`.

# TF-05 — Antrean offline lanjutan (SC04)
- **Visible:** `role="status"` `N menunggu` (bukan angka saja); baris `GAGAL` menyimpan `alasan mono`.

# TF-06 — Audit hash chain (A02)
- **Outcome:** `Rantai utuh` vs `Rantai terputus di baris <id>` (baris ditandai); tidak klaim tamper-proof, hanya deteksi.

# TF-07 — Alert & eskalasi (X01)
- **Outcome:** stepper `Terkirim → Menunggu ACK (N menit) → Eskalasi`; `Konfirmasi tindak lanjut` 44px; tanpa ACK → naik level; ACK tercatat + `Ack oleh`.

# TF-08 — Intake.stub (EDU) — F02/F04/F07/F09/F10
- **Untuk:** 26 SOP D3, 27 NL-to-SQL read-only, 28 pelatihan, 29 platform. Selalu `SPEC_ONLY` + `OPEN-QUESTION`; tombol `Cari/Jalankan/Putar` memberi pesan explisit + audit stub, bukan hasil nyata.
