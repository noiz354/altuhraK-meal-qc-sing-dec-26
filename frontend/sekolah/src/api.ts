import { useEffect, useState } from "react";

const API_KEY = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_KEY || "dev-admin-token";

async function req(
  method: string,
  path: string,
  body?: unknown,
  opts?: unknown,
): Promise<{ result?: unknown; error?: string }> {
  // body = JSON; opts {form, headers} — pola ConfirmSheet sopir (FormData foto).
  // Kompatibel lama: opts tanpa form/headers dianggap extraHeaders langsung.
  const o = (opts && typeof opts === "object" && ("form" in (opts as object) || "headers" in (opts as object)))
    ? (opts as { form?: FormData; headers?: Record<string, string> })
    : { headers: (opts as Record<string, string> | undefined) };
  const headers: Record<string, string> = { ...o.headers, "X-Api-Key": API_KEY };
  let payload: string | FormData | undefined;
  if (o.form) { payload = o.form; }
  else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }
  const res = await fetch(path, { method, headers, body: payload });
  const json = (await res.json().catch(() => ({}))) as { detail?: string; error?: string };
  if (!res.ok) return { error: json.detail || json.error || `HTTP ${res.status}` };
  return { result: json };
}

export const transition = (batchId: string, to: string, jumlah: number | null, idem: string) =>
  req("POST", `/v1/batches/${batchId}/transitions`, { to, jumlah: jumlah ?? null, idempotency_key: idem }, { "Idempotency-Key": idem });

export const putWaste = (batchId: string, waste: Record<string, number>) =>
  req("PUT", `/v1/batches/${batchId}/waste`, waste);

export const getWaste = (batchId: string) => req("GET", `/v1/batches/${batchId}/waste`);

export const listBatches = () => req("GET", "/v1/batches");

export const uploadEvidence = (batchId: string, kind: string, blob: Blob, idem: string) => {
  const form = new FormData();
  form.append("kind", kind);
  form.append("file", blob, (blob as File).name || `${kind}.jpg`);
  return req("POST", `/v1/batches/${batchId}/evidence`, undefined,
    { form, headers: { "Idempotency-Key": idem } });
};

export const listSchools = (q?: string, sppgId?: string) => {
  const p = new URLSearchParams();
  if (q && q.trim()) p.set("q", q.trim());
  if (sppgId) p.set("sppg_id", sppgId);
  const qs = p.toString();
  return req("GET", `/v1/schools${qs ? `?${qs}` : ""}`);
};

export const getSchool = (schoolId: string) =>
  req("GET", `/v1/schools/${encodeURIComponent(schoolId)}`);

export const createSchool = (nama: string, sppgId: string, kuota: number) =>
  req("POST", "/v1/schools", { nama, sppg_id: sppgId, kuota_porsi_per_hari: kuota });

export const listBahan = (q?: string) => {
  const qs = q && q.trim() ? `?q=${encodeURIComponent(q.trim())}` : "";
  return req("GET", `/v1/bahan${qs}`);
};

export const priceBenchmark = (bahanKode: string) =>
  req("GET", `/v1/prices/benchmark?bahan_kode=${encodeURIComponent(bahanKode)}`);

export const createPriceCheck = (body: { bahan_kode: string; harga_per_satuan: number; pemasok_teks?: string; evidence_id?: string }, idem: string) =>
  req("POST", "/v1/price-checks", body, { headers: { "Idempotency-Key": idem } });

export const createDeviceLink = (schoolId: string) =>
  req("POST", "/v1/devices/link", { school_id: schoolId });

export const redeemDeviceLink = (code: string) =>
  req("GET", `/v1/devices/link/${encodeURIComponent(code)}`);

export const createPantangan = (siswaRef: string, kategori: string) =>
  req("POST", "/v1/pantangan", { siswa_ref: siswaRef, kategori });

export const verifyOnboarding = (schoolId: string, slots: boolean[]) =>
  req("POST", "/v1/onboarding/schools", { school_id: schoolId, slots });

export const listSignals = (batchId: string) => req("GET", `/v1/batches/${batchId}/signals`);

export const createSignal = (batchId: string, source: string, text: string) =>
  req("POST", `/v1/batches/${batchId}/signals`, { source, text });

export const askCopilot = (question: string, sppgId?: string) =>
  req("POST", "/v1/copilot/ask", { question, sppg_id: sppgId });
// Gap wiring per persona (sekolah): baca saja milik sekolah. Sekolah TIDAK dapat invoice/menu/rute/batch.
export const getBatch = (batchId: string) => req("GET", `/v1/batches/${batchId}`);
export const listSiswaAlerts = (siswaId: string, schoolId?: string) =>
  req("GET", `/v1/siswa/alerts?siswa_id=${encodeURIComponent(siswaId)}${schoolId ? `&school_id=${encodeURIComponent(schoolId)}` : ""}`);
