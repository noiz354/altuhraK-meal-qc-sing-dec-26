# ADR-0003 — AI advisory dengan gate confidence + evidence

Status: **Accepted** · Tanggal 2026-11-17 · P4 + A1–A5

## Konteks

Model vision/LLM bisa salah dan halusinasi. Untuk keamanan pangan, hasil AI tidak boleh menjadi
vonis; petugas harus bisa memverifikasi. Sebaliknya, meminta manusia memeriksa semua hasil
membuat AI tidak berguna.

## Keputusan

Semua hasil memakai `AiResult` (`verdict`, `confidence`, `evidence[]`, `model`, `prompt_version`,
`latency_ms`). `gate()`:

- evidence kosong → **`needs_review`** (tidak pernah `auto`);
- confidence < `DEFAULT_THRESHOLD` (0.70, OPEN untuk kalibrasi D2) → `needs_review`;
- selain itu → `auto`.

UI wajib menampilkan strip advisory dan menyediakan koreksi manusia (2-tap).

## Konsekuensi

- Test harus mencakup kasus tanpa evidence dan confidence rendah.
- Ambang 0.70 adalah asumsi, bukan hasil kalibrasi; D2 harus dijawab sebelum pilot.
- `needs_review` bukan error; metriknya dipantau, bukan dihilangkan.
- Model/prompt version selalu dicatat untuk audit drift.

## Alternatif yang ditolak

Auto-approve semua hasil (berisiko) · human review 100% (tidak scalable) · confidence tanpa
evidence (tidak bisa diverifikasi).
