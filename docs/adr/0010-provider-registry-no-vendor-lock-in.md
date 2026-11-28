# ADR-0010 — Registry provider LLM tanpa vendor lock-in

Status: **Accepted** · Tanggal: 2026-11-28 · Menggantikan: `ADR-0001`, `ADR-0008`
· Amandemen P1 (2026-11-28): model lokal **boleh bila owner menyetujui** (approval di work log + `docs/adr/0013-local-model-allowed-by-owner.md`; tetap wajib lewat adapter + advisory `AiResult`)

## Konteks

Pemilik produk meminta pola **pendaftaran provider**, bukan penunjukan satu
vendor. Untuk Google, halaman pendaftaran harus menawarkan model yang didukung
dan dibutuhkan; untuk API kompatibel-OpenAI, pola yang sama harus berlaku.
Nama vendor dan URL vendor lama tidak boleh lagi menjadi kontrak aplikasi.

## Keputusan

1. **Registry adalah sumber konfigurasi provider.** Tabel `providers` menyimpan:
   `name`, `kind` (`google` | `openai_compatible`), `base_url`,
   `api_key_env`, `models` per kemampuan (`chat`, `vision`, `stt`, `embed`,
   `tts`, `rerank`, `router`), `is_default`, dan `enabled`.
2. **Satu jalur gateway.** Semua adapter memakai antarmuka kompatibel-OpenAI.
   Google dilayani lewat endpoint kompatibel-OpenAI resminya
   (`https://generativelanguage.googleapis.com/v1beta/openai`), sehingga tidak
   ada jalur kode khusus vendor.
3. **Model dipilih per kemampuan dari provider terdaftar.** UI mengambil daftar
   live lewat `GET {base_url}/models`; preset Google hanya nilai awal yang
   dapat ditimpa.
4. **Secret tidak masuk registry/UI.** Registry menyimpan nama env
   (`api_key_env`), sedangkan nilai API key hanya dibaca dari environment (P2).
5. **Resolusi request-time.** Adapter menyelesaikan provider default/enabled
   yang melayani kemampuan yang diminta pada saat panggilan, sehingga perubahan
   di Admin berlaku tanpa restart.
6. **Google ADK adalah lapisan orkestrasi opsional di atas gateway**, bukan
   pengganti registry dan bukan jalur bypass untuk memanggil model.
7. **Vendor lama dihapus dari permukaan aktif**: kode, env example, frontend,
   mockup, kontrak, dan dokumen operasional tidak menyebut vendor lama. ADR
   lama dipertahankan hanya sebagai sejarah dan ditandai *Superseded*.

## Konsekuensi

- Menambah/mengganti provider = mendaftarkan baris + menyiapkan env secret.
- Fitur yang modalitasnya belum terdaftar berstatus **terbatas konfigurasi**
  dan gagal secara eksplisit/fail-open sesuai kontrak fitur; boleh dialihkan
  ke model lokal **hanya bila owner menyetujui** (approval tercatat + lewat adapter).
- Audit historis yang memuat nama model lama tidak ditulis ulang, karena itu
  fakta saat keputusan diambil dan bagian dari jejak audit.
