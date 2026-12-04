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

export const listBatches = () => req("GET", "/v1/batches");
export const transition = (batchId: string, to: string, idem: string) =>
  req("POST", `/v1/batches/${batchId}/transitions`, { to, jumlah: null, idempotency_key: idem }, { "Idempotency-Key": idem });
export const getBatch = (batchId: string) => req("GET", `/v1/batches/${batchId}`);
// Gap wiring per persona (sopir): rute plan, jadwal, bukti, sinyal (hanya di .js; diselaraskan ke .ts).
export const getRoutePlan = (sppgId: string, tanggal: string, mode: string) =>
  req("GET", `/v1/routes/${encodeURIComponent(sppgId)}/plan?tanggal=${encodeURIComponent(tanggal)}&mode=${mode}`);
export const createSignal = (batchId: string, text: string, urgency?: string) =>
  req("POST", `/v1/batches/${batchId}/signals`, { source: "sopir", text, urgency: urgency ?? "medium" });
export const listSchedules = (sppgId: string, from: string, to: string) =>
  req("GET", `/v1/schedules/${encodeURIComponent(sppgId)}?date_from=${from}&date_to=${to}`);
export const listLocations = (kind: string) => req("GET", `/v1/locations/${kind}`);
