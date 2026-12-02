// Validasi + pesan + format untuk seksi Keputusan waste (tanpa dependensi baru).
// Tanpa zod: 3 field, validasi manual (hindari jebakan errorMap zod v3 vs v4).
import type { ApiError } from "./api.ts";

export const JENIS = ["revisi_menu", "pertahankan_menu", "perlu_data_tambahan"] as const;
export type Jenis = (typeof JENIS)[number];

export const JENIS_LABEL: Record<Jenis, string> = {
  revisi_menu: "Revisi menu",
  pertahankan_menu: "Pertahankan menu",
  perlu_data_tambahan: "Perlu data tambahan",
};

// Input "a, b, c" -> array tanpa item kosong.
export function parseEvidenceInput(text: string): string[] {
  return text.split(",").map((s) => s.trim()).filter(Boolean);
}

const evidenceItemOk = (v: string, batchId: string): boolean =>
  v === batchId || (v.startsWith("waste:") && v.length > "waste:".length);

export function validateDecision(batchId: string, jenis: string, evidenceText: string): {
  ok: boolean; fieldErrors: Record<string, string>; evidence: string[];
} {
  const fieldErrors: Record<string, string> = {};
  if (!(JENIS as readonly string[]).includes(jenis)) fieldErrors.jenis = "Pilih jenis keputusan";
  const evidence = parseEvidenceInput(evidenceText);
  if (evidence.length > 20) {
    fieldErrors.evidence = "Maksimal 20 evidence";
  } else {
    const bad = evidence.find((v) => !evidenceItemOk(v, batchId));
    if (bad) fieldErrors.evidence = `Evidence "${bad}" harus "${batchId}" atau diawali "waste:"`;
  }
  return { ok: Object.keys(fieldErrors).length === 0, fieldErrors, evidence };
}

// Backend konsisten: {"detail": "<kode_string>"} (FastAPI HTTPException detail).
// ApiError.message = code, ApiError.status = HTTP status.
const MESSAGES: Record<string, string> = {
  forbidden_role: "Role Anda tidak punya izin mencatat keputusan.",
  waste_belum_dicatat: "Data waste batch ini belum dicatat. Catat waste terlebih dahulu.",
  evidence_tidak_milik_batch: "Evidence tidak termasuk dalam batch ini.",
  keputusan_sudah_ada: "Jenis keputusan ini sudah tercatat untuk batch ini.",
  not_found: "Batch tidak ditemukan — kemungkinan DB dev baru di-reset. Pilih batch lain atau jalankan seed ulang.",
  db_unavailable: "Database tidak dapat dijangkau. Periksa koneksi lalu coba lagi.",
  data_not_available: "Data belum bisa ditampilkan. Coba lagi.",
  invalid_api_key: "Kunci API tidak valid. Periksa konfigurasi.",
};

export function toUserMessage(e: unknown): string {
  if (e && typeof e === "object" && "code" in e && "status" in e) {
    const { code, status } = e as ApiError;
    return MESSAGES[code] ?? `Permintaan gagal (${status}). Coba lagi.`;
  }
  return "Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.";
}

// ISO UTC backend -> WIB owner.
export const formatWaktuWIB = (iso: string): string => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short" });
};
