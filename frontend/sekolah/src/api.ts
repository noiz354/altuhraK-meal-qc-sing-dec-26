import { useEffect, useState } from "react";

const API_KEY = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_KEY || "dev-admin-token";

async function req(
  method: string,
  path: string,
  body?: unknown,
  extraHeaders: Record<string, string> = {},
): Promise<{ result?: unknown; error?: string }> {
  const headers: Record<string, string> = { ...extraHeaders, "X-Api-Key": API_KEY };
  let payload: string | undefined;
  if (body !== undefined) {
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

export const createSchool = (nama: string, sppgId: string, kuota: number) =>
  req("POST", "/v1/schools", { nama, sppg_id: sppgId, kuota_porsi_per_hari: kuota });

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
