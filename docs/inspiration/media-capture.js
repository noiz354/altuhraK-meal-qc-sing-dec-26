/* Rekam audio (WAV 16 kHz) dan klip video 30 dtk — Labs, flag voice_note / incident_clip.
   Dimuat lazy dari app.js: 0 byte di perangkat yang tidak membuka panel ini.
   Tidak ada inferensi di sini (P1): hanya format + ukuran + simpan. */
const DB = "mealqc.media.v1";
const MAX_CLIP_MS = 30000;
const MAX_AUDIO_S = 120;

const $ = (s, r) => (r || document).querySelector(s);

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore("clips", { keyPath: "id", autoIncrement: true });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function putClip(record) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("clips", "readwrite");
    const req = tx.objectStore("clips").add(record);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function countClips() {
  const db = await openDb();
  return new Promise((resolve) => {
    const req = db.transaction("clips").objectStore("clips").count();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(0);
  });
}

/* 44-byte RIFF + PCM 16-bit mono. Diekspor agar bisa diperiksa tanpa mikrofon. */
export function wavBlob(samples, rate) {
  const buf = new ArrayBuffer(44 + samples.length * 2);
  const v = new DataView(buf);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, "RIFF"); v.setUint32(4, 36 + samples.length * 2, true); str(8, "WAVE");
  str(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true);
  v.setUint16(34, 16, true); str(36, "data"); v.setUint32(40, samples.length * 2, true);
  let o = 44;
  for (let i = 0; i < samples.length; i++, o += 2) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Blob([buf], { type: "audio/wav" });
}

function mmss(ms) {
  const s = Math.floor(ms / 1000);
  return `0:${String(s).padStart(2, "0")}`;
}

function kb(bytes) {
  return `${Math.round(bytes / 1024)} KB`;
}

function audioRecorder(root, { toast, onSaved, onClose }) {
  root.innerHTML = `
    <div class="media-bar">
      <span class="chip warn"><svg class="ic"><use href="#info"/></svg>Eksperimen · data simulasi</span>
      <span class="hint">Rekam laporan lisan (maks ${MAX_AUDIO_S} dtk). WAV 16 kHz mono, siap dikirim ke F03.</span>
      <button class="btn ghost small" data-close>Tutup</button>
    </div>
    <div class="media-body">
      <p class="media-timer" data-timer>0:00</p>
      <div class="media-actions">
        <button class="btn accent xl" data-rec>Mulai rekam</button>
        <button class="btn primary" data-save disabled>Simpan ke antrean</button>
      </div>
      <p class="inline-error" data-err hidden role="alert"></p>
      <p class="hint" data-state>Belum ada rekaman. Mikrofon hanya aktif saat menekan tombol.</p>
    </div>`;

  const err = $("[data-err]", root);
  const state = $("[data-state]", root);
  const timer = $("[data-timer]", root);
  const recBtn = $("[data-rec]", root);
  const saveBtn = $("[data-save]", root);
  let ctx = null, stream = null, node = null, chunks = [], startedAt = 0, tick = null, blob = null;

  const stopAll = () => {
    clearInterval(tick);
    if (node) { node.disconnect(); node = null; }
    if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
    if (ctx) { ctx.close().catch(() => {}); ctx = null; }
  };

  const fail = (msg) => {
    err.textContent = msg;
    err.hidden = false;
  };

  recBtn.addEventListener("click", async () => {
    if (recBtn.dataset.mode === "rec") {
      stopAll();
      recBtn.dataset.mode = "";
      recBtn.textContent = "Mulai rekam";
      const rate = 16000;
      blob = wavBlob(new Float32Array(chunks.reduce((a, c) => a.concat(Array.from(c)), [])), rate);
      chunks = [];
      saveBtn.disabled = false;
      state.textContent = `Rekaman siap · ${mmss(Date.now() - startedAt)} · ${kb(blob.size)}`;
      return;
    }
    err.hidden = true;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (e) {
      fail(e.name === "NotAllowedError"
        ? "Izin mikrofon ditolak. Rekaman tidak bisa dibuat di perangkat ini."
        : "Mikrofon tidak tersedia di perangkat ini. Pakai unggah foto/voice note dari HP petugas.");
      return;
    }
    ctx = new AudioContext({ sampleRate: 16000 });   // resampler native, tanpa pustaka
    const src = ctx.createMediaStreamSource(stream);
    // shortcut: ScriptProcessor deprecated tapi tidak butuh berkas worklet terpisah (file:// aman);
    // ganti ke AudioWorklet bila perlu bebas jank pada tablet lambat.
    node = ctx.createScriptProcessor(4096, 1, 1);
    chunks = [];
    node.onaudioprocess = (ev) => {
      chunks.push(new Float32Array(ev.inputBuffer.getChannelData(0)));
      if (Date.now() - startedAt > MAX_AUDIO_S * 1000) recBtn.click();
    };
    src.connect(node);
    node.connect(ctx.destination);
    startedAt = Date.now();
    recBtn.dataset.mode = "rec";
    recBtn.textContent = "Stop";
    saveBtn.disabled = true;
    tick = setInterval(() => { timer.textContent = mmss(Date.now() - startedAt); }, 250);
    state.textContent = "Merekam… tekan Stop bila selesai.";
  });

  saveBtn.addEventListener("click", async () => {
    if (!blob) return;
    const id = await putClip({ kind: "audio", mime: blob.type, bytes: blob.size,
      blob, at: new Date().toISOString(), sppg_id: "SPPG-02", simulasi: true });
    state.textContent = `Tersimpan di antrean lokal (#${id}) · ${kb(blob.size)}. Belum dikirim ke server.`;
    saveBtn.disabled = true;
    blob = null;
    toast("Voice note masuk antrean lokal");
    onSaved();
  });

  root.querySelector("[data-close]").addEventListener("click", () => {
    stopAll();
    root.innerHTML = "";
    root.hidden = true;
    if (onClose) onClose();
  });

  return () => { stopAll(); root.innerHTML = ""; };
}

function videoRecorder(root, { toast, onSaved, onClose }) {
  root.innerHTML = `
    <div class="media-bar">
      <span class="chip warn"><svg class="ic"><use href="#info"/></svg>Eksperimen · data simulasi</span>
      <span class="hint">Klip bukti maks ${MAX_CLIP_MS / 1000} dtk. Tidak dianalisis AI — hanya disimpan sebagai bukti.</span>
      <button class="btn ghost small" data-close>Tutup</button>
    </div>
    <div class="media-body">
      <p class="media-timer" data-timer>0:00</p>
      <video class="media-preview" data-preview playsinline muted hidden></video>
      <div class="media-actions">
        <button class="btn accent xl" data-rec>Mulai rekam klip</button>
        <button class="btn primary" data-save disabled>Simpan ke antrean</button>
      </div>
      <p class="inline-error" data-err hidden role="alert"></p>
      <p class="hint" data-state>Belum ada klip.</p>
    </div>`;

  const err = $("[data-err]", root);
  const state = $("[data-state]", root);
  const timer = $("[data-timer]", root);
  const preview = $("[data-preview]", root);
  const recBtn = $("[data-rec]", root);
  const saveBtn = $("[data-save]", root);
  let stream = null, recorder = null, chunks = [], startedAt = 0, tick = null, blob = null;

  const stopAll = () => {
    clearInterval(tick);
    if (recorder && recorder.state !== "inactive") recorder.stop();
    if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
  };

  recBtn.addEventListener("click", async () => {
    if (recBtn.dataset.mode === "rec") { recorder.stop(); return; }
    err.hidden = true;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 } });
    } catch (e) {
      err.textContent = e.name === "NotAllowedError"
        ? "Izin kamera ditolak. Klip tidak bisa dibuat di perangkat ini."
        : "Kamera tidak tersedia di perangkat ini.";
      err.hidden = false;
      return;
    }
    chunks = [];
    recorder = new MediaRecorder(stream, { mimeType: "video/webm" });
    recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    recorder.onstop = () => {
      stopAll();
      recBtn.dataset.mode = "";
      recBtn.textContent = "Mulai rekam klip";
      blob = new Blob(chunks, { type: "video/webm" });
      preview.src = URL.createObjectURL(blob);
      preview.hidden = false;
      saveBtn.disabled = false;
      state.textContent = `Klip siap · ${mmss(Date.now() - startedAt)} · ${kb(blob.size)}`;
    };
    recorder.start(1000);
    startedAt = Date.now();
    recBtn.dataset.mode = "rec";
    recBtn.textContent = "Stop";
    saveBtn.disabled = true;
    tick = setInterval(() => {
      timer.textContent = mmss(Date.now() - startedAt);
      if (Date.now() - startedAt > MAX_CLIP_MS) recorder.stop();
    }, 250);
    state.textContent = "Merekam klip…";
  });

  saveBtn.addEventListener("click", async () => {
    if (!blob) return;
    const id = await putClip({ kind: "video", mime: blob.type, bytes: blob.size,
      blob, at: new Date().toISOString(), sppg_id: "SPPG-02", simulasi: true });
    state.textContent = `Klip tersimpan di antrean lokal (#${id}) · ${kb(blob.size)}. Tidak dianalisis.`;
    saveBtn.disabled = true;
    blob = null;
    toast("Klip masuk antrean lokal");
    onSaved();
  });

  root.querySelector("[data-close]").addEventListener("click", () => {
    stopAll();
    root.innerHTML = "";
    root.hidden = true;
    if (onClose) onClose();
  });

  return () => { stopAll(); root.innerHTML = ""; };
}

export function mount(root, mode, opts) {
  root.hidden = false;
  return mode === "video" ? videoRecorder(root, opts) : audioRecorder(root, opts);
}
