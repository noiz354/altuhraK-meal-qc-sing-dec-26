# 04 — Bug yang membuat fitur tidak jalan (reproduksi + perbaikan)

Tujuh bug ini membuat **5 tab mati** dan **2 tab memberi kabar palsu**. Semuanya
ditemukan lewat pemakaian nyata di Chrome, bukan pembacaan kode saja — tiap butir punya
perintah ulang.

---

## BUG-1 · `POST /v1/qc/videos` selalu 500 → tab Klip mati

**Severity: Kritis.** Reproduksi:

```bash
curl -s -o /dev/null -w "%{http_code}\n" -H "X-Api-Key: dev-admin-token" \
  -F "video=@/tmp/opencode/klip-kecil.mp4" -F "sppg_id=SPPG-01" \
  http://127.0.0.1:8010/v1/qc/videos
# → 500
```

Log server:

```
File "kitchen-qc/app/api.py", line 3739, in qc_video_upload
    if ext not in config.ALLOWED_VIDEO_EXTS:
AttributeError: module 'app.config' has no attribute 'ALLOWED_VIDEO_EXTS'
```

**Sebab:** `config.ALLOWED_VIDEO_EXTS` dipakai di `api.py:3739` tetapi tidak pernah
didefinisikan. `config.py:132` hanya punya `ALLOWED_AUDIO_EXTS`.

**Perbaikan** (satu baris, sejajar pola yang sudah ada di `config.py:132`):

```python
# kitchen-qc/app/config.py, dekat baris 132
ALLOWED_VIDEO_EXTS = {e.strip() for e in os.environ.get("ALLOWED_VIDEO_EXTS", "webm,mp4,mov").split(",") if e.strip()}
```

**Kenapa lolos test:** `kitchen-qc/tests/test_dapur_video_digest.py` hanya menguji
**string di dalam file sumber**:

```python
assert "Rekam klip" in DAPUR            # cek teks ada di App.tsx
assert '"/v1/qc/videos/{video_id}/digest"' in API   # cek path ada di api.py
```

Tidak ada satu pun test yang **memanggil route-nya**. Test kontrak-string tidak bisa
menangkap `AttributeError` saat runtime.

**Test regresi yang perlu ditambah** (pola `test_api_f01.py`):

```python
def test_qc_videos_rejects_ext_tanpa_attributeerror(client):
    r = client.post("/v1/qc/videos", headers=H, files={"video": ("a.webm", b"\x00"*64, "video/webm")},
                    data={"sppg_id": "SPPG-01"})
    assert r.status_code != 500          # 201 atau 422, bukan 500
```

---

## BUG-2 · UI melaporkan "Klip terkirim:" padahal gagal 500

**Severity: Kritis** (kabar palsu). Bukti di layar: `Klip terkirim: ` — ID kosong.

**Sebab berantai:**

1. `frontend/dapur/src/api.js:16`
   ```js
   if ((res.status >= 502 && res.status <= 504) || (res.status >= 500 && data === null)) return { offline: true }
   ```
   500 tanpa body JSON → `{ offline: true }`, bukan `{ error }`.
2. `frontend/dapur/src/App.tsx:185-189` (`doVideo`)
   ```js
   const { result, error } = await uploadVideo(videoFile, "SPPG-01");
   if (error) { setVideoOut(`Gagal: ${error}`); return; }
   const id = result?.video_id ?? result?.id ?? "";     // result undefined → ""
   setVideoOut(`Klip terkirim: ${id}`);                  // sukses palsu
   ```

**Perbaikan:** dua tempat, keduanya kecil.

```js
// api.js — 5xx bukan "offline". Offline hanya bila fetch melempar / 502-504 proxy.
if (res.status >= 502 && res.status <= 504) return { offline: true }
if (res.status >= 500) return { error: data?.detail || `server_error_${res.status}`, status: res.status }
```

```ts
// App.tsx doVideo — jangan menulis sukses tanpa id
const id = String((result as any)?.video_id ?? (result as any)?.id ?? "");
if (!id) { setVideoOut("Klip gagal diunggah. Coba lagi."); return; }
setVideoOut(`Klip terkirim: ${id}`);
```

---

## BUG-3 · `POST /v1/copilot/ask` selalu 401 → tab Tanya SOP mati

**Severity: Kritis.** Bukti: bubble AI menampilkan `invalid_api_key`.

**Sebab:** `App.tsx:653` merender `<SoraChat />` **tanpa prop `apiKey`**:

```tsx
<SoraChat />
```

Sedangkan `frontend/shared/packages/ui/SoraChat.tsx:9-13` hanya mengirim header bila
`apiKey` diberikan:

```tsx
headers: { "Content-Type": "application/json", ...(apiKey ? { "X-Api-Key": apiKey } : {}) }
```

**Perbaikan:**

```tsx
<SoraChat apiKey={import.meta.env.VITE_API_KEY || "dev-admin-token"} sppgId="SPPG-01" />
```

Sekalian: `SoraChat.tsx:55` selalu merender
`Offline: pertanyaan tidak diantre — jaringan dibutuhkan untuk RAG.` — pindahkan ke
kondisi `!navigator.onLine` agar tidak menyesatkan saat online.

---

## BUG-4 · `GET /v1/locations/sekolah` → 422 `kind_tidak_dikenal`

**Severity: Kritis** (tombol mati). Reproduksi:

```bash
curl -s -o /dev/null -w "%{http_code}\n" -H "X-Api-Key: dev-admin-token" \
  http://127.0.0.1:8010/v1/locations/sekolah
# → 422
```

**Sebab:** kontrak tidak cocok.

| Sisi | Nilai |
|---|---|
| `frontend/dapur/src/App.tsx:286` | `listLocations("sekolah")` |
| `frontend/dapur/src/api.js:81` | `/v1/locations/${kind}` → `/v1/locations/sekolah` |
| `kitchen-qc/app/api.py:2848,2855` | `if kind not in ("sppg", "school")` |

**Perbaikan:** pilih satu kosakata. Karena DB dan endpoint lain memakai `school`
(`put_location` menulis `kind` apa adanya ke tabel), ubah sisi frontend:

```js
// App.tsx:286
const { result, error } = await listLocations("school");
```

Lalu tambahkan test: `GET /v1/locations/school` → 200, `GET /v1/locations/sekolah` → 422
(perilaku saat ini sah, yang salah adalah pemanggilnya).

---

## BUG-5 · Tab Suhu tidak bisa dipakai dari UI (401 `invalid_signature`)

**Severity: Kritis** (fitur dipajang, mustahil dipakai).

**Sebab:** `App.tsx:271` memanggil `POST /v1/webhooks/coldchain`, dan endpoint itu
(`api.py:2229-2241`) **wajib** HMAC:

```python
outcome = sec_verify(raw, x_signature, x_timestamp, now=float(time.time()))
if outcome != "ok":
    raise HTTPException(status_code=401, detail=outcome)
```

Browser tidak punya secret HMAC — dan tidak boleh punya (P2/P3). Jadi form manusia
tidak akan pernah lolos endpoint webhook.

**Perbaikan (pilih satu, jangan dua):**

1. **Buang tab Suhu dari UI dapur** (rekomendasi: data suhu datang dari sensor, bukan
   dari form). Ganti dengan kartu baca-saja "Suhu terakhir: 4,2 °C · 12 mnt lalu".
2. Bila kru memang mencatat manual, tambah endpoint terautentikasi
   `POST /v1/kitchen-logs/temperature` (pakai `_authed`, bukan HMAC) yang menulis ke
   tabel yang sama, dan simpan webhook untuk sensor.

**Test yang menangkap ini:** satu test yang memanggil endpoint dari daftar route UI
dan menegaskan `status_code != 401` untuk pemanggil ber-`X-Api-Key`.

---

## BUG-6 · `Alert per kamera` / `Catat alert` 404 karena ID default hantu

**Severity: Tinggi.** Reproduksi: klik "Alert per kamera" tanpa mengisi apa pun.

```
GET /v1/cameras/cctv1/alerts  → 404
POST /v1/cameras/cctv1/alert  → 404  (detail: camera_not_found)
```

Setelah field ID diisi `cctv-demo` (kamera yang benar-benar dibuat) → `Alert kamera tercatat.`
Jadi **backend benar**; frontend memakai `camForm.id || "cctv1"` (`App.tsx:256,261`)
padahal `cctv1` tidak pernah ada.

**Perbaikan:** jangan menebak ID. Ambil dari `camList`:

```tsx
const cameraId = camForm.id.trim() || String(camList[0]?.id ?? "");
if (!cameraId) { setCamAlertOut("Pilih kamera dulu — belum ada kamera terdaftar."); return; }
```

---

## BUG-7 · Verdict foto tidak pernah datang, dilaporkan sebagai "offline"

**Severity: Kritis** (alur utama F01). Reproduksi:

```bash
curl -s -w "\nHTTP:%{http_code}\n" -H "X-Api-Key: dev-admin-token" \
  -H "Idempotency-Key: audit-f01-1" \
  -F "file=@frontend/dapur/public/_audit-nota.jpg" \
  http://127.0.0.1:8010/v1/qc/photos
# {"detail":"vision_gagal:UnsupportedProtocol"}
# HTTP:502
```

Karena `api.js:16` memetakan 502 → `{offline:true}`, `App.tsx:427-433` menulis:

> "Tidak tersambung. Bukti disimpan di HP dan dikirim saat sinyal kembali."

Padahal jaringan normal; yang belum ada adalah `VISION_BASE_URL`/model vision di
gateway. Kru akan menunggu sinyal yang tidak pernah datang.

**Perbaikan:**

1. `api.js`: 502 dengan `detail` berisi `vision_gagal` **bukan** offline →
   `{ error: "vision_belum_aktif", status: 502 }`.
2. `App.tsx`: bila `error === "vision_belum_aktif"` → tampilkan
   "Penilaian foto belum aktif. Bukti tetap tersimpan dan bisa dikirim." **dan tetap
   kirim** foto ke `/v1/photos/upload` (yang sudah 201) supaya bukti tidak hilang.
3. Tambah indikator kesiapan layanan di layar "Hari ini" (mis. `Penilaian AI: belum aktif`),
   supaya konfigurasi yang kurang terlihat sebagai keadaan, bukan kegagalan jaringan.

---

## Ringkasan perbaikan

| Bug | File | Ukuran perubahan |
|---|---|---|
| 1 | `kitchen-qc/app/config.py` | +1 baris |
| 2 | `frontend/dapur/src/api.js`, `App.tsx` | ±6 baris |
| 3 | `frontend/dapur/src/App.tsx`, `shared/ui/SoraChat.tsx` | 2 baris |
| 4 | `frontend/dapur/src/App.tsx:286` | 1 kata |
| 5 | `frontend/dapur/src/App.tsx` (buang tab) atau `api.py` (endpoint baru) | keputusan produk |
| 6 | `frontend/dapur/src/App.tsx:256,261` | ±4 baris |
| 7 | `frontend/dapur/src/api.js`, `App.tsx` | ±10 baris |

Total **< 30 baris kode** untuk menghidupkan 5 tab. Tidak ada perubahan skema DB.

---

## Catatan metodologi (kenapa bug ini tidak tertangkap)

1. **Test kontrak-string** (`assert "Rekam klip" in DAPUR`) hijau padahal route 500.
   Test seperti ini memverifikasi *teks*, bukan *perilaku*.
2. **Test API langsung** tidak pernah memakai payload yang dipakai UI
   (`kind=sekolah`, `POST /v1/qc/videos`, `POST /v1/copilot/ask` tanpa key).
3. **Tidak ada smoke test satu-putaran** yang membuka aplikasi lalu mengklik semua tab
   dan gagal bila ada respons 4xx/5xx. Uji ini yang paling murah dan paling menangkap.
