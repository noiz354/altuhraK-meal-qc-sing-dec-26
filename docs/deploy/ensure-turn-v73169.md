# Prompt: Pasang TURN server (coturn) di v73169 untuk WebRTC WHIP/WHEP — Meal QC

## Konteks (baca dulu sebelum bertindak)

Mesin **`v73169`** (WSL `LAPTOP-8AU4PKTK`, Tailscale `100.101.185.53`) menjalankan
MediaMTX + Caddy yang melayani:
- `https://v73169.tail3689cd.ts.net/mtx/whip/cctv/whip` (publish dari HP dapur)
- `https://v73169.tail3689cd.ts.net/mtx/whip/cctv/whep` (tontonan dari owner)

HP dapur (Android di jaringan lokal `172.24.x.x` / `192.168.x.x`) gagal
negosiasi ICE karena **tidak ada TURN server**. Bukti:

```json
// SDP offer dari HP dapur (diterima MediaMTX, tapi ICE tidak bisa establish):
"a=candidate:3718461662 1 udp 2122260223 172.24.16.1 52991 typ host"
"a=candidate:733705107 1 udp 2122194687 192.168.2.251 52992 typ host"
```

Kandidat host `172.24.x.x` dan `192.168.x.x` tidak bisa dijangkau dari internet
(IDC5 — HP di balik NAT). Skill `webrtc` checklist: *"Always configure TURN
for NAT traversal"* — tanpa TURN, WHIP tidak akan establish path `/cctv` di
MediaMTX, sehingga WHEP dan HLS owner hanya akan 404.

> Fakta terverifikasi dari laptop development (2026-12-02):
> `curl -sI https://v73169.tail3689cd.ts.net/mtx/cctv/index.m3u8` →
> `HTTP/2 404, server: mediamtx`, dan `POST .../whip/cctv/whip` (curl langsung)
> → `{"status":"error","error":"authentication error"}` (sampai ke MediaMTX,
> tapi auth belum cocok — itu masalah terpisah, lihat `docs/deploy/ensure-pgvector-cloudsql.md`
> untuk konteks deploy).

## Tugas (urut, jangan dibalik)

### 1. Pasang coturn di v73169

```bash
sudo apt-get update
sudo apt-get install -y coturn
sudo systemctl enable coturn
```

### 2. Konfigurasi TURN (minimal, aman)

Buat `/etc/turnserver.conf`:

```ini
# Meal QC — TURN untuk WebRTC WHIP/WHEP (v73169)
listening-port=3478
alt-tls-listening-port=5349
listening-ip=0.0.0.0
relay-ip=0.0.0.0
external-ip=0.0.0.0
min-port=49160
max-port=49200
fingerprint
lt-cred-mech
use-auth-secret
static-auth-secret=mealqc-turn-secret-ubah-ini-32-char-min
realm=v73169.tail3689cd.ts.net
no-tcp-relay
no-udp-relay
verbose
```

**Penting:** `static-auth-secret` harus diganti dengan secret acak 32+ char
(bukan dari repo — dari Secret Manager atau `.env` lokal di v73169).
`no-tcp-relay` + `no-udp-relay` menutup keduanya — hanya relay UDP yang
dibuka; TURN over TCP/TLS opsional untuk jaringan ketat.

### 3. Buka port TURN di firewall (hanya 3478 + rentang relay)

```bash
sudo ufw allow 3478/udp comment 'TURN STUN'
sudo ufw allow 49160:49200/udp comment 'TURN relay'
# JANGAN buka alt-tls-listening-port (5349/tcp) ke publik kecuali Caddy
# sudah di depan dengan TLS termination.
```

### 4. Restart dan verifikasi coturn

```bash
sudo systemctl restart coturn
sudo systemctl status coturn
# harus: active (running)
```

Verifikasi port:

```bash
# dari mesin lain (laptop development):
nc -u -z -w3 v73169.tail3689cd.ts.net 3478 && echo 'TURN UDP TERBUKA' || echo 'TURN UDP TERTUTUP'
# atau dengan turnutils_uclient (paket turn-utils):
turnutils_uclient -u <username> -w <password> -p 3478 v73169.tail3689cd.ts.net
```

### 5. Tambahkan TURN ke frontend (setelah coturn hidup)

Di `frontend/shared/packages/cctv/whip.ts` dan `whep.ts`, ubah:

```typescript
const pc = new RTCPeerConnection({
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'turn:v73169.tail3689cd.ts.net:3478', username: 'mealqc', credential: '...' },
  ],
});
```

Credential TURN harus cocok dengan `static-auth-secret` di langkah 2
(membuat `username`/`password` HMAC-SHA1 sesuai RFC 5389 — atau pakai
`turnutils` untuk generate).

### 6. Verifikasi end-to-end

1. HP dapur klik "Mulai siaran" → log harus menunjukkan `WHIP live` (bukan
   `kamera-ditolak`).
2. Owner buka kamera `cctv` → WHEP `POST .../whep` → SDP answer (bukan 404).
3. Kalau masih 404, cek apakah path `/cctv` ada di MediaMTX (`curl
   http://127.0.0.1:9997/v3/paths/list`).

### 7. Catat ke docs

Tambah work log di `docs/work/2026-12-03-turn-v73169.md` dengan:
- perintah yang dijalankan + hasilnya eksak (port terbuka, status systemctl)
- test yang membuktikan TURN hidup (`turnutils_uclient` output)
- nama test frontend yang berubah, bila ada

## Tidak boleh

- Membuka relay port ke CIDR `0.0.0.0/0` tanpa `use-auth-secret` — terbuka untuk
  relay anonym adalah vektor DDoS/reflection amplifier.
- Menaruh `static-auth-secret` di repo (harus di Secret Manager / env lokal).
- Menjalankan coturn tanpa `fingerprint` dan `lt-cred-mech` — keduanya wajib
  untuk interoperabilitas WebRTC modern.
- Menghapus MediaMTX auth (`camera-publisher`/`viewer`) — TURN hanya untuk NAT,
  bukan untuk menggantikan auth MediaMTX.
