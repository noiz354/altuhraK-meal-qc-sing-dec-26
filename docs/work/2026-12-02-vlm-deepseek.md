# VLM deepseek-v4.1-flash via OpenRouter (key dari ~/.bashrc) — 2026-12-02

Status: **Selesai** · Pemilik: agen (key user `OPENROUTER_KEY`, model deepseek VLM)
Terkait: `app/providers.py` (registry) · `app/adapters/llm_vision.py` · `test_vlm_deepseek.py`

## 1. Tujuan

Daftarkan provider vision OpenRouter `deepseek/deepseek-v4.1-flash` (vision:True di /models) memakai key `OPENROUTER_KEY` dari `~/.bashrc`; buktikan foto tajam dinilai VLM + analisa segmen end-to-end.

## 2. Perubahan

| File | Perubahan |
|---|---|
| DB `providers` | Baris `openrouter-deepseek-vlm` (openai_compatible, base OpenRouter, api_key_env=OPENROUTER_KEY, models vision+chat deepseek-v4.1-flash, default+enabled) — via `POST /v1/providers` |
| `kitchen-qc/tests/test_vlm_deepseek.py` | Baru: 2 test (provider terdaftar idempoten; foto tajam → verdict deepseek) |
| `kitchen-qc/app/store.py` | ALTER `compliance_results` tambah `hasil` + drop NOT NULL warisan sesi paralel (verdict/worker_id/confidence/model/...) agar segmen+analisa bisa tulis |

Tidak diubah: adapter vision (sudah gateway-compatible), prompt SYSTEM, kontrak AiResult.

## 3. Bukti

```bash
KEY=$(grep OPENROUTER_KEY ~/.bashrc ...) env ... OPENROUTER_KEY="$KEY" \
  .venv/bin/python -m pytest kitchen-qc/tests/test_vlm_deepseek.py \
  kitchen-qc/tests/test_segmen_vlm_gallery.py -q -p no:cacheprovider
```
Hasil: 5 passed.

Manual:
- `real_kitchen.jpg` → 200 `{verdict WARN, conf 0.7, evidence ID, model deepseek/deepseek-v4.1-flash}`.
- Segmen 3 + analisa segmen 1 → 202 `{verdict PASS, conf 0.6}`.

## 4. Keputusan

- **Model `deepseek/deepseek-v4.1-flash` (bukan exp).** Alasan: vision:True di /models, stabil (exp = eksperimental). Key limit $7 tersisa $6.98.
- **Key dari `~/.bashrc`, bukan .env.** Alasan: key user sudah di sana; config baca `OPENROUTER_KEY` via `OPENROUTER_API_KEY or OPENROUTER_KEY`. Tidak ditulis ke repo.
- **Provider di DB (persisten), bukan env fallback.** Alasan: registry = sumber kebenaran P1; test daftar idempoten (201/409).

## 5. Open question

- `Q-VLM-1` TERJAWAB: prompt generik F01 cukup untuk bukti pertama (PASS/WARN + evidence ID). Prompt khusus SOP menyusul bila diminta.
- OPEN-QUESTION kanonis AGENTS.md §8 tidak tersentuh.

## 6. Yang dilewati (wajib bila ada)

- S3 SeaweedFS volume penuh saat uji (put gagal InternalError) — analisa segmen diuji via path lokal; S3 perlu purge volume.
- Full pytest + verify_docs tidak dijalankan.

## 7. Next step

- [x] Provider + VLM foto + analisa segmen + 5 test
- [ ] Purge volume S3 SeaweedFS (Q-S3-1)
- [ ] Prompt khusus SOP dapur bila diminta

## 8. Dampak per fitur

| Fitur | Test | Dampak bila rusak |
|---|---|---|
| VLM deepseek (foto + segmen) | `test_vlm_deepseek.py` (2 passed) | Foto dinilai precheck saja / 502; segmen tanpa verdict |
