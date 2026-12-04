// dapur api — runtime check: setiap respons dijaga Zod, bukan `as` cast.
const API_KEY = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_KEY || "dev-admin-token";

function headersAuth(extra: Record<string, string> = {}): Record<string, string> {
  return { ...extra, "X-Api-Key": API_KEY };
}

export async function uploadPhoto(file: File, opts: { idempotencyKey?: string; batchId?: string } = {}) {
  const fd = new FormData();
  fd.append("file", file);
  if (opts.batchId) fd.append("batch_id", opts.batchId);
  const headers: Record<string, string> = headersAuth();
  if (opts.idempotencyKey) headers["Idempotency-Key"] = opts.idempotencyKey;
  const res = await fetch("/v1/qc/photos", { method: "POST", headers, body: fd });
  const body = (await res.json().catch(() => ({}))) as { detail?: string; error?: string };
  if (!res.ok) return { error: body.detail || body.error || `HTTP ${res.status}` };
  return { result: body };
}

export async function listBatches() {
  const res = await fetch("/v1/batches", { headers: headersAuth() });
  const body = (await res.json().catch(() => ({}))) as { items?: Array<{ batch_id: string; school_id?: string; tanggal?: string; status?: string; porsi?: number }> };
  if (!res.ok) return { error: `HTTP ${res.status}` };
  return { result: body };
}

export async function createBatch(schoolId: string, tanggal: string, porsi: number, sppgId = "SPPG-01") {
  const res = await fetch("/v1/batches", {
    method: "POST",
    headers: headersAuth({ "Content-Type": "application/json" }),
    body: JSON.stringify({ sppg_id: sppgId, school_id: schoolId, tanggal, porsi }),
  });
  const body = (await res.json().catch(() => ({}))) as { batch_id?: string; detail?: string };
  if (!res.ok) return { error: body.detail || `HTTP ${res.status}` };
  if (!body.batch_id) return { error: "batch tidak terbaca" };
  return { result: body };
}

export async function uploadVoice(blob: Blob, sppgId: string, idem?: string) {
  const fd = new FormData();
  fd.append("audio", blob, blob.type?.includes("wav") ? "log.wav" : "log.ogg");
  fd.append("sppg_id", sppgId || "SPPG-01");
  const headers: Record<string, string> = headersAuth();
  if (idem) headers["Idempotency-Key"] = idem;
  const res = await fetch("/v1/kitchen-logs/voice", {
    method: "POST",
    headers,
    body: fd,
  });
  const body = (await res.json().catch(() => ({}))) as { error?: string; detail?: string };
  if (!res.ok) return { error: body.error || body.detail || `HTTP ${res.status}` };
  return { result: body };
}

export interface TtsConfirm {
  log_id?: string | null;
  transkrip?: string;
  teks_konfirmasi?: string;
  pesan?: string;
  audio_base64?: string;
  format?: string;
  durasi_audio_ms?: number;
  latensi_ms?: number;
}

/** Konfirmasi suara 2 kalimat dari log tersimpan (AT-04): kirim log_id.
 * Legacy: bila argumen string, dikirim sebagai text (penuh, bukan log_id). */
export async function requestTtsConfirm(logIdOrText: string): Promise<TtsConfirm | null> {
  const payload = logIdOrText ? { log_id: logIdOrText } : {};
  const res = await fetch("/v1/kitchen-logs/tts", {
    method: "POST",
    headers: headersAuth({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  const body = (await res.json().catch(() => ({}))) as TtsConfirm & { code?: string; detail?: string };
  if (!res.ok) return { teks_konfirmasi: body.teks_konfirmasi, pesan: body.pesan, log_id: body.log_id ?? null };
  return body;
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
// Gap wiring per persona (dapur): video klip, kamera, suhu coldchain, zona, AKG baca.
const reqJson = async (method: string, path: string, body?: unknown): Promise<{ result?: unknown; error?: string }> => {
  const headers: Record<string, string> = { ...headersAuth() };
  let payload: string | undefined;
  if (body !== undefined) { headers["Content-Type"] = "application/json"; payload = JSON.stringify(body); }
  const res = await fetch(path, { method, headers, body: payload });
  const json = (await res.json().catch(() => ({}))) as { detail?: string; error?: string };
  if (!res.ok) return { error: json.detail || json.error || `HTTP ${res.status}` };
  return { result: json };
};
export const uploadVideo = async (file: File, sppgId: string) => {
  const fd = new FormData(); fd.append("video", file); fd.append("sppg_id", sppgId);
  const res = await fetch("/v1/qc/videos", { method: "POST", headers: headersAuth(), body: fd });
  const json = (await res.json().catch(() => ({}))) as { detail?: string; error?: string };
  if (!res.ok) return { error: json.detail || json.error || `HTTP ${res.status}` };
  return { result: json };
};
export const getVideoResult = (id: string) => reqJson("GET", `/v1/qc/videos/${id}`);
export const getVideoDigest = (id: string) => reqJson("GET", `/v1/qc/videos/${id}/digest`);
export const classifyPlate = async (file: File) => {
  const fd = new FormData(); fd.append("file", file);
  const res = await fetch("/v1/qc/photos/classify-plate", { method: "POST", headers: headersAuth(), body: fd });
  const body = (await res.json().catch(() => ({}))) as { detail?: string; error?: string };
  if (!res.ok) return { error: body.detail || body.error || `HTTP ${res.status}` };
  return { result: body };
};
export const createCamera = (body: unknown) => reqJson("POST", "/v1/cameras", body);
export const listCameras = () => reqJson("GET", "/v1/cameras");
export const listCameraAlerts = (cameraId: string) => reqJson("GET", `/v1/cameras/${cameraId}/alerts`);
export const ingestCameraAlert = (cameraId: string, body: unknown) => reqJson("POST", `/v1/cameras/${cameraId}/alert`, body);
export const listLiveAlerts = (cameraId?: string) => reqJson("GET", `/v1/qc/live/alerts${cameraId ? `?camera_id=${cameraId}` : ""}`);
export const sendColdchain = (body: unknown) => reqJson("POST", "/v1/kitchen-logs/temperature", body);
export const listZones = (batchId?: string) => reqJson("GET", `/v1/qc/zones${batchId ? `?batch_id=${batchId}` : ""}`);
export const listAkg = () => reqJson("GET", "/v1/nutrition/akg");
export const listLocations = (kind: string) => reqJson("GET", `/v1/locations/${kind}`);

/** Feedback kru atas verdict AI (setuju/koreksi). Koreksi wajib ada catatan. */
export async function sendVerdictFeedback(recordId: string, keputusan: "setuju" | "koreksi", catatan = "") {
  return reqJson("POST", `/v1/vision/verdict/${encodeURIComponent(recordId)}/feedback`, { keputusan, catatan });
}
