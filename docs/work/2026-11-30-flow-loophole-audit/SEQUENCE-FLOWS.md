# Flow Meal QC — Sequence Diagrams (Per Alur)

Tanggal: 2026-11-30 · Folder audit: `docs/work/2026-11-30-flow-loophole-audit/`
Sumber: `frontend/*/src/App.tsx` + `kitchen-qc/app/api.py` + `kitchen-qc/app/api_layar/batch.py`
Format: sequence diagram (aktor ↔ sistem ↔ penyimpanan) + flowchart state-machine + cek bukti per diagram.

---

## S01 — Unggah Foto + Voice Note (Dapur → Verdict → Antrean)

```mermaid
sequenceDiagram
  autonumber
  actor DO as Dapur (petugas)
  participant FE as App.tsx Dapur
  participant FS as flowGuard.ts
  participant API as POST /v1/qc/photos
  participant VAL as Valkey cache (fail-open)
  participant DB as PostgreSQL qc_records + audit_logs
  participant LLM as Gateway Vision Provider
  participant APIv as POST /v1/kitchen-logs/voice

  DO->>FE: unlock PIN (PinSchema.safeParse)
  FE->>FE: sesi TTL 10 mnt hidup (touchSession)
  DO->>FE: pilih foto + kuartal Q4
  DO->>FE: klik "Kirim bukti" (guardedSubmit)
  alt double-click
    FE->>FS: sending=true → abaikan klik kedua + toast "Sedang mengirim…"
  else idem stabil
    FE->>FE: stableIdem (useRef, reset setelah sukses)
  end
  FE->>API: uploadPhoto(file, idem)
  API->>VAL: cache batch:{id} (GET saja)
  API->>API: precheck blur/gelap/dHash
  API->>LLM: vision chat (adapter registry, P1)
  LLM-->>API: verdict + evidence + model + prompt_version
  API->>DB: simpan qc_records + audit_logs hash-chain
  DB-->>API: OK
  API-->>FE: {verdict, confidence, evidence}
  FE->>FE: VerdictSchema.safeParse (runtime check, P4)
  alt parse gagal
    FE-->>DO: "Gagal: skema tidak cocok — antrean lokal"
  else sukses
    FE->>DB: enqueue(type:photo, idem, verdict)
    FE-->>DO: "Bukti terkirim. (verdict saved)"
  end
  opt audioBlob ada
    FE->>APIv: uploadVoice(blob, SPPG-01)
    APIv-->>FE: log tersimpan (STT via adapter, P1)
    FE->>FE: requestTtsConfirm → Audio(TTS) play (F03 FR-2)
  end
```

## S02 — Terima Ompreng + Hitung Sisa Q1-Q4 (Sekolah)

```mermaid
sequenceDiagram
  autonumber
  actor SC as Sekolah (guru)
  participant FE as App.tsx Sekolah
  participant FS as flowGuard.ts
  participant API as POST /v1/batches/{id}/transitions
  participant APIW as PUT /v1/batches/{id}/waste
  participant APIQ as Dexie queue (mealqc-sekolah)
  participant DB as PostgreSQL batches + waste

  SC->>FE: pilih batch (BatchIdSchema.safeParse)
  SC->>FE: isi Jumlah diterima
  SC->>FE: klik "Terima (diterima)" (guardedSubmit + idem stabil)
  FE->>API: transition(batchId, "diterima", jumlah, idem)
  API->>DB: cek status saat ini (dikirim)
  DB-->>API: dikirim
  API->>API: sm.check(dikirim → diterima) OK
  API->>DB: set_status + response
  DB-->>API: OK
  API-->>FE: {status: diterima}
  FE->>APIQ: enqueue(type:transition, synced:false → true)
  FE-->>SC: "Status diterima ✓"

  SC->>FE: isi Q1-Q4 (WasteFormSchema 0-100)
  SC->>FE: klik "Simpan sisa"
  alt confirm dialog
    FE-->>SC: "Submit Sisa Q1=..? Angka tidak dapat diubah (audit hash-chain)."
    SC->>FE: [Batal] → kembali (draft tersimpan)
    SC->>FE: [Submit] → lanjut
  end
  FE->>APIW: putWaste(batchId, payload)
  APIW-->>FE: {kuadran_terisi}
  FE->>APIQ: enqueue(type:waste)
  FE-->>SC: "Sisa terisi N/4 kuadran ✓"
```

## S03 — Antar + Jemput (Sopir S05/S06)

```mermaid
sequenceDiagram
  autonumber
  actor DR as Sopir
  participant FE as App.tsx Sopir
  participant SM as VALID_TRANSITIONS (frontend guard)
  participant API as POST /v1/batches/{id}/transitions
  participant SMs as BatchStateMachine (backend, api_layar/batch.py)
  participant DB as PostgreSQL batches

  DR->>FE: lihat daftar tugas (Bagus? phase antar/jemput)
  DR->>FE: klik "Tandai diterima" (antar) atau "Tandai dibalikin" (jemput)
  FE->>SM: guard valid_transitions[phase]?
  alt tidak valid
    FE-->>DR: "Status tidak dapat dibalikkan — hubungi admin" (409 ditangani)
  else valid
    FE->>API: transition(batch_id, to, idem)
    API->>SMs: check(current → to)
    alt invalid
      SMs-->>API: InvalidTransition
      API-->>FE: 409 invalid_transition
      FE-->>DR: toast gagal + tetap antrean lokal
    else valid
      SMs->>DB: INSERT idempotency_keys + set_status
      DB-->>API: OK
      API-->>FE: {status: to}
      FE-->>DR: "batch_id → status ✓ (timeline tampil)"
    end
  end
```

## S04 — Keputusan Owner + Settings

```mermaid
sequenceDiagram
  autonumber
  actor OWN as Owner
  participant FE as App.tsx Owner
  participant API as GET /v1/batches
  participant APIQ as useWaste (GET /waste)
  participant SHEET as SafeHtmlRenderer sheet modal
  participant SET as PUT /v1/settings/{key}

  OWN->>FE: buka Keputusan
  FE->>API: listBatches (BatchListSchema.safeParse)
  API-->>FE: {items: [...]}
  FE->>APIQ: useWaste(selected) (WasteSchema.safeParse)
  APIQ-->>FE: {Q1..Q4}
  FE-->>OWN: tabel SisaPerSekolah (5 state: Empty/Loading/Partial/Error/Success)
  OWN->>FE: klik "Tinjau" (DecisionCard)
  FE-->>OWN: sheet modal (bukan alert()) + SafeHtmlRenderer bukti
  OWN->>FE: [Tandai diterima]/[Tolak]/[Kirim medis] → tutup sheet
  OWN->>FE: tab Settings
  OWN->>FE: ubah threshold (SettingValueSchema)
  FE->>SET: saveSetting(key, value) (guardedSubmit)
  SET-->>FE: tersimpan
```

## S05 — Sidak + Audit + Providers (Admin)

```mermaid
sequenceDiagram
  autonumber
  actor ADM as Admin
  participant FE as App.tsx Admin
  participant API as POST /v1/inspection
  participant APIS as GET /v1/batches/{id}/audit
  participant APIP as /v1/providers
  participant AUD as audit_logs hash-chain

  ADM->>FE: isi School ID + Strata + Checklist (InspectFormSchema)
  ADM->>FE: klik "Catat sidak" (guardedSubmit + idem stabil)
  FE->>API: createInspection(schoolId, strata, checklist)
  API-->>FE: {inspection_id}
  FE-->>ADM: "Inspeksi tercatat: id"
  ADM->>FE: pilih batch
  ADM->>FE: klik "Verifikasi rantai"
  FE->>APIS: getAudit(batchId)
  APIS->>AUD: query chain + verify_chain()
  AUD-->>APIS: rows
  APIS-->>FE: {chain_ok, rows}
  FE-->>ADM: tabel audit (SafeHtmlRenderer + badge chain_ok?)
  ADM->>FE: Eval (Phoenix F10)
  FE->>API: runEval(rows, 0.8)
  API-->>FE: {recall_at5, mrr, faithfulness, release_gate}
  ADM->>FE: Providers CRUD (Providers.tsx)
  FE->>APIP: listProviders/createProvider/updateProvider/deleteProvider
  APIP-->>FE: {items, google_base_url}
```

## S06 — Insiden Medis + ACK

```mermaid
sequenceDiagram
  autonumber
  actor MED as Medis
  participant FE as App.tsx Medis
  participant API as POST /v1/batches/{id}/incidents
  participant APIACK as POST /v1/batches/{id}/incidents/{sid}/ack
  participant DB as PostgreSQL signals + incidents

  MED->>FE: isi Pelapor + Gejala + Severity (SeveritySchema, tanpa PII P4)
  MED->>FE: klik "Buka insiden" (guardedSubmit + idem stabil; draft tersimpan)
  FE->>API: createIncident(batchId, reportedBy, symptoms[], severity)
  API->>DB: INSERT signals + incidents
  DB-->>API: OK
  API-->>FE: {incident_id}
  FE-->>MED: "Insiden dibuka: id"
  MED->>FE: klik "ACK tindak lanjut"
  FE->>APIACK: ackIncident(batchId, incident_id, reportedBy)
  APIACK->>DB: UPDATE ack
  APIACK-->>FE: OK
  FE-->>MED: "ACK tercatat."
```

## S07 — Aduan Orang Tua (Public, Rate-Limit)

```mermaid
sequenceDiagram
  autonumber
  actor ORTU as Orang Tua
  participant FE as App.tsx Public
  participant RL as checkRateLimit (client, 30 dtk)
  participant API as POST /v1/batches/{id}/signals
  participant RLS as sig_limiter (server, per batch+source)
  participant DB as PostgreSQL signals

  ORTU->>FE: isi Gejala (+ Sekolah opsional)
  ORTU->>FE: klik "Kirim laporan" (guardedSubmit)
  FE->>RL: checkRateLimit?
  alt rate limit client kena
    RL-->>FE: tunggu N dtk
    FE-->>ORTU: "Anda sudah kirim laporan — tunggu N dtk lagi."
  else lolos
    FE->>API: createSignal(batchId, "ortu", "[sekolah] gejala")
    API->>RLS: allow? (2 req / 30 dtk per batch+source)
    alt server rate limit kena
      RLS-->>API: 429 rate_limit_exceeded + Retry-After
      API-->>FE: {error: rate_limit_exceeded}
      FE-->>ORTU: "Terlalu banyak — coba lagi dalam N dtk"
    else lolos
      DB->>API: INSERT signals
      API-->>FE: {signal_id}
      FE-->>ORTU: "Laporan tercatat · Signal ID: xxx (receipt)"
    end
  end
```

---

## State Machine Batch (Lengkap)

```mermaid
stateDiagram-v2
  [*] --> dikirim: POST /v1/batches
  dikirim --> diterima: Sopir/Sekolah POST transitions{to:diterima}
  dikirim --> tidak_diterima: Sekolah POST transitions{to:tidak_diterima}
  diterima --> dihitung: Sekolah POST transitions{to:dihitung}
  dihitung --> dibalikkan: Sopir POST transitions{to:dibalikkan}
  tidak_diterima --> dikirim: reset manual admin
  dibalikkan --> [*]: terminal (tidak ada transisi keluar)
  note right of dibalikkan: valid_transitions frontend: antar=[diterima], jemput=[dibalikkan]
```

## Bukti verifikasi sisi browser (DevTools MCP hari ini)

- Dapur 5174: PIN 1234 → unlock → banner "Menunggu sinkron" tidak muncul (health 200), Unggah form tampil, klik Rekam → waveform muncul.

---

*Semua klaim di atas merujuk ke kode yang ada di repo (App.tsx + api.py). Tidak ada data simulasi di luar yang diverifikasi.*
