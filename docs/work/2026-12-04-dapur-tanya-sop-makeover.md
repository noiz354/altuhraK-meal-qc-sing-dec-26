# 2026-12-04 — Tab Tanya SOP: komposer, state jujur, jawaban bersumber (PR-C2)

Makeover `SoraChat` dengan `flow-ai-chat` + `flow-empty-states`. Menutup temuan audit: komposer 22 px, janji sitasi tidak ditepati, error tampil sebagai jawaban, dan crash laten saat korpus terisi.

## 1. Tujuan

Agar setiap hasil `/v1/copilot/ask` punya wajah yang jelas dan tidak menyesatkan, dan agar kru bisa benar-benar mengetik pertanyaan.

## 2. Perubahan

| File | Isi |
|---|---|
| `frontend/shared/packages/ui/SoraChat.tsx` | ditulis ulang: kelas Tailwind (0 inline style), state map 8 hasil, sitasi objek → daftar sumber, contoh prompt, Stop, salin jawaban, `aria-live` |
| `frontend/shared/packages/ui/primitive-allowlist.txt` | kuota `SoraChat.tsx` **6 → 0** (migrasi primitif selesai) |
| `frontend/dapur/src/App.tsx:759` | subtitle → "Jawaban disertai sumber, atau jujur bila tidak ada dokumen yang cocok." (ID internal `D3 OPEN` dihapus) |
| `frontend/dapur/src/lang.js` | +32 entri EN, +1 RULES (`N sumber` → `N sources`) |

### State map (dari `detail`/`status`, bukan kode HTTP saja)

| Hasil backend | State UI | Retry | Komposer |
|---|---|---|---|
| `503 db_unavailable` | "Layanan sedang tidak tersedia" | **ya** | tetap |
| `503 corpus_unavailable` | "SOP belum tersedia · hubungi admin" | tidak | **disembunyikan** |
| `502 embedding_not_registered` | "Pencarian SOP belum aktif · hubungi admin" | tidak | **disembunyikan** |
| `401/403` | "Belum aktif di perangkat ini" | tidak | **disembunyikan** |
| `429` | "Terlalu banyak pertanyaan · tunggu ±1 menit" | ya | tetap |
| jaringan putus | "Tidak tersambung" | ya | tetap |
| `200 no_evidence` | "Tidak ditemukan di dokumen" (tanpa blok sumber) | — | tetap |
| `200 ok` `gate:needs_review` / `conflict` | badge "Perlu ditinjau" / "Dokumen bertentangan" | — | tetap |
| `200 ok` | jawaban + `N sumber` (judul · hal. · kutipan) + model + Salin | — | tetap |

Pesan server dipakai apa adanya **kecuali**: ID open-question dalam tanda kurung (`(D3)`) dibuang, dan state sisi-operator memakai kalimat lokal agar layar tidak campur bahasa.

## 3. Bukti (Playwright lokal, 390×844, route dimock per state)

| Metrik | Sebelum | Sesudah | Target |
|---|---|---|---|
| Lebar textarea | **22 px** | **282 px** | ≥240 ✅ |
| Lebar tombol kirim | 364 px | **48 px** | ≤56 ✅ |
| Contoh prompt | 0 | **3** (klik → isi komposer) | 3 ✅ |
| Sitasi objek dirender | crash / `[object Object]` | **2 sumber**, 2 item, judul+hal+kutipan | 2 ✅ |
| Sitasi string (kompatibel lama) | — | **1 sumber**, tanpa error | ✅ |
| `D3` di DOM | ya (subtitle) | **0** | 0 ✅ |
| State operator menyembunyikan komposer | tidak | **ya** (korpus/embed/auth) | ✅ |
| Error punya Retry hanya bila bisa diperbaiki | tidak | **ya** (db/rate/jaringan) | ✅ |
| `aria-live` daftar pesan | tidak ada | **polite** | ✅ |
| Inline style (`style={{`) | 6 | **0** | 0 ✅ |
| Console error / pageerror | — | **0** | 0 ✅ |
| Kata di layar awal | 42 | **48** (3 contoh prompt + 1 kalimat) | wajar; teks informatif naik karena contoh prompt |

State yang diuji dan teks hasilnya:

```
503 corpus_unavailable → "SOP not available yet | The SOP/halal corpus is not loaded. Contact the kitchen admin."
503 db_unavailable     → "Service temporarily unavailable | Try again" (+ komposer)
502 embed              → "SOP search not active yet | ... Contact the kitchen admin."
200 ok + 2 sitasi      → "Ayam matang aman pada suhu inti 74 °C. | 2 sumber | pgvector-hybrid | Copy"
200 no_evidence        → "Tidak ditemukan di dokumen yang tersedia. | Not found in the documents"
200 gate needs_review  → "… | Conflicting documents · needs review | 1 sumber"
200 sitasi string      → "Jawaban uji. | 1 sumber"
```

Screenshot: `/tmp/opencode/tanya-answer.png`, `/tmp/opencode/tanya-corpus.png`, `/tmp/opencode/tanya-final.png`.

`python3 scripts/verify_docs.py --fast` → 29 masalah, **0** menyebut `SoraChat` atau primitive.

## 4. Keputusan

| # | Keputusan | Alasan |
|---|---|---|
| D-1 | State korpus/embedding/auth menyembunyikan komposer | Mengetik ke endpoint yang tidak akan menjawab = buntu; `flow-empty-states`: state harus mencerminkan kenyataan |
| D-2 | Retry hanya untuk db/rate/jaringan | Retry tidak akan berhasil bila korpus/provider belum ada; tombol yang selalu gagal merusak kepercayaan |
| D-3 | Sitasi dirender sebagai `<details>` bernomor, bukan "Sumber: teks" | Kontrak backend mengirim objek (judul, halaman, kutipan); render objek sebagai React child akan error |
| D-4 | `gate:needs_review` / `conflict` diberi badge | P4: observasi ≠ kesimpulan; jawaban AI tidak boleh tampil seperti vonis |
| D-5 | Semua inline style dihapus, kuota allowlist 6 → 0 | AGENTS §3B; kelas Tailwind memakai token yang sudah ada |
| D-6 | Contoh prompt mengisi komposer, tidak langsung mengirim | Kru bisa menyesuaikan pertanyaan sebelum kirim |
| D-7 | Stop memakai `AbortController` | Tanpa itu tombol stop hanya kosmetik |

## 5. Open question

| ID | Pertanyaan | Dampak |
|---|---|---|
| OQ-1 | Teks `answer` dari backend selalu bahasa Indonesia; UI bisa EN | Jawaban campur bahasa di mode EN |
| OQ-2 | `429` berasal dari middleware global; tidak ada `Retry-After` | Hitungan mundur tidak akurat |
| OQ-3 | `_embed_ready()` True tapi `embed()` melempar `EmbedError` → kode diam-diam jatuh ke BM25 | Jawaban bisa kurang tepat tanpa sinyal ke UI |
| OQ-4 | Sitasi > 5: tampilkan semua atau 3 teratas + "lihat semua"? | Kolom jawaban memanjang |

## 6. Yang dilewati

1. **pytest tidak dijalankan** (larangan). Tidak ada test unit baru; verifikasi memakai skrip Playwright sementara (tidak di-commit).
2. **Streaming token-per-token tidak ada** — endpoint mengembalikan JSON utuh, bukan SSE. Status "Mencari SOP…" + Stop sudah ada, tapi token tidak mengalir.
3. **Riwayat percakapan / fork / regenerate** belum — di luar cakupan makeover ini.
4. **Uji dengan backend nyata tidak mungkin**: korpus D3 kosong → semua respons akan 503; verifikasi memakai route mock sesuai contoh payload di `api.py:4728-4823`.
5. **Mode EN untuk teks jawaban backend** tidak bisa diselesaikan di klien (OQ-1).

## 7. Next step

1. Streaming (SSE) bila backend menambah endpoint streaming.
2. Riwayat percakapan + nilai jawaban (👍/👎) setelah korpus terisi.
3. Sinkronkan teks jawaban backend dengan bahasa UI (OQ-1).

## 8. Dampak per fitur

| Fitur | Objek | Bukti | Dampak bila rusak |
|---|---|---|---|
| Tanya SOP (F02) | `SoraChat.tsx` | §3 (7 state) | Kru tidak bisa bertanya; jawaban tanpa sumber |
| Tab Tanya dapur | `App.tsx:759` | §3 (`D3` = 0) | ID internal bocor ke juri/pengguna |
| Semua app (shared/ui) | `SoraChat` hanya diimpor dapur | `grep` import | Tidak ada app lain terdampak |
| Aturan §3B | `primitive-allowlist.txt` | kuota 6 → 0, 0 `style={{` | `verify_docs` gagal bila primitif kembali |
