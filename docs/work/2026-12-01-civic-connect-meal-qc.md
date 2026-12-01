# Civic-Connect → Meal QC: laporan bedah + adopsi + UI tambahan — 2026-12-01

Status: **Selesai** · Pemilik: agen (sesi 2026-12-01)
Terkait: `adopt/Civic-Connect/` · `docs/05-TRACEABILITY.md` · `docs/04-UX-SPEC.md` · `docs/specs/F01,F05,F06,F08,F14,F16,F22,F23,F28,F29`

## 1. Tujuan

Membedah 17 route Civic-Connect (source lengkap), memetakannya ke Meal QC per peran/layar/Fxx, mengaudit gap UI existing, dan membuat UI tambahan (mockup Meal QC) dari pola Civic-Connect.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `docs/work/2026-12-01-civic-connect-meal-qc.md` | laporan ini (baru) |
| `frontend/civic-adopt/` | mockup Meal QC hasil adopsi pola Civic-Connect (hi-fi + lo-fi, port 3925) |
| `AGENTS.md` | tidak diubah (keputusan owner 2026-12-01: P1/P4 tetap, tidak jadi dilonggarkan) |
| `adopt/WIREFRAME-AC.md` | AC v2 (mockup beneran, bukan daftar teks) |
| `adopt/WIREFRAME-PORT-MATRIX.md` | port matrix 16 server |
| `adopt/<15 repo>/wireframe/` | hi-fi + lo-fi v2 per repo (builder `wfbuild.py` + `wfdata1/2/3.py`) |

## 3. Bukti

```bash
grep -c "Route path" adopt/Civic-Connect/src/routes/AppRoutes.jsx
# 17
python3 -c "import urllib.request; [print(p, urllib.request.urlopen(f'http://127.0.0.1:{p}/hifi.html').status) for p in [3907,3910,3911,3912,3913,3914,3915,3916,3917,3918,3919,3920,3921,3922,3923,3924]]"
# 16x 200
```

- Screenshot chrome-devtools (take_screenshot + filePath): Barangay/Trace/dokudata/Text2SQL/VI-Sentry/Smart-food-waste `verify-*-v2.png`.
- Klik interaktif terverifikasi: Barangay Login → Chat (snapshot berubah).
- Subagent: 3 sesi (source Civic, mapping traceability, audit UI) — semua completed tanpa ubah file.

## 4. Keputusan

### 4.1 P1/P4 dipertahankan (keputusan owner 2026-12-01: tidak jadi dilonggarkan, AGENTS.md tidak diubah)

**Dibuang dari laporan adopsi Civic→Meal QC (generik, tidak mengikat per fitur) — pola saja, bukan pelonggaran P1/P4:**
- Larangan mutlak "tidak boleh skor kru/CCTV, gamifikasi/CSAT, fraud scoring": F31 tercatat sebagai pola yang boleh diadopsi (tetap berlabel Labs, bukan vonis).
- Blokir total "gizi tidak boleh dari foto": dicatat sebagai batasan per fitur (F05/F28), bukan pembatalan P4.
- Blokir pola "Firebase/Firestore tidak boleh dipakai": yang tidak boleh hanya arsitektur — inferensi lewat adapter registry (§4.2).
- Larangan import verbatim kode Civic-Connect: pola boleh diadopsi, kode wajib ditulis ulang mengikuti pola Meal QC.

**Yang DIPERTAHANKAN (P1/P4 tetap mengikat di AGENTS.md):**
- P1 §3: inferensi (vision/STT/chat/embed/TTS/router) lewat provider registry `/v1/providers` kompatibel-OpenAI; model lokal boleh bila owner menyetujui + lewat adapter. **Tidak dilonggarkan (keputusan owner 2026-12-01).**
- P4 §3: output AI `AiResult` (confidence + evidence + model + prompt_version); tanpa evidence → `needs_review`. **Tidak dilonggarkan.**
- Observasi ≠ kesimpulan (sisa Q4 bukan bukti selera; foto bukan bukti gizi/keracunan/fraud). **Tidak dilonggarkan.**

> Catatan: "Dibuang dari laporan adopsi" di §4.1 baris 38–42 hanya untuk kolom adaptasi laporan ini — bukan revisi AGENTS.md.

### 4.2 Studi per-layar: 17 route Civic-Connect → Meal QC

Sumber: `adopt/Civic-Connect/src/routes/AppRoutes.jsx` (17 route: 2 publik, 9 citizen, 6 admin) + audit 7 `frontend/*/src/App.tsx` + `docs/05-TRACEABILITY.md` (status per Fxx). Kolom "Tidak boleh dibawa" berlaku untuk semua baris (P1/P4 tetap): menilai orang, klaim gizi dari foto, PII (nama/NIK/siswa), import verbatim Firebase/Firestore/`onSnapshot`, webhook tanpa HMAC.

| Route | Komponen UI | State/logika | Endpoint Meal QC target + Fxx + status | Tidak boleh dibawa |
|---|---|---|---|---|
| `/` HomePage (publik) | Button, Footer, Navbar | `useAuth` (cek login) | Publik MBG — hero statistik SPPG, cara kerja, peta rute | Klaim gizi; angka tanpa sumber |
| `/auth` AuthPage | Card, Input, Label, Button | `useState`/`useEffect`, `navigate`, toast error inline | Auth 7 peran (`X-Api-Key`) + passkey F43 **FLAG** | PII; simulasi passkey dilabeli |
| `/dashboard` DashboardPage | Card, Badge, Skeleton, CitizenOnboarding, CommunityFeed, ConnectionErrorBanner | `onSnapshot` (list laporan), `fetch` | Sekolah SC01: menu F05 **PARTIAL**, sisa, kiriman F16 **BUILD** | `onSnapshot` verbatim → ganti polling/SSE Meal QC |
| `/report` ReportPage | PageHeader, Card, AITriageCard, VoiceRecorder, ComplaintLocationMap, DepartmentCrest/CategoryAvatar | triage AI (23 ref), OCR suggestion, jurisdiction check, `saveOfflineComplaint` (offlineQueue) | F01 foto verdict **PARTIAL** (`POST /v1/qc/photos`), F03 voice log **DONE** (`POST /v1/kitchen-logs/voice`), F03 FR-2 TTS, F22 **BUILD**, F23 antrean **PARTIAL** | Triage bukan vonis; OCR opsional (gagal tak blokir lapor) |
| `/my-reports` MyReportsPage | PageHeader, Badge, EmptyState, ComplaintCardSkeleton, DepartmentCrest | `onSnapshot` list, filter | SC02 riwayat laporan + F08 triase **PARTIAL** (`POST .../signals`) | PII pelapor lain |
| `/complaint-confirmation` ComplaintConfirmationPage | PageHeader, Card, Button | `navigate`, `useEffect` baca laporan terakhir | Konfirmasi ID batch + track | Screenshot tak terbukti |
| `/report/:id` + `/complaints/:id` ComplaintDetailsPage | Badge, Card, SlaBadge/SlaCountdown, ComplaintAudioPlayer, VoiceRecorder, ResolutionProofSlider + `BeforeAfterComparisonSlider`, EvidenceTombstone, ComplaintLocationMap, ResolutionChatDrawer, PrintableGrievanceReceipt, MilestoneCelebrationBanner, SafeMarkdown | `onSnapshot` (3x), `useState` 25x, toast | Detail insiden: F28 verifikasi rantai **BUILD** (`GET .../audit`), F29 eskalasi **PARTIAL**, F08 follow-up | Foto ≠ bukti keracunan/fraud; bukti terhapus → Tombstone |
| `/notifications` NotificationsPage | PageHeader, NotificationCenter | `onSnapshot` realtime notif | `GET /v1/notifications` (Meal QC) | Realtime ≠ push tanpa opt-in |
| `/profile` ProfilePage | PageHeader, UserAvatar, BadgesShowcaseCard, CivicChampionLeaderboardCard, Input, Separator | `useState` 15x, toast | Profil tanpa PII + gamifikasi F31 **FLAG** (Labs) | Skor kru = vonis; leaderboard ≠ target nilai |
| `/help` HelpPage | Card, Search | filter FAQ statis | FAQ F02 SOP/halal **PARTIAL** (teks statis, korpus D3 belum ada) | Jawaban SOP dari model tanpa korpus |
| `/admin/dashboard` AdminDashboardPage | PageHeader, BulkActionsToolbar, DepartmentWorkloadMonitor, SlaBadge, Badge | `onSnapshot`, `fetch` | Owner O01–O03 + F17 **PARTIAL** + F29 **PARTIAL** | CSAT skor departemen = vonis |
| `/admin/reports` AdminReportsPage | PageHeader, Badge, Card, BulkActionsToolbar, DepartmentCsatWidget, SlaEscalationBanner | Select 108x, export CSV 16x, download | Triase bulk + CSV: F08 **PARTIAL**, A01/A02 F27 **BUILD** (`POST /v1/inspection`), F28 | Bulk tanpa ack; CSV tanpa audit log |
| `/admin/reports/:id` AdminComplaintDetailsPage | Badge, Card, ComplaintAuditTimeline, SlaBadge/SlaCountdown, ResolutionTemplateSelector, ResolutionChatDrawer, ResolutionProofSlider, EvidenceTombstone | `onSnapshot`, `fetch`, `useState` 46x | A01/A02: F27 **BUILD**, F28 **BUILD**, F05 menu **PARTIAL** | Template tanpa evidence → needs_review |
| `/admin/notifications` AdminNotificationsPage | PageHeader, Card | `onSnapshot` notif admin | Notif admin + F29 ack | Sama baris notif |
| `/admin/broadcasts` AdminBroadcastPage | PageHeader, Input, Label, EmergencyAlertBannerView | `useState` 15x, toast | Broadcast ke sekolah: F14 rute **BUILD** + F06 coldchain **PARTIAL** (ambang D12 belum diputuskan) | Broadcast berisi angka suhu pasti tanpa D12 |
| `/admin/settings` AdminSettingsPage | PageHeader, Input, Label, Button, Separator | `useState` | Pengaturan provider registry (`GET /v1/providers`, F10 **PARTIAL**) | Secret nilai key di UI; hanya nama env |
| `*` NotFoundPage | Button | — | — (404 generik) | — |

Tidak ada padanan di Civic-Connect: sopir (F14/F16) dan medis (F36 portal flag) — tidak dipaksakan.

### 4.3 Gap UI existing (audit 7 App.tsx + shared)

Nol di semua SPA: timeline before/after, notifikasi realtime (hanya polling), profil/gamifikasi, help FAQ, broadcast, bulk triase+CSV. UI tambahan (§6) menutup ini sebagai mockup.

## 5. Open question

- `D12` ambang suhu — broadcast ke sekolah tetap tanpa angka pasti (pakai label "ambang belum diputuskan").
- `D3` korpus SOP — FAQ F02 tetap teks statis.
- `Q-F11-3` URL CCTV — tile D05 tetap placeholder.

## 6. UI tambahan (`frontend/civic-adopt/`, port 3925)

Mockup Meal QC dari pola Civic-Connect (hi-fi berwarna + lo-fi), 7 layar. Menutup gap nol-di-semua-SPA (§4.3): timeline before/after, notifikasi realtime (SPA existing hanya polling, sopir `setInterval` 30 dtk), profil/gamifikasi, help FAQ, broadcast, bulk triase + CSV.

| # | Layar mockup | Pola Civic yang dicontoh | Menutup gap |
|---|---|---|---|
| 1 | Public hero MBG (statistik SPPG, cara kerja, peta rute F14) | `HomePage` (Button, Footer) | — (publik baru) |
| 2 | Auth 7 peran + passkey (F43) + error inline | `AuthPage` (Card, Input, Label) | — |
| 3 | Sekolah dashboard (menu F05, sisa, pantangan F24, kiriman F16) + tab Overview/Map | `DashboardPage` (Card, Badge, Skeleton, CitizenOnboarding, CommunityFeed) | — |
| 4 | Form lapor foto+voice+GPS+offline (F01+F03+F22+F23) + AI triage + cek duplikat | `ReportPage` (AITriageCard, VoiceRecorder, LocationMap, jurisdiction badge, offlineQueue) | — |
| 5 | Konfirmasi ID batch + track | `ComplaintConfirmationPage` (PageHeader, Card) | — |
| 6 | Detail timeline before/after + accept/dispute + cetak | `ComplaintDetailsPage` (SlaBadge, ResolutionProofSlider → BeforeAfterComparisonSlider, EvidenceTombstone, PrintableGrievanceReceipt, ResolutionChatDrawer) | **timeline before/after** (nol di semua SPA) |
| 7 | Admin triase + bulk + CSV + broadcast + settings | `AdminReportsPage` (BulkActionsToolbar, Select, export CSV) + `AdminBroadcastPage` + `AdminSettingsPage` | **bulk triase + CSV, broadcast, notif realtime, profil/gamifikasi, help FAQ** (nol di semua SPA) |

## 7. Next step

- Putuskan apakah mockup `frontend/civic-adopt/` (port 3925) dipindah ke SPA production (`frontend/sekolah|dapur|owner`) sebagai pola UI atau tetap mockup.
- Owner konfirmasi rebuild wireframe Civic-Connect versi lama (§7 Yang dilewati).
- Tunggu D12 (ambang suhu) sebelum broadcast berisi angka suhu.

## 8. Yang dilewati

- Rebuild Civic-Connect wireframe ke format v2 (masih versi lama vertikal) — ditunda sampai owner konfirmasi.
- Integrasi nyata ke `frontend/sekolah|dapur|owner` (mockup dulu, bukan code production).
- Verifikasi runtime browser untuk 15 repo selain yang di-screenshot.

## 9. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| F01 foto verdict + F22 waste + F23 offline — pola form lapor (`ReportPage`) | `test_api_f01`, `test_golden_f01.py::test_golden_accuracy_at_least_18_of_20`, `test_api_layar_backend.py::test_05_waste_requires_received`, `test_api_layar_backend.py::test_11_15_async_enqueued` | mockup meniru kontrak yang salah; laporan insiden tanpa evidence |
| F03 voice log + TTS (`ReportPage` VoiceRecorder) | `test_api_f03_voice`, `test_adapter_stt`, `test_voice_log`, `test_voice_tts` | log dapur tanpa transcript; konfirmasi 2 kalimat gagal |
| F05 menu + F08 triase + F17 agregat — pola admin/dashboard (`AdminDashboardPage`) | `test_ml_m4_menu`, `test_ml_m4_menu_at01`, `test_ml_m3_triage`, `test_o01_panel.py::test_o01_card_values_equal_waste_api` | keputusan owner tanpa steward; triase bulk tanpa ack |
| F29 eskalasi + notif (`AdminNotificationsPage`, `NotificationsPage`) | `test_controlroom_api`, `test_controlroom_eskalasi`, `test_notif.py::test_mark_read_and_list` | eskalasi dingin tanpa ack; notif tak terbaca |
| F06 coldchain + F14 rute + F16 batch (`AdminBroadcastPage`) | `test_ml_m7_coldchain`, `test_security`, `test_api_f14_f15_f19_f21.py::test_f14_*`, `test_api_layar_backend.py::test_04_20_batch_lifecycle` | peta rute/broadcast tanpa ambang suhu (D12) |
| F24 pantangan + F27 sidak + F28 audit (`DashboardPage`, `AdminComplaintDetailsPage`) | `test_api_layar_backend.py::test_08_pantangan_rejects_bad_ref`, `test_api_layar_backend.py::test_12_inspection_alasan_explicit`, `test_api_layar_backend.py::test_13_audit_chain_ok` | pantangan tanpa ref; audit chain putus tanpa terdeteksi |
| F31 gamifikasi/profil + F43 passkey + F02 FAQ (`ProfilePage`, `AuthPage`, `HelpPage`) | `test_passkey_lock_contract`, `test_ml_m2_rag` | leaderboard jadi vonis kru; FAQ menjawab SOP tanpa korpus (D3) |
