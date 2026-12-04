# Evaluasi agent skills untuk makeover visual — 2026-12-03

Status: **Selesai** · Pemilik: agen
Terkait: `docs/research/FRONTEND-LIBRARY-EVALUATION.md` · `frontend/shared/packages/ui/` · `frontend/design-tokens.css`

## 1. Tujuan

Clone kandidat skill dari registry ke satu folder baru di luar repo, bedah isi `SKILL.md` satu per satu (bukan klaim dari nama), lalu ranking kecocokan untuk makeover visual 7 PWA (Vite 6 + React 19, Tailwind v4 `@theme inline`, token OKLCH).

## 2. Perubahan

| File | Perubahan |
|---|---|
| `/tmp/opencode/skills-makeover-eval/` (di luar repo, bukan `.agents/skills/`) | Folder evaluasi baru; 8 repo kandidat di-clone `--depth 1`: `01-anthropics-skills`, `02-vercel-agent-skills`, `03-shadcn-ui`, `04-davila7`, `05-shadcnblocks`, `06-design-auditor`, `07-composio`, `08-giuseppe` |
| `docs/work/2026-12-03-skills-makeover-eval.md` | Work log ini (satu-satunya file repo yang ditambah) |
| Tidak diubah | `.agents/skills/`, `skills-lock.json`, `frontend/**` — pin 24 skill dipertahankan |

## 3. Bukti

```bash
ls /tmp/opencode/skills-makeover-eval
# 01-anthropics-skills 02-vercel-agent-skills 03-shadcn-ui 04-davila7
# 05-shadcnblocks 06-design-auditor 07-composio 08-giuseppe

wc -l 01-anthropics-skills/skills/frontend-design/SKILL.md
# 71 — prinsip anti-generik, tipografi, restraint, self-critique; tanpa lock-in framework

wc -l 02-vercel-agent-skills/skills/web-design-guidelines/SKILL.md
# 51 — audit via references/command.md (pinned SHA-256), format terse file:line

head -25 06-design-auditor/SKILL.md
# name: design-auditor v1.2.13 — 19 rules, auto-detect shadcn/Radix, aria/focus/contrast/tokens/motion/forms

head -30 08-giuseppe/plugins/developer-kit-typescript/skills/tailwind-design-system/SKILL.md
# Tailwind v4.1+ CSS-first, CSS variables, oklch, wrapping shadcn jadi primitif sistem

ls 03-shadcn-ui/skills/ ; head -20 .agents/skills/shadcn/SKILL.md
# skills/: migrate-radix-to-base, shadcn — skill shadcn SUDAH ter-pin di repo (via CLI shadcn@latest)

# 04-davila7: 04-davila7/cli-tool/components/skills/creative-design/ui-ux-pro-max/SKILL.md
# 50 styles, 97 palettes, 57 font pairings — generik, risiko override token OKLCH
# 05-shadcnblocks: skills/shadcn-ui/SKILL.md — 1338 premium blocks (API key) + 1189 free, fokus landing/marketing
# 07-composio: skills/frontend-design-systems/SKILL.md — setup create-next-app + shadcn init (mismatch: repo Vite 6, Next.js dilarang)
```

Hasil: 8 SKILL.md dibaca langsung (head/wc-ls di atas); tidak ada `npx skills add` ke repo; tidak ada perubahan `.agents/skills/`.

## 4. Keputusan

- Rank #1 eksekusi: `shadcn` (sudah ter-pin di `.agents/skills/shadcn`) — satu-satunya skill yang memetakan 1:1 ke `frontend/shared/packages/ui/shadcn/{button,card,data,feedback,tooltip}.tsx` + `utils.ts` (`cn`).
- Rank #2 sistem token: `giuseppe-trisciuoglio/developer-kit@tailwind-design-system` — CSS-first v4.1+, CSS variables, oklch, wrapping shadcn jadi primitif; cocok dengan `frontend/design-tokens.css` (`@theme inline`).
- Rank #3 auditor: `ashutos1997/claude-design-auditor-skill@design-auditor` — 19 rules + auto-detect shadcn/Radix; cocok untuk cek WCAG AA, 48px, `.skeleton-bar`, `prefers-reduced-motion` sebelum klaim selesai.
- Auditor alternatif (sudah ter-pin, tanpa install): `vercel-react-best-practices` + `web-design-guidelines` — guard bundle/lazy + audit terse.
- Rasa (`anthropics/skills@frontend-design`) hanya untuk arah rasa `public/` landing; JANGAN untuk dashboard `owner/dapur/admin` (risiko ubah arah visual kontrak).
- Tolak untuk repo ini: `davila7/...@ui-ux-pro-max` (terlalu luas, override token), `masonjames/...@shadcnblocks` (landing blocks + API key premium), `composio/...@frontend-design-systems` (asumsi Next.js greenfield).

## 5. Open question

- `Q-SKILL-1` — Apakah owner setuju tambah 1 skill (`tailwind-design-system` atau `design-auditor`) via `npx skills add`, atau cukup 2 skill ter-pin (`shadcn` + `vercel-react-best-practices`) untuk pilot 1 layar? Dampak: tanpa auditor eksternal, cek a11y manual per layar.
- `Q-SKILL-2` — Batas `maximumFileSizeToCacheInBytes` Workbox untuk worker pdf.js belum diputuskan (tahap 5 library). Dampak: tab nota D04 bisa gagal offline.

## 6. Yang dilewati (wajib bila ada)

- Tidak meng-clone kandidat mobile-native/Fluent2/Remotion (`designedbyai@design-mobile-apps`, `tremor@fluent2-design-system`, `snapcn`) — alasan: `mobile-native` = React Native (repo Vite PWA), `Fluent2` = sistem Microsoft kedua (dilarang: framework kedua), `snapcn` = video Remotion (bukan app screen). Bukan dihitung cocok.
- Tidak menjalankan `npx skills add` ke repo — sengaja, menunggu persetujuan owner (aturan: jangan ubah `.agents/skills` tanpa diminta).
- Tidak menyentuh kode `frontend/` — murni riset + baca SKILL.md.

## 7. Next step

- [ ] Owner pilih paket pilot: (A) `shadcn` + `vercel-react-best-practices` (tanpa install) atau (B) `shadcn` + `design-auditor` (perlu `npx skills add` + catat work log)
- [ ] Pilot 1 layar (`owner/src/App.tsx` state `keputusan`): rapikan primitif → `typecheck` + `build` hijau per app
- [ ] Putuskan Q-SKILL-1/Q-SKILL-2 sebelum tahap 5 pdf.js

## 8. Dampak per fitur

Tidak menyentuh fitur runtime — tanpa test runtime yang terpengaruh.

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| Tidak ada (riset skill, tanpa ubah `kitchen-qc/` maupun `frontend/`) | — | Tidak ada dampak runtime; risiko hanya salah pilih skill → arah visual menabrak token OKLCH (mitigasi: ranking ini + pilot 1 layar) |
