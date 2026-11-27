# AUDIT — Agent Skills Terpasang (121 skill)

Tanggal: 2026-11-27. Lokasi: `.agents/skills/` (project-scoped), pin di `skills-lock.json`.

## 1. Test suite setelah instalasi skill

```
.venv/bin/python -m pytest kitchen-qc/tests -q
→ 69 passed, 1 warning in 7.15s
```

Warning: `StarletteDeprecationWarning: Using httpx with starlette.testclient is deprecated` (sudah ada sebelum instalasi, bukan akibat skill).

## 2. Metode audit

Audit mekanis, bukan review semantik 121 `SKILL.md`:

1. Inventaris tiap skill: jumlah file, ekstensi, bit executable.
2. Grep pola berbahaya di semua file teks/kode: `curl|wget | sh`, `rm -rf /`, `sudo`, `eval(`, `base64 -d`, akses `~/.ssh`/`id_rsa`, penulisan secret env, `pip/npm install`, `npx`, `git push`, `os.system`, `subprocess`, `requests.post`.
3. Cek symlink keluar direktori dan file biner.
4. Script: `3` file kode baru dibaca penuh; skrip audit disimpan di `/tmp/opencode/audit-skills.py`, keluaran JSON di `/tmp/opencode/skill-audit.json`.

## 3. Hasil

| Metrik | Nilai |
|---|---|
| Skill total | 121 (97 baru, 24 lama) |
| Skill baru yang punya file kode | 3 |
| File kode baru | 3 (2 `.sh`, 1 `.py`) |
| Symlink | 0 |
| File biner | 0 |
| Pola berbahaya nyata di skill baru | 0 |

### 3 file kode baru (dibaca penuh)

| File | Isi | Verdict |
|---|---|---|
| `design-thinking/scripts/init-project.sh` | `mkdir -p` + tulis template `.md` ke direktori argumen; idempotent, tidak menimpa | Aman |
| `product-manager/scripts/init-product.sh` | idem, 10 file template | Aman |
| `user-story/scripts/user-story-template.py` | `argparse` → cetak Markdown ke stdout; impor `argparse`, `sys` saja | Aman |

Tidak ada `curl`/`wget`/`socket`/`requests` di ketiganya.

### Hit pola yang ternyata bukan risiko

| Skill (baru) | Hit | Konteks sebenarnya |
|---|---|---|
| `flow-settings` | `sudo` ×3 | Teks UX: "sudo mode" / re-auth GitHub-Stripe, bukan perintah shell |
| `design-thinking`, `product-manager` | `npx` ×10 | README berisi perintah instalasi skill itu sendiri |

### Skill lama yang punya kode (di luar cakupan audit baru)

`xlsx` (`socket`, `urllib`, LibreOffice), `pdf`, `image-processing`, `phoenix-*`, `shadcn`, `distributed-systems`, `ragas`, `whatsapp-webhooks`, `vercel-react-best-practices`. Sudah ada sebelum sesi ini; tidak diubah.

## 4. Batas audit (jangan diklaim lebih)

- **Tidak** ada review instruksi di dalam `SKILL.md`. Risiko utama skill bukan kode, melainkan teks instruksi yang menyuruh agent menjalankan perintah saat skill dipakai. Itu hanya terlihat saat skill benar-benar dimuat.
- Verdict "aman" berarti **tidak ada kode yang dieksekusi otomatis**. 97 skill ini markdown + template.
- `skills add` menjalankan Security Risk Assessment pihak ketiga per paket (Gen: Safe, Socket: 0 alerts, Snyk: Low Risk) — klaim mereka, bukan verifikasi independen.

## 5. Untuk jalur demo

Aman dipakai apa adanya. Yang perlu disiplin: `AGENTS.md` §4 (maks 2 skill/task). 121 skill berbagi satu daftar routing, dan pack PM tumpang tindih dengan `docs/F01–F10 SPEC` + `USER-JOURNEY-AND-UX.md`.

## OPEN-QUESTION

1. Apakah `.claude/` (97 symlink) masuk `.gitignore` sebelum `git init` — belum diputuskan.
2. Belum ada uji coba satu skill PM nyata untuk melihat apakah outputnya lebih baik daripada spec yang sudah ada di `docs/`.
