# _TEMPLATE — Satu folder per layar (bukan fitur backend)

Salin folder ini, ganti nama folder menjadi `NN-nama-layar`, dan isi 5 berkas:

1. `spec.md` — apa itu? untuk siapa? (Feature ID, status, layar resmi O/SC/D/A/X)
2. `wireframe.md` — gambar kotak dengan mermaid flowchart (jangan ASCII)
3. `flow.md` — end-to-end flow (sequence diagram, urutan klik)
4. `acceptance-criteria.md` — Given/When/Then dengan nilai eksak
5. `ai-role.md` — bagaimana model AI berperan (atau "TIDAK ada — murni input manusia")

Aturan folder ini:

- Satu layar = satu folder = nomornya sama dengan `mockup/index.html`
  (`#screen-01` s.d. `#screen-45`).
- Status dicopy dari `05-TRACEABILITY.md` dan jangan ditambah tanpa bukti.
- Setiap klaim "AI" harus sumbernya `registry ` (hostname/port/credential, jangan model lokal).
- Menambah layar baru = menambah folder baru; dilarang numpang di layar lain.

## Contoh isi minimum (template generik)

### spec.md

```markdown
# SPEC — <Nama Layar>

| Hal | Isi |
|---|---|
| Layar | `#screen-##` / namespace resmi (O/SC/D/A/X) |
| Feature ID | F## |
| Status | BUILD / PARTIAL / SPEC_ONLY / LAB / LOCKED |
| Aktor | (owner, guru, dapur, auditor, admin, sistem) |
| Tujuan | 1 kalimat |

## 1. Cerita pengguna (3 butir)
- Sebagai <aktor>, saya ...

## 2. Data yang dipakai
- <field> (<tipe>) — <sumber>

## 3. Aksi
- <tombol> → <akibat terlihat di UI>

## 4. Batasan konstitusi
- P1–P6 yang relevan + ADR terkait
```

### wireframe.md

```mermaid
flowchart TB
    AppBar["App bar (judul + chip)"]
    Main["Konten utama"]
    Aksi["Bar aksi bawah"]
    AppBar --> Main --> Aksi
```

### flow.md

```mermaid
sequenceDiagram
    actor U as Pengguna
    participant F as Frontend
    F->>U: tampil layar
    U->>F: klik aksi
    F->>F: update state lokal
```

### acceptance-criteria.md

```markdown
| ID | Given | When | Then (nilai eksak) |
|---|---|---|---|
| AC-1 | ... | ... | ... (angka/status eksak) |
```

### ai-role.md

```markdown
| Hal | Isi |
|---|---|
| Model | <model vision/chat terdaftar> (provider gateway) / TIDAK ADA |
| Prompt | (ringkas, atau "tidak ada prompt — murni state lokal") |
| Input | <field> |
| Output | <field> |
| Gate | confidence < ambang → needs_review (P4) |
| Dilarang | <klaim yang tidak boleh dibuat> |
```
