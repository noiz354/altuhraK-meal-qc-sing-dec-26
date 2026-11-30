// Zod v4: import zod v4 compatible (zod/v4). Sudah pas 4.4.3 di adopt lockfiles, tetap kompatibel 4.x.
// Error messages modern: z.string({ error: "..." }) bukan z.string().min(4, "msg").
import { z } from "zod";

export const PinSchema = z.string({ error: "PIN minimal 4 digit" }).check(z.minLength(4));
export const BatchIdSchema = z.string({ error: "Pilih batch dulu" }).trim().check(z.minLength(1));
export const JumlahSchema = z.number({ error: "Jumlah minimal 0" }).int().check(z.gte(0));
export const KategoriPantanganSchema = z.enum(["non-halal", "alergi", "vegetarian"]);
export const SeveritySchema = z.enum(["CRITICAL", "WARNING", "INFO"]);
export const StrataSchema = z.enum(["rendah", "menengah", "tinggi"]);
export const ChecklistSchema = z.string().transform((s: string) =>
  s.split(",").map((x: string) => x.trim()).filter(Boolean).slice(0, 8),
);
export const WasteFormSchema = z.object({
  Q1: z.string().check(z.regex(/^\d*$/)).transform((s: string) => (s === "" ? null : Number(s))),
  Q2: z.string().check(z.regex(/^\d*$/)).transform((s: string) => (s === "" ? null : Number(s))),
  Q3: z.string().check(z.regex(/^\d*$/)).transform((s: string) => (s === "" ? null : Number(s))),
  Q4: z.string().check(z.regex(/^\d*$/)).transform((s: string) => (s === "" ? null : Number(s))),
});
export type WasteForm = z.infer<typeof WasteFormSchema>;
export const SettingValueSchema = z.record(z.string(), z.number());
export const InspectFormSchema = z.object({
  school_id: z.string().check(z.minLength(1)),
  strata: StrataSchema,
  checklist: ChecklistSchema,
});
