# Audit UI/UX — Meal QC · Dapur

Audit UI/UX aplikasi dapur (`frontend/dapur`, React 19 + Vite + Tailwind v4) dengan
Chrome DevTools MCP pada **412×915 (mobile, DPR 2)**, plus uji fungsional setiap fitur
lewat backend lokal nyata (`ENV=LOCAL`, PostgreSQL 5433).

Tanggal: 2026-12-02. Semua angka di dokumen ini hasil pengukuran, bukan perkiraan.

## Isi

| File | Isi |
|---|---|
| `01-AUDIT-UI-UX.md` | Temuan per layar, severity, bukti (selector + angka) |
| `02-MATRIKS-FITUR.md` | Uji satu per satu fitur: aksi → hasil eksak → status |
| `03-REDESIGN-MODERN.md` | Arah desain baru + spesifikasi + roadmap |
| `04-BUG-REPRODUKSI.md` | 7 bug yang membuat fitur tidak jalan, dengan file:line |
| `bukti/*.png` | 11 tangkapan layar per tab + 1 layar setelah foto |
| `bukti/lighthouse/` | `report.html` + `report.json` (mobile) |
| `bukti/diagrams/` | 5 diagram mermaid hasil render (`gagal: 0`) |

## Ringkasan satu paragraf

Tampilan dapur **konsisten secara visual** (token OKLCH, kontras lolos, a11y 98) tetapi
**belum layak dipakai kru**: dari 11 tab, **5 fitur gagal total** (Klip, Tanya SOP,
Suhu, Lokasi sekolah, dan verdict foto), navigasi berupa **grid 11 tombol 3 kolom**
(bukan pola mobile), layar unggah setinggi **2.541 px CSS ≈ 2,8 layar** sebelum tombol
kirim, dan **8 pesan error teknis mentah** (`invalid_api_key`, `kind_tidak_dikenal`,
JSON dump) tampil apa adanya ke kru dapur.

## Cara reproduksi

```bash
# 1. backend
cd kitchen-qc && ENV=LOCAL ../.venv/bin/python -m uvicorn app.api:create_app --factory --port 8010

# 2. frontend (proxy /v1 ke backend di atas)
cd frontend/dapur && VITE_API_TARGET=http://127.0.0.1:8010 npx vite --port 5182

# 3. buka http://127.0.0.1:5182/?tab=unggah , PIN 1234
```

Chrome DevTools MCP: `emulate {viewport:"412x915x2,mobile,touch"}` →
`take_snapshot` → `take_screenshot {fullPage:true}` → `lighthouse_audit {device:"mobile"}`.

## Batasan (yang tidak diverifikasi)

- **Voice note (F03)** tidak diuji: butuh mikrofon. Rekaman TTS tidak diverifikasi.
- **APD "Ambil 5 foto berkala"** tidak selesai: `getUserMedia` di Chrome headless
  mematikan target DevTools di tengah uji. Layarnya sudah ditangkap (`bukti/02-apd.png`).
- **Labs 3D & klip Labs** tidak dibuka: browser sudah mati sebelum sampai ke sana.
- **Passkey / WebAuthn** tidak diuji (butuh authenticator perangkat).
- **Lighthouse `agentic-browsing` 50** tidak ditindak: metrik baru, tidak relevan
  untuk aplikasi internal berpagar PIN.
