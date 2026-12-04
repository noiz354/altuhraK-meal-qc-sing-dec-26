# Tailnet S3 tujuan != tailnet mesin ini — jangan 404-dianggap-bug

Status: **Pengingat + penjelasan** · Tanggal 2026-12-02 · Terkait: `2-12-26-deployment-plan/`, SeaweedFS S3 (`kitchen-qc/app/object_store.py`)

## Konteks

Deployment plan menyebut panel + S3 di VPS `mabaryx` lewat Tailscale:
- Panel: `http://100.91.55.104:8477` / `https://mabaryx.tailb712eb.ts.n` `:8444`
- S3 SeaweedFS (MinIO-compatible), bucket `stream`: `tailscale serve --https=8443 http://100.91.55.104:9000`

Mesin dev ini (WSL `laptop-8au4pktk`) juga punya Tailscale sendiri, tapi **tailnet yang berbeda**:

| | Mesin ini (WSL dev) | VPS mabaryx (tujuan deploy) |
|---|---|---|
| IP Tailscale | `100.101.185.53` | `100.91.55.104` |
| Owner tailnet | `kusel6850@` | (tidak terlihat dari sini) |
| Hostname ts.net | (tidak ter-resolve) | `mabaryx.tailb712eb.ts.n` |
| Peer terlihat | `developer-space`, `staging-space`, `v73169`, `ms-a55` | **tidak ada `mabaryx`** |

## Bukti (2026-12-02 18:26–18:27, mesin ini)

```
tailscale status --json → BackendState: Running, TailscaleIPs: [100.101.185.53]
ping -c2 100.91.55.104 → 100% packet loss
curl http://100.91.55.104:9000 → 000 (timeout)
curl http://100.91.55.104:8477 → 000 (timeout)
getent hosts mabaryx.tailb712eb.ts.net → (tidak resolve)
tailscale status → peer: developer-space, staging-space, v73169, ms-a55 (tidak ada mabaryx)
```

## Keputusan / pengingat

1. **"S3 tidak bisa diakses dari sini" BUKAN bug aplikasi.** `object_store` lokal (`127.0.0.1:9000`) sehat dan tidak berhubungan dengan ketidakjangkauan IP `100.91.55.104`. Jangan mengubah `S3_ENDPOINT_URL`, jangan membuka firewall, jangan menyalahkan timeout S3 lokal atas 404/000 ini.
2. **Prasyarat deploy nyata:** VPS `mabaryx` harus join tailnet yang sama dengan perangkat pengakses (atau diberi akses eksplisit via Tailscale ACL/share). Sampai `mabaryx` muncul di `tailscale status` mesin pengakses, semua uji `:9000`/`:8477` akan timeout — diharapkan, bukan diinvestigasi sebagai bug.
3. **Bukti sebelum klaim deploy S3 jalan:** `tailscale status` memuat `mabaryx` + `curl -s http://100.91.55.104:9000/` menjawab (bukan `000`), baru uji put/get bucket `stream`.
4. Dokumentasi deployment lengkap: `2-12-26-deployment-plan/` (folder plan deploy 2026-12-02).

## Yang ditinggalkan

- Hostname lengkap dari screenshot `.ts.n` terpotong (kemungkinan `.ts.net`); belum diverifikasi DNS.
- Identitas pemilik tailnet mabaryx belum diketahui — untuk join/ACL, owner yang memutuskan.
