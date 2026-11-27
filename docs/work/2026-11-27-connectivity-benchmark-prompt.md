# Prompt connectivity benchmark pulau terpencil — 2026-11-27

Status: **Selesai** · Pemilik: agen (SDD) · Terkait: `research/prompts/PROMPT-CONNECTIVITY-BENCHMARK.md`

## 1. Tujuan

Menyediakan satu prompt siap pakai untuk membangun benchmark konektivitas lambat/pulau
terpencil: lab emulation (bisa dijalankan sekarang) + field protocol (tidak dikarang).

## 2. Perubahan

| File | Perubahan |
|---|---|
| `docs/research/prompts/PROMPT-CONNECTIVITY-BENCHMARK.md` | prompt lengkap: profil P1–P5, skenario S1–S7, metrik, harness, acceptance, guardrails |
| `docs/work/2026-11-27-connectivity-benchmark-prompt.md` | work log ini |

## 3. Bukti

```bash
python3 scripts/verify_docs.py --fast
# PASS: dokumen, link, spec, work log, traceability, flag, ikon, JS
```

- Prompt memuat path nyata: `kitchen-qc/app/api.py`, `docs/inspiration/`,
  `specs/F11-API-CONTRACT.md`, `design-system/00-MASTER.md`, `scripts/verify_docs.py`.
- Profil/skenario berlabel sintetis; field protocol dipisah dan tidak diklaim terukur.

## 4. Keputusan

- Prompt membedakan **lab** dan **field**; agen tidak boleh mengisi data lapangan.
- Profil memakai angka eksplisit (2G/3G/satelit/4G padat/putus-putus) sebagai skenario uji,
  bukan klaim operator.
- Benchmark memakai **mock vision** agar tidak membakar biaya/rate limit Vultr.
- S7 (live monitor) hanya dengan mock frame; flag tetap OFF.
- Clock skew ±120/±600 dtk diuji karena HMAC toleransi 300 dtk.

## 5. Open question

- `Q-NET1` — berapa p95 upload 1 MB/8 MB yang dianggap layak untuk SPPG pulau? Belum diputuskan.
- `Q-NET2` — operator & lokasi field mana yang mewakili? Butuh dinas/SPPG.
- `Q-NET3` — apakah perangkat lapangan mendukung IndexedDB/background sync? Belum diaudit.
- `Q-NET4` — batas biaya data per hari per sekolah? Belum ada.

## 6. Yang dilewati

- Benchmark belum dijalankan — baru prompt siap pakai (`Q-NET1`–`Q-NET4`: p95, lokasi, IndexedDB, biaya data).
- Rincian akumulasi: `docs/work/2026-11-27-yang-dilewati.md` §6.3.

## 7. Next step

- [ ] Jalankan prompt ini dengan agen lain; hasilkan harness + laporan.
- [ ] Isi field protocol bersama 1 SPPG pulau (3 hari × 3 slot).
- [ ] Jadikan angka p95 sebagai acceptance di `04-UX-SPEC`/`05` setelah terukur.

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| F01/F03 di jaringan buruk | *(belum ada — benchmark belum dijalankan, `yang-dilewati.md` N1)* | Klaim "cukup untuk 2G" tanpa p95; antrean offline gagal di HP lapangan |
