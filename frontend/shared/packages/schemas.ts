// Shared Zod v4 runtime schemas — semua respons API + bentuk data inti Meal QC.
// Setiap fetch di api.js WAJIB safeParse lewat schema ini sebelum setState.
// P4: tanpa evidence → needs_review ter-mask (bukan silent-swallow, tampil fallback).
import { z } from "zod";

export const ApiResponseSchema = z.object({
  result: z.unknown().optional(),
  error: z.string().optional(),
});
export type ApiResponse = z.infer<typeof ApiResponseSchema>;

export const BatchSchema = z.object({
  batch_id: z.string(),
  school_id: z.string().optional(),
  porsi: z.number().optional(),
  status: z.enum(["dikirim", "diterima", "dihitung", "dibalikkan", "tidak_diterima"]).optional(),
  tanggal: z.string().optional(),
  jumlah_diterima: z.number().nullable().optional(),
  jumlah_dibalikin: z.number().nullable().optional(),
});
export type Batch = z.infer<typeof BatchSchema>;

export const BatchListSchema = z.object({
  items: z.array(BatchSchema).default([]),
});
export type BatchList = z.infer<typeof BatchListSchema>;

export const WasteSchema = z.object({
  Q1: z.number().nullable().optional(),
  Q2: z.number().nullable().optional(),
  Q3: z.number().nullable().optional(),
  Q4: z.number().nullable().optional(),
  total_persen: z.number().optional(),
});
export type Waste = z.infer<typeof WasteSchema>;

export const VerdictSchema = z.object({
  // needs_review: gate AI tanpa bukti / model belum dikonfigurasi (backend AiResult.gate). Bukan gagal kirim.
  verdict: z.enum(["PASS", "WARN", "FAIL", "retake", "needs_review"]),
  gate: z.string().optional(),
  confidence: z.number().check(z.gte(0), z.lte(1)),
  evidence: z.array(z.string()).default([]),
  model: z.string().optional(),
  prompt_version: z.string().optional(),
  reasons: z.array(z.string()).optional(),
});
export type Verdict = z.infer<typeof VerdictSchema>;

export const SignalSchema = z.object({
  signal_id: z.string().optional(),
  id: z.string().optional(),
  source: z.string().optional(),
  text: z.string().optional(),
  batch_id: z.string().optional(),
  urgency: z.string().optional(),
  created_at: z.string().optional(),
});
export type Signal = z.infer<typeof SignalSchema>;

export const AuditSchema = z.object({
  chain_ok: z.boolean().optional(),
  rows: z.array(z.record(z.string(), z.unknown())).default([]),
});
export type Audit = z.infer<typeof AuditSchema>;

export const Waste = WasteSchema;

export const ProviderSchema = z.object({
  id: z.number().optional(),
  name: z.string(),
  kind: z.string(),
  base_url: z.string().optional(),
  api_key_env: z.string().optional(),
  models: z.record(z.string(), z.unknown()).default({}),
  is_default: z.boolean().default(false),
  enabled: z.boolean().default(true),
});
export type Provider = z.infer<typeof ProviderSchema>;

export const ProvidersListSchema = z.object({
  items: z.array(ProviderSchema).default([]),
  google_base_url: z.string().optional(),
  google_preset_models: z.record(z.string(), z.unknown()).optional(),
});

export function parseBatchList(data: unknown): BatchList {
  const parsed = BatchListSchema.safeParse(data ?? {});
  if (parsed.success) return parsed.data;
  return { items: [] };
}

export function parseVerdict(data: unknown): Verdict | null {
  const parsed = VerdictSchema.safeParse(data);
  if (parsed.success) return parsed.data;
  const fallback = VerdictSchema.safeParse({
    verdict: "retake",
    confidence: 0,
    evidence: ["Runtime check gagal — perlu review manual (P4)"],
    model: "unknown",
    prompt_version: "runtime-check",
  });
  return fallback.success ? fallback.data : null;
}
