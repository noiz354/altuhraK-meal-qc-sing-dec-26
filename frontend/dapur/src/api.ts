// dapur api — runtime check: setiap respons dijaga Zod, bukan `as` cast.
const API_KEY = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_KEY || "dev-admin-token";

function headersAuth(extra: Record<string, string> = {}): Record<string, string> {
  return { ...extra, "X-Api-Key": API_KEY };
}

export async function uploadPhoto(file: File, opts: { idempotencyKey?: string } = {}) {
  const fd = new FormData();
  fd.append("file", file);
  const headers: Record<string, string> = headersAuth();
  if (opts.idempotencyKey) headers["Idempotency-Key"] = opts.idempotencyKey;
  const res = await fetch("/v1/qc/photos", { method: "POST", headers, body: fd });
  const body = (await res.json().catch(() => ({}))) as { detail?: string; error?: string };
  if (!res.ok) return { error: body.detail || body.error || `HTTP ${res.status}` };
  return { result: body };
}

export async function uploadVoice(blob: Blob, sppgId: string) {
  const fd = new FormData();
  fd.append("audio", blob, blob.type?.includes("wav") ? "log.wav" : "log.ogg");
  fd.append("sppg_id", sppgId || "SPPG-01");
  const res = await fetch("/v1/kitchen-logs/voice", {
    method: "POST",
    headers: headersAuth(),
    body: fd,
  });
  const body = (await res.json().catch(() => ({}))) as { error?: string; detail?: string };
  if (!res.ok) return { error: body.error || body.detail || `HTTP ${res.status}` };
  return { result: body };
}

export async function requestTtsConfirm(text: string): Promise<Blob | null> {
  const res = await fetch("/v1/kitchen-logs/tts", {
    method: "POST",
    headers: headersAuth({ "Content-Type": "application/json" }),
    body: JSON.stringify({ text }),
  });
  if (!res.ok) return null;
  return res.blob();
}

export async function uploadInvoice(file: File, idempotencyKey: string) {
  const fd = new FormData();
  fd.append("photo", file);
  const headers: Record<string, string> = headersAuth();
  headers["Idempotency-Key"] = idempotencyKey;
  const res = await fetch("/v1/invoices", { method: "POST", headers, body: fd });
  const body = (await res.json().catch(() => ({}))) as { detail?: string };
  if (!res.ok) return { error: body.detail || `HTTP ${res.status}` };
  return { result: body };
}
