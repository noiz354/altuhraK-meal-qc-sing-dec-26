/* Meal QC prototype — demo interaktif. Chart.js (vendored) + localStorage. */
(function () {
  "use strict";
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const STORE = "mealqc.demo.v1";

  /* ---------------- jam realtime: zona waktu Indonesia ---------------- */
  /* Peta yang sama dipakai mockup + 4 PWA shell.js dan mockup/app.js.
     Waktu selalu waktu perangkat; singkatannya ikut IANA perangkat. */
  const TZ_ZONES = { "Asia/Jakarta": "WIB", "Asia/Pontianak": "WIB",
                     "Asia/Makassar": "WITA", "Asia/Jayapura": "WIT" };
  let deviceTz = "";
  try { deviceTz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch { deviceTz = ""; }

  function zoneLabel(d = new Date(), zone = deviceTz) {
    if (TZ_ZONES[zone]) return TZ_ZONES[zone];
    const off = -d.getTimezoneOffset();
    const hh = Math.floor(Math.abs(off) / 60);
    const mm = Math.abs(off) % 60;
    return `UTC${off >= 0 ? "+" : "-"}${hh}${mm ? ":" + String(mm).padStart(2, "0") : ""}`;
  }

  function tickClock() {
    const now = new Date();
    const tEl = $("#clock-time"), dEl = $("#clock-date"), zEl = $("#clock-tz");
    if (!tEl) return;
    tEl.textContent = new Intl.DateTimeFormat("id-ID",
      { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).format(now);
    if (dEl) dEl.textContent = new Intl.DateTimeFormat("id-ID",
      { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(now);
    if (zEl) zEl.textContent = zoneLabel(now);
  }
  tickClock();
  setInterval(tickClock, 1000);

  /* ---------------- state ---------------- */
  const defaults = () => ({ pending: 3, done: [], audit: [], captures: 0 });
  let state;
  try { state = Object.assign(defaults(), JSON.parse(localStorage.getItem(STORE) || "{}")); }
  catch { state = defaults(); }
  const save = () => { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch {} };

  /* ---------------- toast ---------------- */
  let toastTimer;
  function toast(msg) {
    const el = $("#toast");
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 3000);
  }

  /* ---------------- views ---------------- */
  const views = { owner: $("#view-owner"), dapur: $("#view-dapur"),
    lapangan: $("#view-lapangan"), labs: $("#view-labs") };
  const CRUMBS = {
    owner: "Web Dapur <span>/</span> Ringkasan",
    dapur: "Aplikasi Dapur <span>/</span> Unggah bukti",
    lapangan: "Aplikasi Lapangan <span>/</span> Sinyal",
    labs: "Labs <span>/</span> Feature flag"
  };

  function showView(name) {
    Object.entries(views).forEach(([k, el]) => { el.hidden = k !== name; });
    $$(".role").forEach(b => {
      const on = b.dataset.view === name;
      b.classList.toggle("active", on);
      b.setAttribute("aria-selected", String(on));
    });
    document.body.dataset.view = name;
    $("#crumbs").innerHTML = CRUMBS[name];
    $(".side-nav").hidden = !(name === "owner" || name === "labs");
    $$(".side-nav a").forEach(a => {
      if (a.dataset.viewJump === "labs") a.classList.toggle("active", name === "labs");
      else a.classList.toggle("active", name === "owner" && a.hash === "#overview");
    });
    $$(".select-wrap").forEach(el => { el.hidden = name !== "owner"; });
    $("#refresh-btn").hidden = name !== "owner";
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  }
  $$(".role").forEach(b => b.addEventListener("click", () => showView(b.dataset.view)));
  $$("[data-view-jump]").forEach(b => b.addEventListener("click", () => showView(b.dataset.viewJump)));
  $$('.side-nav a[href^="#"]:not([data-view-jump])').forEach(a =>
    a.addEventListener("click", () => { if (views.owner.hidden) showView("owner"); }));
  $("#labs-btn").addEventListener("click", () => showView("labs"));

  /* ---------------- sheet ---------------- */
  const sheet = $("#sheet");
  const scrim = $("#scrim");
  const sheetContent = $("#sheet-content");
  let lastFocus = null;

  function openSheet(html, label) {
    lastFocus = document.activeElement;
    sheetContent.innerHTML = html;
    sheet.setAttribute("aria-label", label || "Panel");
    scrim.hidden = false;
    sheet.hidden = false;
    document.body.classList.add("sheet-open");
    requestAnimationFrame(() => sheet.classList.add("open"));
    const first = sheet.querySelector("[data-autofocus]") || sheet.querySelector("button, input, select, textarea");
    if (first) first.focus();
  }
  function closeSheet() {
    if (sheet.hidden) return;
    sheet.classList.remove("open");
    scrim.hidden = true;
    document.body.classList.remove("sheet-open");
    setTimeout(() => { sheet.hidden = true; }, 200);
    if (lastFocus) lastFocus.focus();
  }
  scrim.addEventListener("click", closeSheet);
  sheet.addEventListener("click", e => {
    if (e.target.closest("[data-close]")) closeSheet();
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape") {
      if (!sheet.hidden) closeSheet();
      if (!notes.hidden) closeNotes();
      if (sheet.hidden && notes.hidden) close3d();
      if (closeMedia) closeMedia();
    }
    if (e.key === "Tab" && !sheet.hidden) {
      const f = $$('button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])', sheet)
        .filter(el => !el.disabled && el.offsetParent !== null);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  /* ---------------- audit + pending ---------------- */
  function renderPending() { $("#kpi-pending").textContent = String(state.pending); }
  function addAudit(text, persist) {
    const li = document.createElement("li");
    const now = new Date();
    const t = String(now.getHours()).padStart(2, "0") + "." + String(now.getMinutes()).padStart(2, "0");
    li.innerHTML = "<time></time><span></span>";
    li.querySelector("time").textContent = t;
    li.querySelector("span").textContent = text;
    const list = $("#audit-list");
    list.insertBefore(li, list.firstChild);
    if (persist) { state.audit.unshift({ t, text }); save(); }
  }
  function markDecision(key) {
    state.done.push(key);
    state.pending = Math.max(0, state.pending - 1);
    save();
    $$("[data-decision]").forEach(b => {
      if (b.dataset.decision !== key) return;
      const card = b.closest(".decision");
      if (card) {
        card.classList.add("done");
        b.disabled = true;
        b.textContent = "Tercatat";
      }
    });
    renderPending();
  }

  /* ---------------- decisions ---------------- */
  const DECISIONS = {
    menu: {
      kicker: "Rekomendasi AI 0.72 · advisory",
      title: "Revisi menu",
      meta: "Q3 58% · Q4 31% · catatan chef “terlalu asin” · 3 hari data. Keyakinan sedang: foto dan catatan konsisten, belum ada uji rasa.",
      options: [
        ["Kurangi porsi nasi 10%, ganti lauk asin", "Berlaku besok untuk SDN 05, SMPN 41, SDN 09", true],
        ["Uji kecil di satu sekolah selama 2 hari", "Lebih lambat, risiko menu tidak cocok lebih kecil", false],
        ["Tunda keputusan, minta bukti tambahan", "Minta 1 foto ompreng + 1 voice note dari tiap sekolah", false]
      ],
      confirm: "Catat keputusan revisi menu"
    },
    redistribute: {
      kicker: "Rekomendasi AI 0.64 · advisory",
      title: "Alihkan sisa",
      meta: "40 ompreng sisa Q1/Q2 · suhu 48 °C sudah dicatat · belum diverifikasi petugas. Sisa piring bukan otomatis layak donasi.",
      options: [
        ["Minta verifikasi petugas gizi sebelum alihkan", "Wajib: cek suhu, waktu, dan kondisi fisik", true],
        ["Alihkan langsung ke Yayasan Al-Hikmah", "Hanya jika verifikasi sudah ada di catatan", false],
        ["Batalkan pengalihan, catat sebagai sisa", "Aman, tetapi kehilangan kesempatan redistribusi", false]
      ],
      confirm: "Catat keputusan pengalihan"
    },
    incident: {
      kicker: "Rekomendasi AI 0.81 · advisory",
      title: "Insiden: laporan mual",
      meta: "3 siswa SDN 05 melaporkan mual · laporan guru 12.10 · belum ada konfirmasi medis. Jangan menyebut keracunan.",
      options: [
        ["Buka insiden & hubungi puskesmas", "Catat waktu, jumlah, dan makanan yang dikonsumsi", true],
        ["Kumpulkan laporan tambahan dulu", "Cek siswa lain dan sisa makanan", false],
        ["Tutup sebagai laporan tanpa tindak lanjut", "Hanya jika sudah diverifikasi bukan insiden", false]
      ],
      confirm: "Buka insiden"
    },
    coldchain: {
      kicker: "Catatan · ambang belum final (D12)",
      title: "Rantai dingin",
      meta: "Suhu 48 °C saat serah terima. Angka dicatat apa adanya; aplikasi tidak menyimpulkan aman atau tidak.",
      options: [
        ["Minta konfirmasi suhu ulang", "Ukur ulang di sekolah dan unggah foto termometer", true],
        ["Catat saja, tanpa tindakan", "Tetap tersimpan di jejak audit", false]
      ],
      confirm: "Simpan catatan"
    }
  };

  function openDecision(key) {
    const d = DECISIONS[key];
    if (!d) return;
    const opts = d.options.map(([t, s, checked], i) => `
      <label class="option">
        <input type="radio" name="dec" value="${i}" ${checked ? "checked" : ""}>
        <span><strong>${t}</strong><span>${s}</span></span>
      </label>`).join("");
    openSheet(`
      <button class="btn ghost small sheet-close" data-close aria-label="Tutup">Tutup</button>
      <p class="eyebrow">${d.kicker}</p>
      <h2>${d.title}</h2>
      <p class="meta">${d.meta}</p>
      <div class="decision-options">${opts}</div>
      <p class="hint">Hasil AI advisory. Petugas tetap yang memutuskan.</p>
      <div class="sheet-actions">
        <button class="btn primary xl" data-confirm="${key}" data-autofocus>${d.confirm}</button>
        <button class="btn ghost" data-close>Batal</button>
      </div>`, d.title);
  }

  document.addEventListener("click", e => {
    const dec = e.target.closest("[data-decision]");
    if (dec && !dec.disabled) { openDecision(dec.dataset.decision); return; }
    const conf = e.target.closest("[data-confirm]");
    if (conf) {
      const key = conf.dataset.confirm;
      const chosen = sheet.querySelector('input[name="dec"]:checked');
      const label = chosen ? chosen.parentElement.querySelector("strong").textContent : "Keputusan";
      closeSheet();
      markDecision(key);
      addAudit(`Keputusan dicatat (${key}): ${label}`, true);
      toast("Keputusan dicatat · masuk jejak audit");
    }
  });

  /* ---------------- chart ---------------- */
  function initChart() {
    const canvas = $("#trend");
    if (!canvas || !window.Chart) return;
    const days = ["21", "22", "23", "24", "25", "26", "27"];
    const series = [
      ["Q1", [95, 94, 95, 93, 94, 94, 94], "#15803D"],
      ["Q2", [84, 83, 82, 82, 81, 81, 81], "#0E7490"],
      ["Q3", [72, 70, 66, 64, 62, 60, 58], "#B45309"],
      ["Q4", [55, 52, 48, 44, 41, 37, 31], "#DC2626"]
    ];
    const chart = new Chart(canvas, {
      type: "line",
      data: {
        labels: days,
        datasets: series.map(([label, data, color]) => ({
          label, data, borderColor: color, backgroundColor: color,
          borderWidth: 2, pointRadius: 0, pointHoverRadius: 5, pointHoverBorderWidth: 2,
          pointHoverBackgroundColor: "#fff", pointHoverBorderColor: color, tension: .35
        }))
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        animation: reduce ? false : { duration: 650 },
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: "#0F172A", padding: 10, cornerRadius: 8, displayColors: true,
            titleFont: { family: "Fira Sans", size: 12, weight: "600" },
            bodyFont: { family: "Fira Sans", size: 12 },
            callbacks: { label: c => ` ${c.dataset.label}: ${c.parsed.y}%` }
          }
        },
        scales: {
          x: {
            grid: { display: false }, border: { display: false },
            ticks: { color: "#64748B", font: { family: "Fira Sans", size: 11 } }
          },
          y: {
            min: 20, max: 100, border: { display: false },
            grid: { color: "#EEF1F4" },
            ticks: {
              color: "#64748B", font: { family: "Fira Sans", size: 11 }, stepSize: 20,
              callback: v => v + "%"
            }
          }
        }
      }
    });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => chart.update("none"));
    }
  }

  /* ---------------- capture ---------------- */
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  let photoTaken = false, voiceSeconds = 0, voiceTimer;

  function hideCaptureError() {
    const el = $("#capture-error");
    el.hidden = true; el.textContent = "";
  }

  let photoFile = null;   // File nyata dari kamera/galeri; null = mode simulasi

  $("#photo-btn").addEventListener("click", () => {
    const picker = $("#photo-file");
    if (picker) { picker.click(); return; }
    // fallback: pratinjau simulasi bila input file tidak tersedia
    photoTaken = !photoTaken;
    const b = $("#photo-btn");
    b.setAttribute("aria-pressed", String(photoTaken));
    $("#shot-img").hidden = !photoTaken;
    $(".shot-empty").hidden = photoTaken;
    $(".shot-overlay").hidden = !photoTaken;
    hideCaptureError();
  });

  const picker = $("#photo-file");
  if (picker) picker.addEventListener("change", () => {
    const f = picker.files && picker.files[0];
    if (!f) return;
    photoFile = f;
    photoTaken = true;
    const img = $("#shot-img");
    img.src = URL.createObjectURL(f);
    img.alt = "Foto ompreng yang baru diambil: " + f.name;
    img.hidden = false;
    $(".shot-empty").hidden = true;
    $(".shot-overlay").hidden = true;
    $("#photo-btn").setAttribute("aria-pressed", "true");
    hideCaptureError();
    setApiStatus("Foto siap dikirim: " + f.name);
  });

  function setApiStatus(text) {
    const el = $("#api-status");
    if (!el) return;
    el.textContent = text;
    el.hidden = !text;
  }

  // Panel koneksi API: klik baris status untuk mengisi base URL + API key.
  // Key disimpan di localStorage perangkat, tidak pernah masuk repo.
  const statusEl = $("#api-status");
  if (statusEl) {
    statusEl.style.cursor = "pointer";
    statusEl.title = "Klik untuk mengatur sambungan API";
    statusEl.addEventListener("click", () => {
      if (!window.MealQC) return;
      openSheet(`
        <p class="eyebrow">Sambungan API</p>
        <h2>Hubungkan ke server</h2>
        <p class="meta">Kosongkan API key untuk kembali ke mode simulasi.</p>
        <label class="meta" for="cfg-base">Base URL</label>
        <input id="cfg-base" value="${escapeHtml(window.MealQC.apiBase())}" style="width:100%;min-height:44px">
        <label class="meta" for="cfg-key">API key (X-Api-Key)</label>
        <input id="cfg-key" type="password" value="${escapeHtml(window.MealQC.apiKey())}" style="width:100%;min-height:44px">
        <p class="inline-error" id="cfg-error" hidden role="alert"></p>
        <div class="sheet-actions">
          <button class="btn primary xl" id="cfg-save" data-autofocus>Simpan</button>
          <button class="btn ghost" data-close>Batal</button>
        </div>`, "Sambungan API");

      $("#cfg-save").addEventListener("click", async () => {
        const base = $("#cfg-base").value.trim();
        const key = $("#cfg-key").value.trim();
        window.MealQC.setCfg("apiBase", base);
        window.MealQC.setCfg("apiKey", key);
        const ok = await window.MealQC.ping();
        if (!window.MealQC.isConfigured()) setApiStatus("API belum dikonfigurasi — demo memakai data simulasi.");
        else if (!ok) setApiStatus("Server " + window.MealQC.apiBase() + " tidak merespons — demo memakai data simulasi.");
        else setApiStatus("Terhubung ke " + window.MealQC.apiBase() + ".");
        closeSheet();
      });
    });
  }

  // Tampilkan status sambungan sekali saat muat.
  if (window.MealQC) {
    window.MealQC.ping().then(ok => {
      if (!window.MealQC.isConfigured()) setApiStatus("API belum dikonfigurasi — demo memakai data simulasi.");
      else if (!ok) setApiStatus("Server " + window.MealQC.apiBase() + " tidak merespons — demo memakai data simulasi.");
      else setApiStatus("Terhubung ke " + window.MealQC.apiBase() + ".");
    });
  }

  $$('input[name="q"]').forEach(r => r.addEventListener("change", hideCaptureError));

  $("#voice-btn").addEventListener("click", () => {
    const b = $("#voice-btn");
    const on = b.getAttribute("aria-pressed") === "true";
    if (!on) {
      b.setAttribute("aria-pressed", "true");
      voiceSeconds = 0;
      $("#voice-label").textContent = "Merekam 0:00 · ketuk untuk stop";
      voiceTimer = setInterval(() => {
        voiceSeconds += 1;
        $("#voice-label").textContent = `Merekam 0:0${voiceSeconds} · ketuk untuk stop`;
        if (voiceSeconds >= 9) b.click();
      }, 1000);
    } else {
      clearInterval(voiceTimer);
      b.setAttribute("aria-pressed", "false");
      $("#voice-label").textContent = voiceSeconds
        ? `Pesan suara 0:0${voiceSeconds} · rekam ulang`
        : "Rekam pesan suara";
    }
  });

  $("#submit-capture").addEventListener("click", () => {
    const q = document.querySelector('input[name="q"]:checked');
    const err = $("#capture-error");
    if (!photoTaken) {
      err.textContent = "Foto ompreng belum ada. Ambil foto dulu — ini bukti utama.";
      err.hidden = false; $("#photo-btn").focus(); return;
    }
    if (!q) {
      err.textContent = "Pilih satu kuartal dengan sisa terbanyak (Q1–Q4).";
      err.hidden = false; return;
    }
    hideCaptureError();
    const note = $("#note").value.trim();
    openSheet(`
      <button class="btn ghost small sheet-close" data-close aria-label="Tutup">Tutup</button>
      <p class="eyebrow">Konfirmasi</p>
      <h2>Kirim bukti ke owner?</h2>
      <p class="meta">Bukti masuk antrean dulu; tetap aman kalau sinyal putus.</p>
      <div class="summary">
        <span><b>Foto</b> · ompreng sisa ${q.value}</span>
        <span><b>Suara</b> · ${voiceSeconds ? "0:0" + voiceSeconds : "tidak ada"}</span>
        <span><b>Catatan</b> · ${note ? note : "—"}</span>
        <span><b>Lokasi</b> · SDN 05 · Dapur 02</span>
      </div>
      <div class="sheet-actions">
        <button class="btn primary xl" id="confirm-capture" data-autofocus>Kirim sekarang</button>
        <button class="btn ghost" data-close>Periksa lagi</button>
      </div>`, "Konfirmasi kirim bukti");

    $("#confirm-capture").addEventListener("click", async () => {
      const id = "B-" + String(208 + state.captures);
      const useApi = photoFile && window.MealQC && window.MealQC.isConfigured();

      // Tanpa berkas nyata atau tanpa API: tetap jalankan simulasi yang sudah ada.
      if (!useApi) {
        state.captures += 1;
        save();
        openSheet(`
          <div class="success">
            <span class="success-icon"><svg class="ic"><use href="#circle-check"/></svg></span>
            <h2>Bukti terkirim</h2>
            <p class="meta">#${id} · antrean sinkron · 2 bukti menunggu</p>
            <p class="meta">Mode simulasi — tidak ada panggilan ke API.</p>
            <button class="btn primary" data-close data-autofocus style="min-width:180px">Selesai</button>
          </div>`, "Bukti terkirim");
        addAudit(`Bukti #${id} diterima · foto ${q.value} + voice note · SDN 05 (simulasi)`, true);
        return;
      }

      openSheet(`
        <p class="eyebrow">Mengirim</p>
        <h2>Menilai foto ompreng…</h2>
        <p class="meta" role="status" aria-live="polite">Panggilan ke model bisa memakan beberapa detik.</p>`, "Mengirim bukti");

      try {
        const r = await window.MealQC.postPhoto(photoFile);
        state.captures += 1;
        save();
        const evidence = (r.evidence || []).map(e => `<li>${escapeHtml(e)}</li>`).join("");
        const tone = r.verdict === "PASS" ? "success" : (r.verdict === "FAIL" ? "danger" : "warn");
        openSheet(`
          <p class="eyebrow">Hasil F01 · nyata</p>
          <h2>${escapeHtml(r.verdict || "tanpa verdict")}</h2>
          <div class="summary">
            <span><b>Confidence</b> · ${Number(r.confidence || 0).toFixed(2)}</span>
            <span><b>Gate</b> · ${escapeHtml(r.gate || "-")}</span>
            <span><b>Model</b> · ${escapeHtml(r.model || "-")}</span>
            <span><b>Prompt</b> · ${escapeHtml(r.prompt_version || "-")}</span>
            <span><b>ID</b> · ${escapeHtml(r.id || "-")}</span>
          </div>
          ${evidence ? `<p class="eyebrow">Evidence</p><ul class="meta">${evidence}</ul>`
                     : `<p class="meta">Model tidak mengembalikan evidence — sesuai kontrak, hasil berstatus <b>${escapeHtml(r.gate || "needs_review")}</b> dan wajib diverifikasi petugas.</p>`}
          <p class="meta"><b>Hasil AI bersifat advisory.</b> Verifikasi petugas sebelum dipakai sebagai dasar keputusan.</p>
          <button class="btn primary" data-close data-autofocus style="min-width:180px">Selesai</button>`, "Hasil QC");
        addAudit(`Bukti #${id} dinilai model · ${r.verdict} · gate ${r.gate} · SDN 05`, r.verdict === "PASS");
      } catch (err) {
        openSheet(`
          <p class="eyebrow">Gagal</p>
          <h2>Bukti tidak terkirim</h2>
          <p class="meta">Alasan: <code>${escapeHtml(String(err.message || err))}</code></p>
          <p class="meta">Bukti tetap tersimpan lokal. Coba lagi saat sinyal tersedia.</p>
          <button class="btn primary" data-close data-autofocus style="min-width:180px">Tutup</button>`, "Gagal mengirim");
      }
    });
  });

  /* ---------------- lapangan ---------------- */
  $$("[data-signal]").forEach(b => b.addEventListener("click", () => {
    toast(b.dataset.signal);
    b.disabled = true;
    b.textContent = "Diteruskan";
  }));
  $("#new-signal").addEventListener("click", () => toast("Sinyal baru dicatat · menunggu sinkron"));
  $("#sync-btn").addEventListener("click", () => {
    toast("2 bukti tersinkron");
    $(".offline").innerHTML = '<svg class="ic"><use href="#circle-check"/></svg><span>Semua bukti tersinkron · 12.42</span>';
  });

  /* ---------------- notes ---------------- */
  const notes = $("#notes");
  function closeNotes() {
    notes.classList.remove("open");
    $("#notes-btn").setAttribute("aria-expanded", "false");
    setTimeout(() => { notes.hidden = true; }, 200);
  }
  $("#notes-btn").addEventListener("click", () => {
    if (notes.hidden) {
      notes.hidden = false;
      requestAnimationFrame(() => notes.classList.add("open"));
      $("#notes-btn").setAttribute("aria-expanded", "true");
    } else closeNotes();
  });
  $("#notes-close").addEventListener("click", closeNotes);

  /* ---------------- owner states ---------------- */
  const blocks = { live: $("#owner-live"), loading: $("#owner-loading"), empty: $("#owner-empty"), error: $("#owner-error") };
  function setState(name) {
    Object.entries(blocks).forEach(([k, el]) => { el.hidden = k !== name; });
    const sw = $("#state-switch");
    if (sw) sw.value = name;
  }
  const sw = $("#state-switch");
  if (sw) sw.addEventListener("change", e => { if (views.owner.hidden) showView("owner"); setState(e.target.value); });
  $("#retry-btn").addEventListener("click", () => { setState("loading"); setTimeout(() => setState("live"), 700); });
  $("#refresh-btn").addEventListener("click", () => {
    setState("loading");
    setTimeout(() => { setState("live"); toast("Batch dimuat ulang"); }, 800);
  });
  $("#decision-cta").addEventListener("click", () => openDecision("menu"));

  /* ---------------- reset ---------------- */
  $("#reset-demo").addEventListener("click", () => {
    localStorage.removeItem(STORE);
    localStorage.removeItem("mealqc.flags.v1");
    location.reload();
  });

  /* ---------------- feature flags (labs) ---------------- */
  const FLAG_KEY = "mealqc.flags.v1";
  const FLAG_DEFAULTS = {
    kitchen_cup: false, opt_out_realokasi: false, supplier_payout: false,
    quota_plans: false, fraud_detection: false, medical_portal: false,
    cctv_analytics: false, native_apps: false, kitchen3d: false,
    live_monitor: false, passkey_login: false, voice_note: false, incident_clip: false
  };
  let flags = Object.assign({}, FLAG_DEFAULTS);
  let passkeyUnlocked = false;
  try { flags = Object.assign(flags, JSON.parse(localStorage.getItem(FLAG_KEY) || "{}")); } catch {}
  const saveFlags = () => { try { localStorage.setItem(FLAG_KEY, JSON.stringify(flags)); } catch {} };
  function renderFlags() {
    $$("[data-flag-toggle]").forEach(i => { i.checked = !!flags[i.dataset.flagToggle]; });
    $$("[data-flag-demo]").forEach(d => { d.hidden = !flags[d.dataset.flagDemo]; });
    const lock = $("#dapur-lock");
    if (lock) lock.hidden = !(flags.passkey_login && !passkeyUnlocked);
  }
  $$("[data-flag-toggle]").forEach(i => i.addEventListener("change", () => {
    flags[i.dataset.flagToggle] = i.checked;
    if (i.dataset.flagToggle === "passkey_login" && !i.checked) passkeyUnlocked = false;
    saveFlags();
    renderFlags();
    if (i.checked) toast("Eksperimen aktif · data simulasi");
  }));
  $("#biometric-btn").addEventListener("click", () => {
    const b = $("#biometric-btn"), html = b.innerHTML;
    b.disabled = true; b.textContent = "Memindai…";
    setTimeout(() => {
      passkeyUnlocked = true;
      b.disabled = false; b.innerHTML = html;
      renderFlags();
      toast("Sesi dibuka · passkey perangkat (simulasi)");
    }, 900);
  });
  $("#pin-unlock").addEventListener("click", () => {
    passkeyUnlocked = true;
    renderFlags();
    toast("PIN dapur diterima (simulasi)");
  });
  $$("[data-demo-action]").forEach(b => b.addEventListener("click", () => toast(b.dataset.demoAction)));
  $("#labs-reset").addEventListener("click", () => {
    flags = Object.assign({}, FLAG_DEFAULTS);
    saveFlags();
    renderFlags();
    toast("Semua flag lab OFF");
  });

  /* ---------------- dapur 3D (labs) ---------------- */
  /* Status per zona: ambil dari API nyata GET /v1/qc/zones bila terkonfigurasi
     dan reachable; bila tidak, fallback ke status demo di bawah (simulasi).
     Tanpa data nyata per zona badge adalah simulasi; jangan klaim sebagai QC. */
  const K3D_STATUS_DEMO = {
    terima: { tone: "none" }, simpan: { tone: "none" }, prep: { tone: "none" },
    masak: { tone: "none" }, plating: { tone: "none" },
    kirim: { tone: "warn", text: DECISIONS.coldchain.meta },
  };
  let k3dMode = "simulasi"; // "real" bila data dari /v1/qc/zones
  let k3dBatchStatus = null;
  let K3D_STATUS = Object.assign({}, K3D_STATUS_DEMO);

  async function loadK3dStatus() {
    if (!window.MealQC || !window.MealQC.isConfigured()) return K3D_STATUS_DEMO;
    try {
      const res = await window.MealQC.getZones();
      if (!res || !res.zones) return K3D_STATUS_DEMO;
      const out = {};
      for (const [id, z] of Object.entries(res.zones)) {
        out[id] = {
          tone: z.tone || "none",
          text: z.text || "",
          evidence: z.evidence || [],
          gate: z.gate || "simulasi",
          confidence: z.confidence != null ? z.confidence : 1.0,
        };
      }
      k3dMode = res.mode === "real" ? "real" : "simulasi";
      k3dBatchStatus = res.batch_status || null;
      return out;
    } catch (_) {
      return K3D_STATUS_DEMO;
    }
  }

  const k3d = $("#k3d");
  let closeK3d = null;

  function openZone(zone) {
    const st = K3D_STATUS[zone.id];
    const isSimulasi = k3dMode !== "real" || !st || st.tone === "none";
    const toneTag = st && st.tone !== "none"
      ? { ok: "[OK]", warn: "[WARN]", alert: "[ALERT]" }[st.tone] || "" : "";
    openSheet(`
      <button class="btn ghost small sheet-close" data-close aria-label="Tutup">Tutup</button>
      <p class="eyebrow">${k3dMode === "real" ? "Zona dapur · data nyata" : "Zona dapur · simulasi"}</p>
      <h2>${zone.label}${toneTag ? ` <span aria-hidden="true">${toneTag}</span>` : ""}</h2>
      <p class="meta">${st && st.text ? escapeHtml(st.text) : "Belum ada data lokasi untuk zona ini. Status tidak ditampilkan karena tidak ada datanya."}</p>
      <p class="hint">${k3dMode === "real" ? "Geometri fiktif; status dari API /v1/qc/zones." : "Geometri fiktif; teks status diambil dari demo 2D."}</p>
      ${st && st.evidence && st.evidence.length ? `<p class="hint">Bukti: ${st.evidence.map(escapeHtml).join(" · ")}</p>` : ""}
      ${k3dBatchStatus ? `<p class="hint">Status batch: ${escapeHtml(k3dBatchStatus)}</p>` : ""}
      ${st && st.tone === "warn" ? '<div class="sheet-actions"><button class="btn primary" data-decision="coldchain">Buka catatan rantai dingin</button></div>' : ""}
    `, zone.label);
  }

  function close3d() {
    if (k3d.hidden) return;
    if (closeK3d) { closeK3d(); closeK3d = null; }
    k3d.innerHTML = "";
    k3d.hidden = true;
    $("#k3d-open").focus();
  }

  $("#k3d-open").addEventListener("click", async () => {
    if (closeK3d) return;
    $("#k3d-open").disabled = true;
    K3D_STATUS = await loadK3dStatus();
    k3d.hidden = false;
    try {
      const m = await import("./kitchen-3d.js");
      closeK3d = m.mount(k3d, { status: K3D_STATUS, onZone: openZone, onClose: close3d });
      k3d.querySelector("[data-k3d-close]").focus();
    } catch (err) {
      k3d.innerHTML = '<p class="k3d-fail">3D tidak tersedia di perangkat ini (WebGL). Pakai layar Dapur 2D — semua data tetap di sana.</p>';
      toast("3D tidak tersedia · pakai layar Dapur 2D");
      console.error(err);
    } finally {
      $("#k3d-open").disabled = false;
    }
  });

  /* ---------------- media capture (labs) ---------------- */
  const media = $("#media");
  let closeMedia = null;

  async function openMedia(mode) {
    if (closeMedia) return;
    media.hidden = false;
    try {
      const m = await import("./media-capture.js");
      const cleanup = m.mount(media, mode, {
        toast,
        onClose: () => { media.hidden = true; closeMedia = null; }
      });
      closeMedia = () => { cleanup(); media.hidden = true; closeMedia = null; };
      const first = media.querySelector("[data-close]");
      if (first) first.focus();
    } catch (err) {
      media.innerHTML = '<p class="k3d-fail">Perekam tidak tersedia di perangkat ini.</p>';
      closeMedia = () => { media.innerHTML = ""; media.hidden = true; closeMedia = null; };
      toast("Perekam tidak tersedia");
      console.error(err);
    }
  }

  $("#voice-rec-open").addEventListener("click", () => openMedia("audio"));
  $("#clip-rec-open").addEventListener("click", () => openMedia("video"));

  /* ---------------- live monitor tile (AT-07, lazy) ---------------- */
  const liveHost = $("#live-monitor");
  let closeLive = null;
  if (liveHost) {
    $("#live-open").addEventListener("click", async () => {
      if (closeLive) return;
      liveHost.hidden = false;
      try {
        const m = await import("./live-monitor.js");
        const closeTile = m.mountTile(liveHost, { cameraId: "cctv1" });
        closeLive = () => { closeTile(); liveHost.hidden = true; closeLive = null; };
      } catch {
        liveHost.innerHTML = '<p class="k3d-fail">Tile tidak tersedia.</p>';
        closeLive = () => { liveHost.innerHTML = ""; liveHost.hidden = true; closeLive = null; };
      }
    });
  }

  /* ---------------- boot ---------------- */
  renderPending();
  state.done.forEach(markDecisionNoSave);
  function markDecisionNoSave(key) {
    $$("[data-decision]").forEach(b => {
      if (b.dataset.decision !== key) return;
      const card = b.closest(".decision");
      if (card) { card.classList.add("done"); b.disabled = true; b.textContent = "Tercatat"; }
    });
  }
  state.audit.slice().reverse().forEach(a => {
    const li = document.createElement("li");
    li.innerHTML = "<time></time><span></span>";
    li.querySelector("time").textContent = a.t;
    li.querySelector("span").textContent = a.text;
    $("#audit-list").insertBefore(li, $("#audit-list").firstChild);
  });
  initChart();
  renderFlags();

  /* stagger masuk (A5) */
  if (!reduce) {
    $$(".kpi, .decision, .card").forEach((el, i) => {
      el.animate([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }],
        { duration: 240, delay: Math.min(i * 30, 240), easing: "ease-out", fill: "backwards" });
    });
  }

  /* AT-12 Slice 3: form skor supplier (flag fraud_detection; OFF = tidak fetch) */
  const supplierForm = $("[data-supplier-form]");
  if (supplierForm) {
    supplierForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!flags.fraud_detection) return;
      const data = new FormData(supplierForm);
      const id = String(data.get("supplier_id") || "").trim();
      if (!id) return;
      const qs = new URLSearchParams();
      const hp = String(data.get("harga_per_porsi") || "").trim();
      const pas = String(data.get("harga_pasar") || "").trim();
      if (hp) qs.set("harga_per_porsi", hp);
      if (pas) qs.set("harga_pasar", pas);
      const out = $("[data-supplier-result]");
      try {
        const key = (window.__MEALQC_API_KEY || "dev-admin-token");
        const r = await fetch(`/v1/suppliers/${encodeURIComponent(id)}/evals?${qs}`, { headers: { "X-Api-Key": key } });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const j = await r.json();
        const o = j.observasi || {};
        out.textContent = o.status === "insufficient_data"
          ? `Data belum cukup (${o.jumlah_evals} riwayat) — bukan skor rendah.`
          : `Skor observasi: ${o.skor}/100 · basis: observasi · model ${o.model?.id || "-"} · NDCG@5 ${o.model?.ndcg_at_5 ?? "-"}${o.alert ? ` · ${o.alert.label} (${o.alert.variance_pct}%)` : ""}`;
      } catch {
        out.textContent = "Data supplier belum bisa ditampilkan. Coba lagi.";
      }
    });
  }
})();
