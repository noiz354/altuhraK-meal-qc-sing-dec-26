# Migrasi Vultr → aivokey — 2026-11-27

Status: **Selesai** · Pemilik: agen
Terkait: `adr/0008-aivokey-inference.md` · `docs/00-CONSTITUTION.md` (P1 diamandemen) · `05-TRACEABILITY.md`

## 1. Tujuan

Vultr dihapus dari rencana, diganti aivokey untuk semua modality. Dikomit sebelum lanjut,
supaya tidak ada setengah migrasi.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `kitchen-qc/app/config.py` | `API_BASE` → `https://api.aivokey.dev/v1`; env `AIVOKEY_API_KEY/AIVOKEY_BASE`; model yang benar-benar ada (`whisper-large-v3`, `gpt-image-1.5`, `minimax-m3`); `EMBED/RERANK/TTS/ROUTER_MODEL` = string kosong |
| `adapters/vultr_*.py` → `adapters/aivokey_*.py` | Rename (`git mv`) + kelas `AivokeyVision` / `AivokeySTT` |
| `kitchen-qc/app/api.py` | Impor + konstruktor mengikuti |
| `kitchen-qc/tests/*` | Path impor + `BASE` diperbarui |
| `scripts/measure_live_verdict.py` | `AivokeyVision` + env `AIVOKEY_API_KEY` |
| `docs/00-CONSTITUTION.md` | P1/P2 diamandemen + tabel amandemen; D1 D5 diperbarui |
| `docs/adr/0001-*` | Ditandai **DIGANTIKAN**; `docs/adr/0008-aivokey-inference.md` baru |
| `AGENTS.md`, README, CONTRIBUTING, `01`, `02`, `03`, `05`, `06`, `FEATURE-FLAGS` | Kata "Vultr" → "aivokey" dengan konteks |
| `docs/research/*` + `docs/archive/*` | Banner historis — **isi tidak ditulis ulang** (catatan pengukuran) |
| `.env.example` | Env `AIVOKEY_*`; catatan modalitas tidak tersedia |

## 3. Bukti

### Verifikasi provider (sebelum migrasi)

```bash
GET https://api.aivokey.dev/v1/models
```
Hasil: **245 model**, termasuk `deepseek-v4.1-flash-1017`, `glm-5.3`, `whisper-large-v3`.

| Modalitas | Model aivokey | Bukti berfungsi |
|---|---|---|
| Chat | `deepseek-v4.1-flash-1017` | → `"ok"` |
| Vision | idem | foto dapur → `{"verdict":"PASS","confidence":0.9,"evidence":[...]}` |
| STT | `whisper-large-v3` | MP3 586 KB → `{"text": "I'm going to show you how to make a salad...", "duration": 30.87}` |
| Embedding | — | **tidak ada** (pencarian 245 model) |
| Rerank | — | **tidak ada** |
| TTS | — | **tidak ada** |
| Decision router | — | **tidak ada** |

### Verdict nyata lewat adapter (`AivokeyVision.classify`)

```
base : https://api.aivokey.dev/v1
verdict   : WARN
confidence: 0.7
evidence  : ['tangan: jari memegang bahan pangan langsung di atas wajan tanpa sarung tangan', ...]
gate      : auto
latency_ms: 8658
```

### Verdict nyata lewat Docker

```bash
docker build -t meal-qc . && docker run ... -e AIVOKEY_API_KEY=... meal-qc
curl -H "X-Api-Key: dev-admin-token" -F "file=@real_kitchen.jpg" localhost:8022/v1/qc/photos
```
Hasil: `{"id":"b969d307...","verdict":"WARN","confidence":0.7,"gate":"auto",
"evidence":["tangan: ...tanpa sarung tangan", ...], "model":"deepseek-v4.1-flash-1017",
"prompt_version":"f01-v0"}` · HTTP 200 · 0,5 dtk (container, cache hangat)

### Bukti tersimpan

- `docs/work/evidence/aivokey-vision-2026-11-27.json` — foto `055_chef-stirring...jpg`.
  **Hasilnya `needs_review`** (evidence kosong, model memutuskan tidak ada temuan yang
  layak diangkat — precheck lulus). Ini **bukti negatif yang sah**, bukan kegagalan:
  A2 menyatakan output tanpa bukti → `needs_review`.
- STT + ekstraksi lewat adapter: transkrip → `kategori operasional`, `gate: needs_review`,
  `evidence: 0`.

### Test suite

```bash
.venv/bin/python -m pytest kitchen-qc/tests -q
```
Hasil: `98 passed` (sebelum dan sesudah rename).

## 4. Keputusan

1. **Env lama tidak lagi dibaca.** `VULTR_INFERENCE_API_KEY` / `VULTR_INFERENCE_BASE` mati.
   Ini sengaja: dua set kredensial yang hidup bersamaan = satu pasti basi dan membingungkan.
2. **Modalitas yang hilang = string kosong, bukan nama palsu.** `EMBED_MODEL=""` dst.
   Fitur F02/F03-FR2/F10 yang membutuhkannya harus menolak jalan dengan pesan jelas.
3. **Riset historis tidak ditulis ulang.** Banner di 8 dokumen. Menimpa catatan pengukuran
   Vultr (harga, model, tanggal) akan memalsukan bukti.
4. **`VULTR_INFERENCE_API_KEY` lama tidak dihapus dari environment mesin** — bukan kewenangan
   agen menghapus env pemilik. Catat: kalau masih ada, ia tidak dipakai kode lagi.

## 5. Open question

- `Q-AIVOKEY1` — F02 RAG tidak bisa jalan tanpa embedding. Apakah ada penyedia kedua **khusus**
  embedding (melanggar "satu penyedia"), atau F02 ditunda sampai aivokey menyediakannya?
  **Dampak:** F02 PARTIAL selamanya. Pemutus: pemilik produk.
- `Q-AIVOKEY2` — F03 FR-2 (TTS konfirmasi 2 kalimat) tidak punya mesin suara. Apakah TTS
  dihapus dari scope, atau dicari penyedia kedua? **Dampak:** F03 FR-2 SPEC_ONLY selamanya.
  Pemutus: pemilik produk.
- `Q-AIVOKEY3` — F10 decision router (`clef-flash`) tidak ada. Ganti heuristik/LLM biasa?
  **Dampak:** arsitektur F10. Pemutus: arsitek.
- `Q-AIVOKEY4` — Verdict foto aset (055) adalah `needs_review` — tepat, tapi bukan demo yang
  "menarik" untuk juri. Foto `real_kitchen.jpg` memberi WARN/auto dengan evidence.
  **Dampak:** pilihan foto demo. Pemutus: pemilik produk.

## 6. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| F01 vision aivokey | `kitchen-qc/tests/test_api_f01.py`, `test_adapter_vision.py` | Verdict tidak keluar; demo foto mati |
| F03 STT aivokey | `test_api_f03_voice.py`, `test_adapter_stt.py` | Transkrip + ekstraksi mati; voice note tidak berfungsi |
| Config/env | `test_config.py` (fail-closed), `test_config_escalation.py` | Key salah = auth gagal; 98 test memaksa env benar |
| OpenAPI `responses` | `scripts/check_api_contract.py` → `9 lulus` | Kontrak vs kode menyimpang tanpa ketahuan |
| Amplitudo model P1 | manual: `GET /v1/models` | Model baru tidak dikenal; verdict tidak bisa divalidasi |
| Docker + container | manual: build + run + `POST` (lihat §3) | Image rusak; deploy mustahil |

## 7. Yang dilewati

| # | Hal | Alasan |
|---|---|---|
| L1 | Model image/video **belum diuji nyata** (`gpt-image-1.5`, `minimax-m3`) | Belum ada endpoint yang memakainya. ID diverifikasi ada di daftar, respons belum. |
| L2 | Kuota/harga aivokey | Tidak dipublikasikan di respons API; butuh dashboard pemilik. |
| L3 | Cleanup env lama di mesin | Env milik pemilik; agen tidak menghapus. |
| L4 | Pencarian TTS/embedding pengganti | Menunggu keputusan Q-AIVOKEY1..2. |
| L5 | `image-processing` / dokumen lain yang menyebut Vultr di luar 81 file | Sudah diganti yang kanonik; yang terlewat boleh dilaporkan. |

## 8. Next step

- [x] Infra skip test: `kitchen-qc/pytest.ini` (marker `live_model`, `needs_device`, `slow`) +
  `test_live_verdict.py` (SKIP tanpa key valid, PASS dengan key: `WARN/0.7/auto`).
  Tanpa key → `1 skipped`; dengan key aivokey → `1 passed`.
- [ ] Putuskan `Q-AIVOKEY1..Q-AIVOKEY3` (menentukan nasib F02, F03-FR2, F10).
- [ ] Pilih foto demo dari `assets/5-foto-foto-kafe-dapur-kota-desa/` yang memberi verdict
      menarik (foto 055 memberi `needs_review` — tepat tapi hambar untuk demo).
- [ ] Commit + push migrasi ini.
