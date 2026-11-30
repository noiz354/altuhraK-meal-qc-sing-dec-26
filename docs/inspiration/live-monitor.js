/* Tile CCTV dapur (AT-07 Slice 2/3 + alert manual) — Labs, flag live_monitor.
   Snapshot JPEG T1 (bukan HLS/WebRTC), label tetap "Pemantauan — bukan
   bukti QC", tanpa penilaian orang: hanya field whitelist dari API.
   Alert manual pengawas (textarea -> POST /v1/qc/live/alerts): teks bebas,
   tanpa skor orang. Dimuat lazy dari app.js: 0 byte bila flag OFF /
   panel tidak dibuka. Tanpa akses perangkat, tanpa IndexedDB. */
const REFRESH_S = 10;
const STALE_AFTER_S = 30;
const OFFLINE_AFTER_FAILS = 3;
export const LABEL = "Pemantauan — bukan bukti QC";

export function tileState(s) {
  // s: { lastOkAt (ms), fails, status, retryAfterS, nowMs }
  if (!s.lastOkAt) {
    if (s.fails >= OFFLINE_AFTER_FAILS) return "offline";
    return "memuat";
  }
  if (typeof s.status === "number") {
    if (s.status === 503 && s.code === "camera_busy") return "sibuk";
    if (s.status === 415) return "tidak_valid";
    if (s.status === 503) return "tidak_tersedia";
    if (s.fails >= OFFLINE_AFTER_FAILS) return "offline";
  }
  return s.nowMs - s.lastOkAt > STALE_AFTER_S * 1000 ? "usang" : "live";
}

export function ageText(nowMs, lastOkAt) {
  if (!lastOkAt) return "belum pernah terlihat";
  const n = Math.max(0, Math.floor((nowMs - lastOkAt) / 1000));
  return `diterima ${n} dtk lalu`;
}

export function mountAlert(root, { cameraId, onClose }) {
  root.innerHTML = `<form class="live-alert" aria-label="Alert manual untuk ${cameraId}">
    <label>Alert manual pengawas — ${cameraId}
    <textarea name="teks" required maxlength="500" placeholder="Contoh: daging di sink air — SOP cuci daging"></textarea></label>
    <label>Catatan (opsional)
    <input name="catatan" maxlength="1000" placeholder="Waktu/jam kejadian"></label>
    <div class="live-alert-actions">
      <button type="submit" class="btn small">Kirim alert</button>
      <button type="button" class="btn ghost small" data-close>Cancel</button>
    </div>
    <p class="live-alert-status" role="status"></p></form>`;
  const form = root.querySelector("form");
  const statusEl = root.querySelector(".live-alert-status");
  form.querySelector("[data-close]").addEventListener("click", () => onClose && onClose());
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const teks = (fd.get("teks") || "").trim();
    if (!teks) return;
    try {
      const r = await fetch("/v1/qc/live/alerts", {
        method: "POST", headers: { "Content-Type": "application/json", "X-Api-Key": localStorage.getItem("mealqc.apiKey") || "" },
        body: JSON.stringify({ camera_id: cameraId, teks, catatan: fd.get("catatan") || null }),
      });
      if (r.ok) { statusEl.textContent = `Alert tersimpan (${new Date().toLocaleTimeString("id-ID")})`; form.reset(); }
      else { statusEl.textContent = "Gagal menyimpan alert. Coba lagi."; }
    } catch { statusEl.textContent = "Layanan sementara tidak tersedia, data frame belum bisa ditampilkan"; }
  });
  return () => { root.innerHTML = ""; };
}

export function mountTile(root, { cameraId }) {
  root.innerHTML = `<article class="live-tile">
    <div class="live-tile-head"><strong>${cameraId}</strong>
    <span class="live-label">${LABEL}</span></div>
    <div class="live-tile-body">
      <img alt="snapshot ${cameraId}" hidden>
      <p class="live-state" role="status">Memuat…</p>
    </div>
    <p class="live-age"></p>
    <div class="live-alert-slot"></div></article>`;
  const alertSlot = root.querySelector(".live-alert-slot");
  const showAlert = () => mountAlert(alertSlot, { cameraId, onClose: () => { alertSlot.innerHTML = ""; } });
  const btn = document.createElement("button");
  btn.className = "btn small ghost";
  btn.textContent = "Tandai pelanggaran";
  btn.addEventListener("click", showAlert);
  root.querySelector(".live-tile").append(btn);
  const img = root.querySelector("img");
  const stateEl = root.querySelector(".live-state");
  const ageEl = root.querySelector(".live-age");
  const s = { lastOkAt: 0, fails: 0, status: 0, code: "", nowMs: Date.now() };
  let closed = false, timer = null, retryTimer = null;

  const render = () => {
    const st = tileState(s);
    const showImg = st === "live" || st === "usang";
    img.hidden = !showImg;
    ageEl.textContent = s.lastOkAt ? ageText(s.nowMs, s.lastOkAt) : "";
    stateEl.textContent =
      st === "memuat" ? "Memuat…" :
      st === "live" ? (s.lastOkAt ? ageText(s.nowMs, s.lastOkAt) : "Live") :
      st === "usang" ? `Gambar lama (${Math.floor((s.nowMs - s.lastOkAt) / 1000)} dtk lalu)` :
      st === "sibuk" ? "Kamera sedang dipakai, mencoba lagi" :
      st === "tidak_valid" ? "Kamera mengirim data tidak valid" :
      st === "tidak_tersedia" ? "Layanan sementara tidak tersedia, data frame belum bisa ditampilkan" :
      st === "offline" ? (s.lastOkAt ? `Offline. Terakhir terlihat ${ageText(s.nowMs, s.lastOkAt)}`
                                   : "Offline. Belum pernah terlihat")
      : st;
  };

  async function poll() {
    if (closed) return;
    try {
      const r = await fetch(`/v1/qc/live/${encodeURIComponent(cameraId)}.jpg`,
                            { headers: { "X-Api-Key": localStorage.getItem("mealqc.apiKey") || "" } });
      if (r.ok) {
        const blob = await r.blob();
        img.src = URL.createObjectURL(blob);
        s.lastOkAt = Date.now(); s.fails = 0; s.status = 0; s.code = "";
      } else {
        let code = "";
        try { code = (await r.json()).detail || ""; } catch { code = ""; }
        s.status = r.status; s.code = code; s.fails += 1;
        if (r.status === 503 && code === "camera_busy") {
          const waitS = Number(r.headers.get("Retry-After") || "2");
          retryTimer = setTimeout(poll, Math.max(1, waitS) * 1000);
        }
      }
    } catch {
      s.fails += 1; s.status = 0; s.code = "";
    }
    s.nowMs = Date.now();
    render();
    if (closed) return;
    if (s.status === 503 && s.code === "camera_busy") return; // sudah dijadwal via Retry-After
    timer = setTimeout(poll, REFRESH_S * 1000);
  }

  poll();
  return () => { closed = true; clearTimeout(timer); clearTimeout(retryTimer); root.innerHTML = ""; };
}

export function mountGallery(root, { cameraId, from, to }) {
  root.innerHTML = `<section class="live-gallery">
    <div class="live-gallery-head"><strong>Galeri frame</strong>
    <span class="live-label">${LABEL}</span></div>
    <p class="live-state" role="status">Memuat…</p>
    <div class="live-gallery-grid"></div></section>`;
  const stateEl = root.querySelector(".live-state");
  const grid = root.querySelector(".live-gallery-grid");
  const show = async () => {
    const q = new URLSearchParams({ camera_id: cameraId, from, to });
    let r;
    try {
      r = await fetch(`/v1/qc/live/frames?${q}`,
                      { headers: { "X-Api-Key": localStorage.getItem("mealqc.apiKey") || "" } });
    } catch {
      stateEl.textContent = "Layanan sementara tidak tersedia, data frame belum bisa ditampilkan";
      return;
    }
    if (r.status === 503) {
      stateEl.textContent = "Layanan sementara tidak tersedia, data frame belum bisa ditampilkan";
      return;
    }
    const j = await r.json().catch(() => ({ items: [] }));
    const items = j.items || [];
    if (!items.length) {
      stateEl.textContent = "Tidak ada frame pada rentang ini";
      grid.innerHTML = "";
      return;
    }
    stateEl.textContent = "";
    grid.innerHTML = "";
    for (const it of items) {
      const fig = document.createElement("figure");
      const im = document.createElement("img");
      im.src = `/v1/qc/live/frames/${it.id}.jpg`;
      im.alt = `frame ${it.camera_id} ${it.captured_at}`;
      const cap = document.createElement("figcaption");
      cap.textContent = `${it.camera_id} · ${it.captured_at} · ${LABEL}`;
      fig.append(im, cap);
      grid.append(fig);
    }
  };
  show();
  return () => { root.innerHTML = ""; };
}
