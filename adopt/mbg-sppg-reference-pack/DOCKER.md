# Docker preparation 5 repo referensi (2026-11-30)

File ada di `docker/<repo>/Dockerfile` + `docker/<repo>/docker-compose.yml`.
Kode sumber repo referensi **tidak diubah**; overlay ini hanya menambah file baru.

Port host yang dipakai sengaja di luar daftar terlarang Meal QC
(8106, 8108, 8109, 8554, 8888, 8889, 5433, 6379):

| Repo | Host port | Service |
|---|---|---|
| mbghub | 33101 | Next.js app (Supabase eksternal via env) |
| datathon | 33102 | FastAPI SisaNol (+ Vite UI build di image yang sama, disajikan statis — lihat Dockerfile) |
| project-mbg | 33103 | Express API (butuh Postgres; compose menyediakan `db` di port host 55432) |
| safeserve | 33104 | Vite SPA (build + preview) |
| schoolpulse | 33105 | FastAPI pulse-agent-ai (SQLite di volume) |

Verifikasi: tiap compose dijalankan `docker compose config --quiet` → exit 0 (lihat hasil di `/tmp/opencode/docker-verify.log` saat run).

Contoh run per repo:

```bash
cd adopt/mbg-sppg-reference-pack/docker/mbghub
docker compose up -d --build
curl -fsS -o /dev/null -w "%{http_code}\n" http://127.0.0.1:33101/
```

Lihat `COMMANDS.md` untuk perintah lokal (tanpa Docker) per repo.
