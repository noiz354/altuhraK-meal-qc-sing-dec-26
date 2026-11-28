# End-to-End Flow (Final-State) — Layar 00 — Peta fitur (F01–F11 + Labs)

> Ekspektasi akhir: alur yang harus terjadi saat aplikasi sudah jadi. Sequence di bawah menggambarkan kondisi FINAL (backend nyata), bukan logika lokal mockup.

```mermaid
sequenceDiagram
    autonumber
    actor U as Semua peran
    participant F as Frontend (jadi)
    participant B as Backend FastAPI
    participant DB as DB + Audit
    participant AI as provider gateway (vision/stt/chat)

    Note over U,AI: Jalur normal (halaman sudah ada & data real)
    U->>F: buka layar Peta fitur (F01–F11 + Labs)
    F->>B: GET data (batch/sinyal/menu)
    B->>DB: query + audit read
    DB-->>B: data
    B-->>F: data real
    F-->>U: tampil Peta fitur (F01–F11 + Labs) dengan data real

    Note over U,AI: Aksi utama
    U->>F: klik aksi primer
    F->>F: openSheet konfirmasi (focus trap, Esc)
    F-->>U: sheet: ringkasan + advisory + tombol Ya/Batal
    U->>F: klik Ya
    F->>B: POST aksi
    B->>DB: tulis state + event audit
    B-->>F: 2xx (atau 409 jika konflik)
    F-->>U: toast sukses; audit trail bertambah

    Note over U,AI: Jalur offline / gagal (wajib dipertahankan dari mockup)
    alt tanpa sinyal / backend 5xx
        F->>F: simpan ke IndexedDB + antrean
        F-->>U: chip MENUNGGU SINKRON; retry 2x (2dtk, 6dtk)
    else
        F->>B: kirim + Idempotency-Key
        B-->>F: SINKRON
    end
```

## Perbedaan dengan mockup saat ini

| Aspek | Mockup (titik awal) | Final-state (ekspektasi) |
|---|---|---|
| Sumber data | `localStorage mealqc.mockup.v1` + `DEMO.*` | `GET` endpoint nyata; `DEMO.*` dihapus |
| Audit | `S.audit` ringkas | Event audit di DB + hash chain (layar 13) |
| Antrean | lokal saja | IndexedDB + `idempotency_key` di server |
| AI (bila ada) | string hardcode | `AiResult` (confidence+evidence+model+prompt_version) via provider gateway |
| Jaringan | nol (tanpa fetch) | fetch nyata; tetap 0 byte dari CDN/eksternal |
