# 2026-12-04 — VLM OpenRouter + Gemini, precheck jadi advisory

## 1. Tujuan

Mengganti vonis deterministik `precheck` (blur → `retake` tanpa memanggil model) dengan penilaian **VLM sungguhan** lewat registry provider, dengan **OpenRouter sebagai primer dan Google Gemini sebagai cadangan** — tanpa vendor hardcode (P1).

## 2. Perubahan

| File | Perubahan |
|---|---|
| `kitchen-qc/app/providers.py` | **`resolve_all(conn, capability)`** baru: daftar provider berurutan (default dulu, lalu nama). Provider yang `api_key_env`-nya **kosong dilewati**, jadi provider cadangan boleh didaftarkan lebih dulu dan aktif sendiri saat key diisi. Fallback env hanya bila `LLM_BASE_URL` + `LLM_API_KEY` terisi. |
| `kitchen-qc/app/adapters/llm_vision.py` | **`FailoverVision`** baru: coba provider berurutan; sukses pertama menang; bila semua gagal → `GatewayError("vision_gagal:<nama>=<jenis>:<pesan>; …")`. |
| `kitchen-qc/app/api.py` | `_vision_now()` membangun `FailoverVision` dari registry (dulu satu provider). `POST /v1/qc/photos`: cabang `if pre.ok … else retake` **dihapus** — VLM selalu dipanggil; `reasons` precheck tetap dikembalikan sebagai advisory. |
| `kitchen-qc/app/ml/m1_vision_qc.py` | `assess()` tidak lagi memvonis dari precheck. `precheck()` sendiri **tidak diubah** (ambang & kalibrasi tetap). |
| `kitchen-qc/tests/test_api_f01.py`, `test_at08_vlm_advisory.py` | 2 test disesuaikan ke kontrak baru: `vision.calls == 1`, verdict dari model, `"blur"` tetap ada di `reasons`. |
| `docs/specs/F25-retake-precheck.md` | Revisi 2026-12-04: precheck advisory, penilaian oleh VLM, 502 bila semua provider gagal. |

Route tetap **162** (tidak ada endpoint baru).

## 3. Bukti

### 3.1 Provider terdaftar (via API, bukan hardcode)

```
POST /v1/providers → 201 openrouter-vision  (kind=openai_compatible, base=openrouter.ai/api/v1,
                      api_key_env=OPENROUTER_KEY, is_default=true,
                      models={vision: deepseek/deepseek-v4.1-flash, chat: mistralai/mistral-nemo}, has_key=true)
POST /v1/providers → 201 google-gemini      (kind=google, base=generativelanguage.googleapis.com/v1beta/openai,
                      api_key_env=GOOGLE_API_KEY, models={vision: gemini-2.5-flash}, has_key=false)
```

`GOOGLE_API_KEY` **tidak ada** di mesin ini (sudah dicek di env, `~/.bashrc`, `~/.config/meal-qc/secrets.env`), jadi Gemini terdaftar tapi **dilewati** oleh `resolve_all` sampai key diisi. Tidak ada key yang saya karang.

### 3.2 VLM benar-benar menilai (bukan precheck)

| Uji | Sebelum | Sesudah |
|---|---|---|
| Foto dapur tajam (`real_kitchen.jpg`) | **502** `vision_gagal:UnsupportedProtocol` | **200** `t=4.69s` `verdict=PASS conf=0.62 model=deepseek/deepseek-v4.1-flash reasons=[]` + 4 butir evidence |
| Foto blur (`bokeh.jpg`) | **200** `verdict=retake conf=0.0 model=precheck reasons=["blur"]` | **200** `t=5.15s` `verdict=FAIL conf=0.95 model=deepseek/deepseek-v4.1-flash reasons=["blur"]` |

Contoh evidence dari model (foto dapur):

```
kompor: wajan berisi makanan dimasak di atas api biru yang menyala
tangan: memegang spatula dan mengaduk makanan di wajan
permukaan: kompor dan backsplash berbahan stainless terlihat bersih
```

`model` berubah dari `precheck` → `deepseek/deepseek-v4.1-flash` = bukti jalur VLM dipakai; `reasons=["blur"]` tetap ada = precheck masih informatif tanpa memvonis.

### 3.3 Failover (uji tanpa jaringan)

```
FailoverVision([("openrouter", Bad()), ("gemini", Good())]).classify(...)
  → PASS model=good-vlm                      (jatuh ke provider kedua)
FailoverVision([("openrouter", Bad()), ("gemini", Bad())]).classify(...)
  → GatewayError: vision_gagal:openrouter=GatewayError:vision_gagal:http_500; gemini=GatewayError:vision_gagal:http_500
```

Pesan 502 menyebut **tiap** provider + alasannya, jadi kegagalan bisa didiagnosis dari respons.

### 3.4 Konektivitas mentah (bukan lewat app)

```
POST https://openrouter.ai/api/v1/chat/completions  model=deepseek/deepseek-v4.1-flash
  → http=200 time=0.88s
```

## 4. Keputusan

| # | Keputusan | Alasan |
|---|---|---|
| D-1 | VLM **selalu** dipanggil; precheck hanya advisory | Permintaan owner + kasus nyata: selfie tajam divonis "buram" tanpa pernah dinilai |
| D-2 | `precheck()` **tidak diubah** (ambang 1.545, kalibrasi 36 foto) | AGENTS.md: jangan ganti precheck tanpa kalibrasi ulang. Yang berubah hanya **pemakaian** hasilnya |
| D-3 | Failover OpenRouter → Gemini, bukan pilih satu | Satu vendor mati/quota habis tidak mematikan penilaian; tetap lewat registry (P1) |
| D-4 | Provider tanpa `api_key_env` yang terisi **dilewati** | Menghindari request tanpa secret yang hanya menghasilkan 401/502 membingungkan |
| D-5 | AC "precheck retake tanpa model" (F25) **direvisi**, 2 test disesuaikan | Kontrak lama bertentangan langsung dengan permintaan; dicatat di spec + work log, bukan dihapus diam-diam |
| D-6 | Semua provider gagal → **502** dengan detail per provider | Jangan mengarang verdict `retake` saat model tidak bisa dihubungi (P4: observasi ≠ kesimpulan) |

## 5. Open question

| ID | Pertanyaan | Dampak bila salah |
|---|---|---|
| OQ-1 | `GOOGLE_API_KEY` belum ada. Siapa yang mengisi, dan model Gemini mana yang dipakai (`gemini-2.5-flash` atau lain)? | Gemini tidak pernah aktif; failover hanya satu arah |
| OQ-2 | Key OpenRouter hanya ada di `~/.config/meal-qc/secrets.env` (bukan di env proses backend `:8000`). Perlu dipindah ke secret manager? | Backend lain tetap 502 walau provider terdaftar |
| OQ-3 | `classify()` memakai `httpx.Client` sinkron di dalam `async def` → **memblokir event loop** selama panggilan VLM (health check ikut menggantung saat satu foto dinilai). Ubah ke `anyio.to_thread` / klien async? | Di bawah beban, satu unggahan lambat membekukan seluruh API |
| OQ-4 | Biaya: `deepseek/deepseek-v4.1-flash` per foto. Perlu batas kuota per hari? | Tagihan tak terduga saat demo |

## 6. Yang dilewati

1. **pytest tidak dijalankan** (larangan user). 2 test sudah disesuaikan tapi belum dieksekusi; test lain yang mungkin menyentuh `assess()`/precheck belum diverifikasi.
2. **Backend yang dipakai UI (`:8000`) belum menjalankan kode ini** — masih `verdict=retake, model=precheck` (dibuktikan dengan `bokeh.jpg`) dan **tidak punya `OPENROUTER_KEY` di env** (`has_key:false` → `502 vision_gagal:LocalProtocolError`). Butuh restart dari repo ini + key.
3. **Gemini tidak diuji** karena tidak ada key.
4. **`FailoverVision` hanya diuji dengan stub**, bukan kegagalan jaringan nyata.
5. **Biaya** dua panggilan VLM nyata (~2 foto) tidak dihitung.
6. **Blokir event loop** (OQ-3) tidak diperbaiki — di luar lingkup permintaan.
7. **`docs/api/openapi.yaml` tidak diperbarui** (field `reasons`/`model` sudah ada sebelumnya; perilaku berubah).
8. `scripts/verify_docs.py` mode `--fast` saja (mode penuh = pytest).

## 7. Next step

1. Restart backend yang dipakai UI dengan `OPENROUTER_KEY` ter-export, lalu ulangi unggah foto wajah — ekspektasinya `verdict` dari `deepseek/deepseek-v4.1-flash`, bukan `retake/precheck`.
2. Isi `GOOGLE_API_KEY` → Gemini otomatis ikut failover tanpa ubah kode.
3. Selesaikan OQ-3 (pindahkan panggilan VLM ke thread) sebelum demo dengan banyak unggahan paralel.
4. Jalankan pytest penuh begitu larangan dicabut.

## 8. Dampak per fitur

| Fitur | Objek | Bukti | Dampak bila rusak |
|---|---|---|---|
| F01 foto ompreng → verdict | `POST /v1/qc/photos`, `_vision_now`, `FailoverVision` | §3.2 | Semua foto berakhir 502 atau vonis palsu; kru tidak tahu apakah foto diterima |
| F25 retake precheck | `precheck()` (tidak diubah) + pemakaiannya | §3.2 (`reasons` masih muncul) | Foto tajam divonis "buram" lagi tanpa dinilai model |
| F02/F03/F10 (chat/embed/TTS/router) | `providers.resolve_all` (baru, hanya dipakai vision) | — | Tidak berubah: `resolve()` lama tetap dipakai kemampuan lain |
| F11 monitoring | `POST /v1/qc/photos mode=monitoring` | tidak disentuh | Tetap tanpa inferensi |
| Biaya operasional | registry provider default | §3.1 | Tanpa batas kuota, tiap unggahan memanggil VLM berbayar |
