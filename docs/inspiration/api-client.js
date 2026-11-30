/* Meal QC — klien API nyata untuk prototipe.
 *
 * Prototipe di folder ini statis (tanpa build). Modul ini menambahkan jalur nyata
 * ke `POST /v1/qc/photos` dan `POST /v1/kitchen-logs/voice`, dengan fallback ke
 * simulasi bila API tidak tersedia — supaya demo tetap jalan tanpa server.
 *
 * Konfigurasi (localStorage, diisi dari panel "Sambungkan API"):
 *   mealqc.apiBase  default http://localhost:8000
 *   mealqc.apiKey   default "" (wajib diisi; jangan disimpan di repo)
 *
 * Tidak ada framework. Semua lewat fetch.
 */
(function () {
  "use strict";

  const DEFAULT_BASE = "http://localhost:8000";

  function cfg(key, fallback) {
    try {
      const v = localStorage.getItem("mealqc." + key);
      return v === null || v === "" ? fallback : v;
    } catch (_) {
      return fallback;
    }
  }

  function setCfg(key, value) {
    try {
      if (value) localStorage.setItem("mealqc." + key, value);
      else localStorage.removeItem("mealqc." + key);
    } catch (_) { /* mode privat: abaikan */ }
  }

  function apiBase() { return cfg("apiBase", DEFAULT_BASE).replace(/\/+$/, ""); }
  function apiKey() { return cfg("apiKey", ""); }
  function isConfigured() { return apiKey().length > 0; }

  /** Ambil pesan error dari body, mendukung dua bentuk yang hidup di API ini:
   *  {"detail": "..."} (baru) dan {"error": "..."} (legacy, kitchen-logs). */
  async function errorMessage(res) {
    let body = null;
    try { body = await res.json(); } catch (_) { /* bukan JSON */ }
    if (body && typeof body === "object") {
      const msg = body.detail || body.error || body.message;
      if (msg) return String(msg);
    }
    return "http_" + res.status;
  }

  async function postMultipart(path, formData, { timeoutMs = 40000 } = {}) {
    if (!isConfigured()) throw new Error("api_key_kosong");
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(apiBase() + path, {
        method: "POST",
        headers: { "X-Api-Key": apiKey() },
        body: formData,
        signal: ctrl.signal,
      });
      if (!res.ok) throw new Error(await errorMessage(res));
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  /** F01 — foto ompreng → verdict + confidence + evidence + gate. */
  function postPhoto(file) {
    const fd = new FormData();
    fd.append("file", file, file.name || "ompreng.jpg");
    return postMultipart("/v1/qc/photos", fd);
  }

  /** F03 — voice note → transkrip + field terstruktur. */
  function postVoice(blob, sppgId) {
    const fd = new FormData();
    fd.append("audio", blob, "log.wav");
    fd.append("sppg_id", sppgId || "SPPG-001");
    return postMultipart("/v1/kitchen-logs/voice", fd, { timeoutMs: 60000 });
  }

  /** Status nyata per zona dapur 3D (Q-k3d-1): GET /v1/qc/zones.
   *  Melempar bila API tak terjangkau; pemanggil wajib fallback ke simulasi. */
  async function getZones(batchId) {
    if (!isConfigured()) throw new Error("api_key_kosong");
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    try {
      const qs = batchId ? `?batch_id=${encodeURIComponent(batchId)}` : "";
      const res = await fetch(apiBase() + "/v1/qc/zones" + qs, {
        headers: { "X-Api-Key": apiKey() },
        signal: ctrl.signal,
      });
      if (!res.ok) throw new Error(await errorMessage(res));
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  /** Cek server hidup tanpa menyentuh model (murah). */
  async function ping() {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4000);
    try {
      const res = await fetch(apiBase() + "/openapi.json", { signal: ctrl.signal });
      return res.ok;
    } catch (_) {
      return false;
    } finally {
      clearTimeout(timer);
    }
  }

  window.MealQC = { postPhoto, postVoice, getZones, ping, isConfigured, apiBase, apiKey, setCfg };
})();
