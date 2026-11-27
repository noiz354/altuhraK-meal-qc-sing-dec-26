# 07 — Pattern Selection (Workflow step 7)

Referensi: `references/interaction-pattern-selection.md` — hipotesis, trade-off, disconfirm.

| Keputusan | Alternatif dipertimbangkan | Trade-off | Evidence | Disconfirm jika |
|---|---|---|---|---|
| Q1–Q4 sebagai kartu 2×2, bukan select | Select native | Select butuh 2 tap, tidak scan banding; kartu memindai sisa sekilas | `00-MASTER.md: pemilih 2×2 §6.11` | density perlu <4 item — tidak relevan |
| Triase 2-tap tutup | Swipe/hold | Swipe tidak temukan keyboard; hold tidak jelas | Aksesibilitas + audit trail | 1-tap dengan undo — ditolak (irreversible tanpa jejak) |
| Keputusan via panel, bukan redirect | Halaman penuh | Halaman penuh kehilangan konteks batch | `task-flows-and-state-models.md` recovery | Jika deep-link harus shareable — atasi via hash re-entry (sudah) |
| Tabel nota `overflow-x:auto`, bukan ubah kolom | Kolom ditumpuk | Tumpuk merusak scoping angka vs qty | `interface-contracts` reflow | Jika 120 kolom — tidak di scope |
| Status tidak hanya warna | Warna saja | Gagal buta warna | `00-MASTER.md` kontras D/W | Kontras turun <4.5:1 |
| Advisory selalu terlihat, bukan tooltip | Tooltip hover | Tooltip hilang saat cetak/akses | A4 | — |
