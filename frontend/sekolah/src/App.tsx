// @ts-nocheck
// Link Sekolah (flow PDF 02). Menggabungkan TSX PR #9 (skema, flowGuard, koneksi) dengan perbaikan PR #11
// yang sempat hilang (antrean ditulis dulu, 409 tidak diantre ulang, status Dihitung) dan celah flow:
// terima + jumlah, tolak, kurang dilaporkan, ringkasan sebelum simpan sisa, antrean jujur + kirim ulang,
// sinyal tanpa prompt(), pantangan dengan kode siswa, status selalu teks + warna.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Home, Camera, Wallet, History, MoreHorizontal, PackageCheck, PieChart, Users,
  ShieldAlert, Info, Bell, BadgeCheck, QrCode, Mic, MessageCircleQuestion, ChevronRight,
  RefreshCw,
} from "lucide-react";
import { LangSwitch } from "./i18n.js";
import { AppFooter } from "./shell.js";
import { enqueue, listPending, markAttempt, markSynced, saveDraftDb, loadDraftDb, clearDraftDb } from "./db.js";
import { transition, putWaste, listBatches, listSchools, getSchool, createPantangan, verifyOnboarding, listSignals, createSignal, askCopilot, getBatch, listSiswaAlerts, uploadEvidence, listBahan, createPriceCheck, createDeviceLink, redeemDeviceLink, API_KEY } from "./api.js";
import { registerSiswa, listSiswa, enrollSiswaFace } from "./api-siswa.js";
import { useBatchEvents } from "@shared/networking/useBatchEvents";
import { BatchListSchema } from "@shared/schemas";
import { WasteFormSchema, KategoriPantanganSchema } from "@shared/forms";
import { useConnectivity } from "@shared/networking/useConnectivity";
import { ConnectivityBanner } from "@shared/networking/ConnectivityBanner";
import { checkOfflineStorage } from "@shared/networking/storageHealth.ts";
import { loadPublicSnapshot, savePublicSnapshot } from "@shared/networking/publicSnapshots.ts";
import { markIdsSeen, readSeenIds, countUnseen } from "@shared/badges";
import { lazyImportVoice } from "@shared/audio/lazyVoice";
import { guardedSubmit, stableIdem, resetIdem, saveDraft, loadDraft, clearDraft, touchSession } from "@shared/flowGuard";

const EMPTY_WASTE = { Q1: "", Q2: "", Q3: "", Q4: "" };
const STATUS = {
  dikirim: ["Dalam perjalanan", "warn"], diterima: ["Diterima, belum dihitung", "info"], dihitung: ["Dihitung, siap dijemput", "ok"],
  dibalikkan: ["Ompreng kembali", "ok"], tidak_diterima: ["Ditolak sekolah", "danger"],
};
const REJECT = ["Kiriman terlambat", "Sekolah libur", "Makanan rusak", "Jumlah tidak sesuai", "Lainnya"];
const KATEGORI = [["alergi", "Alergi (wajib dicek sebelum dibagi)"], ["non-halal", "Tidak boleh non-halal"], ["halal + vegan", "Halal dan vegan"]];
const TYPE_LABEL = { transition: "Status kiriman", waste: "Hitungan sisa", pantangan: "Pantangan", signal: "Sinyal", evidence: "Foto QC" };
const short = (id) => `#${String(id).slice(-6)}`;
const newIdem = () => (crypto.randomUUID?.() || `idem-${Date.now()}-${Math.random().toString(16).slice(2)}`);
const fmt = (iso) => (iso ? new Date(iso).toLocaleString("id-ID", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "-");
const fmtDay = (iso) => (iso ? new Date(iso).toLocaleDateString("id-ID", { day: "2-digit", month: "short" }) : "-");
// Opsi kiriman pendek + terbaca (dulu 57 karakter, terpotong di select 378 px).
const batchLabel = (b) => `${short(b.batch_id)} · ${fmtDay(b.tanggal)} · ${(STATUS[b.status] || [b.status])[0]}`;
const TITLES = {
  beranda: "Beranda", foto: "Foto", harga: "Harga", riwayat: "Riwayat", lainnya: "Lainnya",
  terima: "Terima kiriman", hitung: "Hitung sisa", siswa: "Siswa", pantangan: "Pantangan",
  detail: "Detail kiriman", alert: "Alert siswa", daftar: "Verifikasi sekolah",
  pindai: "Pindai QR", "pesan-suara": "Pesan suara", "tanya-sop": "Tanya SOP", tentang: "Tentang",
};
// Tab yang butuh konteks "kiriman mana" di atasnya.
const NEEDS_BATCH = ["beranda", "terima", "hitung", "foto", "harga", "pindai", "pesan-suara", "detail"];
// Lainnya: 3 grup berikon (dulu 10 tombol abu-abu identik tanpa hierarki).
const MORE_GROUPS = [
  ["Harian", [[PackageCheck, "terima", "Terima kiriman", "Konfirmasi ompreng datang"], [PieChart, "hitung", "Hitung sisa", "Sisa Q1–Q4 setelah makan"], [Camera, "foto", "Foto QC", "Bukti porsi untuk dapur"]]],
  ["Siswa", [[Users, "siswa", "Siswa", "Daftar siswa + status wajah"], [ShieldAlert, "pantangan", "Pantangan", "Alergi & non-halal per siswa"], [Bell, "alert", "Alert siswa", "Peringatan untuk satu siswa"], [Info, "detail", "Detail kiriman", "Tanggal, porsi, jumlah diterima"]]],
  ["Sekali / lain-lain", [[BadgeCheck, "daftar", "Verifikasi sekolah", "4 foto syarat sekolah baru"], [QrCode, "pindai", "Pindai QR", "Kunci sekolah dari papan QR"], [Mic, "pesan-suara", "Pesan suara", "Laporan suara ke dapur"], [MessageCircleQuestion, "tanya-sop", "Tanya SOP", "Jawaban bersitasi dari SOP"], [Info, "tentang", "Tentang", "Kebijakan data & bahasa"]]],
];

function StatusChip({ status }) {
  const [label, tone] = STATUS[status] || [status || "-", "info"];
  return <span className={`badge ${tone}`}>{label}</span>;
}

export default function App() {
  const [tab, setTab] = useState("beranda");
  const [VoiceMod, setVoiceMod] = useState(null);
  const [batchId, setBatchId] = useState("");
  const [batches, setBatches] = useState([]);
  const [waste, setWaste] = useState(EMPTY_WASTE);
  const [jumlah, setJumlah] = useState("");
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState(REJECT[0]);
  const [rejectNote, setRejectNote] = useState("");
  const [wasteReview, setWasteReview] = useState(null);
  const [msg, setMsg] = useState(null); // { tone, text }
  const [spinner, setSpinner] = useState(false);
  const [queue, setQueue] = useState([]);
  const [signals, setSignals] = useState([]);
  const [signalText, setSignalText] = useState("");
  const [signalUrgency, setSignalUrgency] = useState("medium");
  const [siswaRef, setSiswaRef] = useState("");
  const [kategori, setKategori] = useState("alergi");
  const [pantanganDone, setPantanganDone] = useState([]);
  const [slots, setSlots] = useState([false, false, false, false]);
  const [verifyResult, setVerifyResult] = useState(null);
  const [chatMsgs, setChatMsgs] = useState([{ from: "ai", text: "Halo! Tanya SOP dapur di sini." }]);
  const [chatText, setChatText] = useState("");
  const [chatBusy, setChatBusy] = useState(false);
  // Gap wiring per persona (sekolah): detail batch + alert siswa sendiri.
  const [detailOut, setDetailOut] = useState("");
  const [siswaId, setSiswaId] = useState("");
  const [siswaAlerts, setSiswaAlerts] = useState([]);
  const [seenSiswa, setSeenSiswa] = useState(0);
  // Kunci sekolah: id sekolah wajib dipilih sekali, tersimpan di HP.
  // Semua tab (kecuali daftar) terkunci ke sekolah ini — daftar kiriman,
  // antrean, pantangan, alert, dan pendaftaran siswa difilter per sekolah.
  const [lockedSchool, setLockedSchool] = useState(() => {
    try { return localStorage.getItem("mealqc.sekolah.locked") || ""; } catch { return ""; }
  });
  const [siswaList, setSiswaList] = useState([]);
  const [siswaTotal, setSiswaTotal] = useState(0);
  const [regRef, setRegRef] = useState("");
  const [regKelas, setRegKelas] = useState("");
  const [regAlergi, setRegAlergi] = useState("");
  const [consentOrtu, setConsentOrtu] = useState(false);
  const [schoolQuery, setSchoolQuery] = useState("");
  const [schoolOptions, setSchoolOptions] = useState<Array<{ id: string; nama: string }>>([]);
  const [schoolBusy, setSchoolBusy] = useState(false);
  const [lockedSchoolName, setLockedSchoolName] = useState("");
  const idemRef = useRef(null);
  const wasteIdemRef = useRef(null);
  const syncing = useRef(false);

  const { online } = useConnectivity("/v1/health");
  const [sseConnected, setSseConnected] = useState(false);
  const say = (tone, text) => setMsg({ tone, text });

  // SSE realtime status batch (ganti polling) — hanya untuk batch terpilih.
  useBatchEvents(batchId, API_KEY, (status) => {
    if (status && batchId) {
      setBatches((bs) => bs.map((b) => (b.batch_id === batchId ? { ...b, status } : b)));
      say("info", `Status kiriman berubah: ${status}`);
    }
  });

  const refreshQueue = useCallback(() => listPending().then(setQueue).catch(() => {}), []);
  const loadBatches = useCallback(() => listBatches().then(({ result }) => {
    const parsed = BatchListSchema.safeParse(result ?? {});
    if (parsed.success) {
      setBatches(parsed.data.items);
      void savePublicSnapshot("status-batch", parsed.data.items, 6 * 3600_000).catch(() => {});
    }
  }).catch(async () => {
    // Offline: fallback snapshot publik terakhir (label stale = data mungkin usang).
    const snap = await loadPublicSnapshot("status-batch").catch(() => null);
    if (snap && Array.isArray(snap.data) && snap.data.length) {
      setBatches(snap.data);
      say("warn", snap.stale ? "Offline — menampilkan daftar terakhir (mungkin usang)." : "Offline — menampilkan daftar terakhir.");
    }
  }), []);
  const loadSignals = useCallback((id) => {
    if (!id) { setSignals([]); return; }
    listSignals(id).then(({ result }) => setSignals(Array.isArray(result?.items) ? result.items : [])).catch(() => {});
  }, []);

  useEffect(() => {
    void loadBatches();
    void refreshQueue();
    const draft = loadDraft("mealqc.sekolah.draft");
    if (draft?.waste) setWaste(draft.waste);
    if (draft?.jumlah) setJumlah(draft.jumlah);
    if (draft?.batchId) setBatchId(draft.batchId);
    touchSession();
  }, [loadBatches, refreshQueue]);

  // Storage health: peringatan "antrian penuh, data diantre" bila kuota >90% (AC-6).
  useEffect(() => {
    void checkOfflineStorage().then((h) => {
      if (!h.available || h.quotaExceeded) say("warn", "Penyimpanan HP hampir penuh. Data tetap diantre, kurangi foto lama.");
    }).catch(() => {});
  }, []);
  useEffect(() => { saveDraft("mealqc.sekolah.draft", { waste, jumlah, batchId }); }, [waste, jumlah, batchId]);
  useEffect(() => { loadSignals(batchId); }, [batchId, loadSignals]);

  const batch = batches.find((b) => b.batch_id === batchId);
  useEffect(() => { if (batch && !jumlah) setJumlah(String(batch.porsi ?? "")); }, [batch?.batch_id]); // eslint-disable-line react-hooks/exhaustive-deps

  const lack = batch && jumlah !== "" ? Math.max(0, Number(batch.porsi || 0) - Number(jumlah)) : 0;
  const sopirArrived = signals.find((s) => s.source === "sopir" && String(s.text || "").startsWith("Tiba"));

  // Kirim satu entri antrean ke server. true = selesai (terkirim atau ditolak permanen).
  async function sendEntry(e) {
    let r;
    if (e.type === "transition") r = await transition(e.batchId, e.to, e.jumlah ?? null, e.idem, "sekolah");
    else if (e.type === "waste") r = await putWaste(e.batchId, e.payload);
    else if (e.type === "pantangan") r = await createPantangan(e.siswaRef, e.kategori);
    else if (e.type === "signal") r = await createSignal(e.batchId, "sekolah", e.text, e.urgency);
    else if (e.type === "evidence") r = await uploadEvidence(e.batchId, e.kind || "photo", e.blob, e.idem);
    else return { done: true };
    if (r.offline) return { done: false, offline: true };
    await markSynced(e.id);
    return { done: true, ...r };
  }

  // Antrean ditulis DULU, lalu dikirim (PR #11). Gagal jaringan = tetap di antrean.
  async function queued(entry) {
    const id = await enqueue(entry);
    const out = await sendEntry({ ...entry, id });
    await refreshQueue();
    return out;
  }

  async function sync() {
    if (syncing.current) return;
    syncing.current = true;
    let sent = 0, failed = 0;
    try {
      for (const e of await listPending()) {
        const out = await sendEntry(e);
        if (out.offline) { await markAttempt(e.id, "offline"); failed++; break; }
        if (out.error) failed++; else sent++;
      }
    } finally {
      syncing.current = false;
      await refreshQueue();
      await loadBatches();
    }
    if (failed && !sent) say("warn", "Belum terkirim. Sinyal belum kembali, coba lagi nanti.");
    else say("ok", `${sent} data terkirim.`);
  }
  useEffect(() => { if (online && queue.length) void sync(); }, [online]); // eslint-disable-line react-hooks/exhaustive-deps

  function needBatch() {
    if (!batch) { say("warn", "Pilih kiriman dulu."); return true; }
    return false;
  }

  async function receive() {
    if (needBatch()) return;
    const n = Number(jumlah);
    if (jumlah === "" || !Number.isInteger(n) || n < 0) { say("warn", "Isi jumlah ompreng yang diterima."); return; }
    if (n > Number(batch.porsi || 0)) { say("warn", `Tidak boleh lebih dari kiriman (${batch.porsi}).`); return; }
    const idem = stableIdem(idemRef);
    return guardedSubmit(spinner, setSpinner, async () => {
      const out = await queued({ type: "transition", batchId: batch.batch_id, to: "diterima", jumlah: n, idem });
      if (out.offline) { say("warn", "Tidak tersambung. Disimpan di HP dan dikirim saat sinyal kembali."); return; }
      if (out.error) { say("fail", out.status === 409 ? "Status kiriman sudah berubah. Daftar dimuat ulang." : "Ditolak sistem. Coba lagi atau hubungi dapur."); await loadBatches(); return; }
      resetIdem(idemRef);
      if (lack > 0) await queued({ type: "signal", batchId: batch.batch_id, text: `Ompreng diterima kurang ${lack} dari kiriman (${n}/${batch.porsi})`, urgency: "medium" });
      say("ok", lack > 0 ? `Diterima ${n} ompreng. Kekurangan ${lack} dilaporkan ke owner.` : `Diterima ${n} ompreng ✓`);
      await loadBatches(); loadSignals(batch.batch_id);
    }, () => say("info", "Sedang mengirim. Tunggu sebentar."));
  }

  async function reject() {
    if (needBatch()) return;
    if (rejectReason === "Lainnya" && rejectNote.trim().length < 3) { say("warn", "Tulis keterangan singkat."); return; }
    const idem = stableIdem(idemRef);
    return guardedSubmit(spinner, setSpinner, async () => {
      const out = await queued({ type: "transition", batchId: batch.batch_id, to: "tidak_diterima", jumlah: null, idem });
      if (out.offline) { say("warn", "Tidak tersambung. Disimpan di HP dan dikirim saat sinyal kembali."); setRejectOpen(false); return; }
      if (out.error) { say("fail", "Ditolak sistem. Status kiriman mungkin sudah berubah."); await loadBatches(); return; }
      resetIdem(idemRef);
      const why = rejectReason === "Lainnya" ? rejectNote.trim() : rejectReason;
      await queued({ type: "signal", batchId: batch.batch_id, text: `Sekolah tidak menerima kiriman: ${why}`, urgency: "high" });
      setRejectOpen(false); setRejectNote("");
      say("ok", "Kiriman ditandai tidak diterima. Dapur akan mengantar ulang.");
      await loadBatches(); loadSignals(batch.batch_id);
    }, () => say("info", "Sedang mengirim. Tunggu sebentar."));
  }

  function reviewWaste() {
    if (needBatch()) return;
    if (batch.status !== "diterima" && batch.status !== "dihitung") { say("warn", "Hitung sisa dibuka setelah kiriman diterima."); return; }
    const parsed = WasteFormSchema.safeParse(waste);
    if (!parsed.success) { say("warn", "Isi angka 0-100 untuk setiap kuadran."); return; }
    const payload = {};
    for (const [k, v] of Object.entries(parsed.data)) if (v !== null) payload[k] = v;
    if (!Object.keys(payload).length) { say("warn", "Isi sisa Q1-Q4 dulu."); return; }
    setWasteReview(payload);
  }

  async function saveWaste() {
    const payload = wasteReview;
    setWasteReview(null);
    stableIdem(wasteIdemRef);
    return guardedSubmit(spinner, setSpinner, async () => {
      const out = await queued({ type: "waste", batchId: batch.batch_id, payload });
      if (out.offline) { say("warn", "Tidak tersambung. Sisa disimpan di HP dan dikirim nanti."); return; }
      if (out.error) { say("fail", "Gagal menyimpan sisa. Coba lagi."); return; }
      resetIdem(wasteIdemRef); clearDraft("mealqc.sekolah.draft"); setWaste(EMPTY_WASTE);
      const r = out.result || {};
      say("ok", r.status === "dihitung" ? "Sisa tersimpan. Status: Dihitung, siap dijemput sopir." : `Sisa tersimpan (${r.kuadran_terisi ?? Object.keys(payload).length}/4 kuadran). Lengkapi Q1-Q4 agar sopir bisa menjemput.`);
      await loadBatches();
    }, () => say("info", "Sedang mengirim. Tunggu sebentar."));
  }

  async function sendSignal() {
    if (needBatch()) return;
    const text = signalText.trim();
    if (text.length < 3) { say("warn", "Tulis sinyal singkat, minimal 3 huruf."); return; }
    const out = await queued({ type: "signal", batchId: batch.batch_id, text, urgency: signalUrgency });
    if (out.offline) say("warn", "Tidak tersambung. Sinyal disimpan di HP dan dikirim nanti.");
    else if (out.error) say("fail", out.status === 429 ? "Terlalu cepat. Tunggu 30 detik lalu coba lagi." : "Gagal mencatat sinyal. Coba lagi.");
    else { say("ok", "Sinyal tercatat dan diteruskan ke owner."); setSignalText(""); loadSignals(batch.batch_id); }
  }

  async function savePantangan() {
    const ref = siswaRef.trim().toUpperCase();
    if (!/^[A-Z0-9]{4,6}$/.test(ref)) { say("warn", "Kode siswa 4-6 huruf/angka, tanpa nama asli."); return; }
    const kat = KategoriPantanganSchema.safeParse(kategori);
    if (!kat.success) { say("warn", "Pilih kategori."); return; }
    if (pantanganDone.some((p) => p.ref === ref && p.kategori === kat.data)) { say("warn", "Kode siswa ini sudah tercatat dengan kategori yang sama."); return; }
    const out = await queued({ type: "pantangan", siswaRef: ref, kategori: kat.data });
    if (out.offline) say("warn", "Tidak tersambung. Pantangan disimpan di HP dan dikirim nanti.");
    else if (out.error) say("fail", "Gagal menyimpan pantangan. Coba lagi.");
    else { say("ok", `Pantangan ${ref} tercatat.`); setPantanganDone((l) => [{ ref, kategori: kat.data }, ...l]); setSiswaRef(""); }
  }

  async function verify() {
    const locked = (lockedSchool || "").trim();
    if (locked.length < 3) { say("warn", "Pilih sekolah dulu di tab Sekolah."); return; }
    const { result, error, offline } = await verifyOnboarding(locked, slots);
    if (offline) { say("warn", "Tidak tersambung. Coba lagi saat ada sinyal."); return; }
    if (error) { say("fail", "Gagal memverifikasi. Coba lagi."); return; }
    setVerifyResult(result);
  }

  async function doDetail() {
    if (!batchId) { say("warn", "Pilih kiriman dulu."); return; }
    const { result, error } = await getBatch(batchId);
    if (error) { say("fail", "Gagal memuat detail kiriman. Coba lagi."); return; }
    setDetailOut(result || null);
  }
  async function doSiswaAlerts() {
    if (!siswaId.trim()) { say("warn", "Isi kode siswa dulu."); return; }
    const { result, error } = await listSiswaAlerts(siswaId.trim(), batch?.school_id);
    if (error) { say("fail", `Gagal memuat alert: ${error}`); return; }
    const items = result?.items ?? [];
    setSiswaAlerts(items);
    // seen-state per kode siswa (shared/badges): tandai yang tampil sudah dibaca.
    try {
      const ids = items.map((a, i) => String(a.alert_id ?? a.id ?? `${siswaId.trim()}-${i}`));
      markIdsSeen(`siswa:${siswaId.trim()}`, ids);
      setSeenSiswa(countUnseen(ids, readSeenIds(`siswa:${siswaId.trim()}`)));
    } catch { /* abaikan */ }
  }

  function lockSchool(id) {
    const v = id.trim();
    if (v.length < 3) { say("warn", "Pilih sekolah dari daftar dulu."); return; }
    setLockedSchool(v);
    try { localStorage.setItem("mealqc.sekolah.locked", v); } catch { /* abaikan */ }
    setBatchId(""); setSiswaList([]); setSiswaTotal(0);
    const hit = schoolOptions.find((s) => s.id === v);
    const showName = (name?: string) => {
      if (name) setLockedSchoolName(name);
      say("ok", `Gunakan sekolah ini: ${name || v}. Semua tab ikut sekolah ini.`);
    };
    if (hit?.nama) showName(hit.nama);
    else void getSchool(v).then(({ result }) => showName((result as { nama?: string } | undefined)?.nama));
  }
  // Nama sekolah terkunci: dari hasil cari, atau dimuat sekali dari server.
  useEffect(() => {
    if (!lockedSchool || lockedSchoolName) return;
    void getSchool(lockedSchool).then(({ result }) => {
      const n = (result as { nama?: string } | undefined)?.nama;
      if (n) setLockedSchoolName(n);
    }).catch(() => {});
  }, [lockedSchool, lockedSchoolName]);
  async function searchSchools(q) {
    setSchoolQuery(q);
    if (q.trim().length < 2) { setSchoolOptions([]); return; }
    setSchoolBusy(true);
    const { result } = await listSchools(q);
    setSchoolBusy(false);
    setSchoolOptions(Array.isArray((result as { items?: unknown } | undefined)?.items)
      ? ((result as { items: Array<{ id: string; nama: string }> }).items || []).slice(0, 20)
      : []);
  }
  function unlockSchool() {
    setLockedSchool("");
    setLockedSchoolName("");
    try { localStorage.removeItem("mealqc.sekolah.locked"); } catch { /* abaikan */ }
    setBatchId(""); setSiswaList([]); setSiswaTotal(0);
  }

  async function loadSiswaList() {
    if (!lockedSchool) { say("warn", "Kunci sekolah dulu di tab Sekolah."); return; }
    const { result, error, offline } = await listSiswa(lockedSchool);
    if (offline) { say("warn", "Tidak tersambung. Coba lagi saat ada sinyal."); return; }
    if (error) { say("fail", `Gagal memuat siswa: ${error}`); return; }
    setSiswaList(result?.items ?? []);
    setSiswaTotal(result?.total ?? 0);
  }

  async function doRegisterSiswa() {
    if (!lockedSchool) { say("warn", "Kunci sekolah dulu di tab Sekolah."); return; }
    const ref = regRef.trim().toUpperCase();
    if (!/^[A-Z0-9]{4,6}$/.test(ref)) { say("warn", "Kode siswa 4-6 huruf/angka, tanpa nama asli."); return; }
    const out = await registerSiswa(ref, lockedSchool, { kelas: regKelas.trim(), alergi: regAlergi.trim() });
    if (out.offline) { say("warn", "Tidak tersambung. Coba lagi saat ada sinyal."); return; }
    if (out.error) { say("fail", out.status === 409 ? "Kode siswa sudah terdaftar." : `Gagal mendaftar: ${out.error}`); return; }
    setRegRef(""); setRegKelas(""); setRegAlergi("");
    say("ok", `Siswa ${ref} terdaftar di ${lockedSchool}.`);
    void loadSiswaList();
  }

  async function doEnrollFace(siswaRef, withConsent) {
    const out = await enrollSiswaFace(siswaRef, { faceEnrolled: true, consentOrtu: withConsent, evidence: "face:sha256" });
    if (out.offline) { say("warn", "Tidak tersambung. Coba lagi saat ada sinyal."); return; }
    if (out.error) { say("fail", withConsent ? `Gagal enroll: ${out.error}` : "Butuh izin ortu dulu (centang izin)."); return; }
    say("ok", `Wajah ${siswaRef} terdaftar (status saja, foto tidak disimpan).`);
    void loadSiswaList();
  }

  // Foto QC (pola ConfirmSheet sopir): ambil → pratinjau → ulang/pakai → kirim.
  // Offline = file ikut antre (Blob), dikirim ulang dari tab Antrean.
  const fotoRef = useRef(null);
  const [fotoFile, setFotoFile] = useState(null);
  const [fotoPreview, setFotoPreview] = useState("");
  useEffect(() => () => { if (fotoPreview) URL.revokeObjectURL(fotoPreview); }, [fotoPreview]);
  function pickFoto(e) {
    const f = e.target.files?.[0];
    if (!f) return;
    setFotoFile(f);
    setFotoPreview(URL.createObjectURL(f));
  }
  async function sendFoto() {
    if (!batch) { say("warn", "Pilih kiriman dulu."); return; }
    if (!fotoFile) { say("warn", "Ambil foto dulu."); return; }
    const idem = newIdem();
    return guardedSubmit(spinner, setSpinner, async () => {
      const out = await uploadEvidence(batch.batch_id, "photo", fotoFile, idem);
      if (out.offline) {
        await enqueue({ type: "evidence", batchId: batch.batch_id, kind: "photo", blob: fotoFile, idem });
        await refreshQueue();
        say("warn", "Tidak tersambung. Foto disimpan di HP dan dikirim saat sinyal kembali.");
        return;
      }
      if (out.error) { say("fail", "Foto belum terkirim. Coba lagi."); return; }
      setFotoFile(null); setFotoPreview("");
      say("ok", "Foto QC terkirim sebagai bukti kiriman.");
      await loadBatches();
    }, () => say("info", "Sedang mengirim foto. Tunggu sebentar."));
  }

  // Harga: state minim-textfield (cari bahan + tombol angka + stepper, tanpa ketik ID).
  const [priceQuery, setPriceQuery] = useState("");
  const [priceOptions, setPriceOptions] = useState([]);
  const [priceBusy, setPriceBusy] = useState(false);
  const [priceBahan, setPriceBahan] = useState(null);
  const [priceNilai, setPriceNilai] = useState("");
  const [priceResult, setPriceResult] = useState(null);
  const config_MIN_SAMPEL = 3;
  async function searchBahan(q) {
    setPriceQuery(q);
    if (q.trim().length < 2) { setPriceOptions([]); return; }
    setPriceBusy(true);
    const { result } = await listBahan(q);
    setPriceBusy(false);
    const items = Array.isArray(result?.items) ? result.items : [];
    setPriceOptions(items.filter((b) => !q || String(b.nama || "").toLowerCase().includes(q.trim().toLowerCase())).slice(0, 20));
  }
  function pickBahan(b) { setPriceBahan(b); setPriceResult(null); setPriceNilai(b.harga_per_satuan ? String(b.harga_per_satuan) : ""); }
  function stepPrice(d) { setPriceNilai(String(Math.max(0, (Number(priceNilai) || 0) + d))); }
  async function checkPrice() {
    if (!priceBahan || !/^[1-9][0-9]*$/.test(priceNilai)) return;
    const idem = newIdem();
    return guardedSubmit(spinner, setSpinner, async () => {
      const out = await createPriceCheck({ bahan_kode: priceBahan.kode, harga_per_satuan: Number(priceNilai) }, idem);
      if (out.offline) { say("warn", "Tidak tersambung. Cek harga butuh sinyal — coba lagi saat online."); return; }
      if (out.error) { say("fail", "Gagal cek harga. Coba lagi."); return; }
      resetIdem(idemRef);
      setPriceResult(out.result);
      say("ok", out.result?.verdict === "tidak_ada_acuan" ? "Harga tercatat. Belum ada pembanding." : `Verdict: ${out.result?.verdict} (${out.result?.selisih_pct}%).`);
    }, () => say("info", "Sedang mengecek harga. Tunggu sebentar."));
  }
  // QR: foto kode dari papan sekolah, tanpa mengetik. Decode via BarcodeDetector bila ada.
  const qrRef = useRef(null);
  const [qrFile, setQrFile] = useState(null);
  const [qrPreview, setQrPreview] = useState("");
  const [qrCode, setQrCode] = useState("");
  useEffect(() => () => { if (qrPreview) URL.revokeObjectURL(qrPreview); }, [qrPreview]);
  async function pickQr(e) {
    const f = e.target.files?.[0];
    if (!f) return;
    setQrFile(f);
    setQrPreview(URL.createObjectURL(f));
    setQrCode("");
    try {
      const BD = window.BarcodeDetector;
      if (!BD) { setQrCode(""); return; }
      const det = new BD({ formats: ["qr_code"] });
      const bmp = await createImageBitmap(f);
      const found = await det.detect(bmp);
      if (found?.[0]?.rawValue) setQrCode(String(found[0].rawValue).trim());
    } catch { /* abaikan: fallback tempel manual di bawah */ }
  }
  async function redeemQr() {
    const code = (qrCode || "").trim() || (priceQuery || "").trim();
    if (!code) { say("warn", "Kode QR tidak terbaca. Ketik kode dari papan sekolah."); return; }
    const real = code.includes("/kode/") ? code.split("/kode/").pop() : code.includes("kode=") ? code.split("kode=").pop().split("&")[0] : code;
    return guardedSubmit(spinner, setSpinner, async () => {
      const { result, error } = await redeemDeviceLink(real.trim());
      if (error) { say("fail", "Kode tidak berlaku atau sudah dipakai. Minta QR baru."); return; }
      setQrFile(null); setQrPreview(""); setQrCode("");
      lockSchool(result.sekolah.id);
      goTab("beranda");
    }, () => say("info", "Memeriksa kode. Tunggu sebentar."));
  }
  const MAIN_TABS = [["beranda", "Beranda", Home], ["foto", "Foto", Camera], ["harga", "Harga", Wallet], ["riwayat", "Riwayat", History]];
  const inMore = !["beranda", "foto", "harga", "riwayat", "lainnya"].includes(tab);
  const navTab = inMore ? "lainnya" : tab;
  const goTab = (id) => { setTab(id); setMsg(null); try { document.querySelector(".phone-body")?.scrollTo?.(0, 0); } catch { /* abaikan */ } };
  const [queueOpen, setQueueOpen] = useState(false);

  // Daftar kiriman selalu difilter ke sekolah yang dikunci (bila sudah dikunci).
  const visibleBatches = lockedSchool ? batches.filter((b) => b.school_id === lockedSchool) : batches;
  const sorted = useMemo(() => [...visibleBatches].sort((a, b) => String(b.tanggal).localeCompare(String(a.tanggal)) || String(a.school_id).localeCompare(String(b.school_id))), [visibleBatches]);
  const syncText = queue.length ? `${queue.length} menunggu kirim` : online ? "Tersinkron" : "Tanpa sinyal";

  return (
    <div className="phone">
      <ConnectivityBanner online={online} />
      <header className="app-head">
        <div className="app-head-main">
          <h1 className="app-title">{TITLES[tab] || "Beranda"}</h1>
          <span className="app-sub">{lockedSchoolName || lockedSchool || "Pilih sekolah dulu"}</span>
        </div>
        <button type="button" className={`sync-chip${queue.length ? " pending" : ""}`} onClick={() => setQueueOpen(true)} aria-label={`Antrean: ${syncText}`}>
          {queue.length ? <RefreshCw size={16} aria-hidden /> : <span className="dot" aria-hidden />}
          <span>{syncText}</span>
        </button>
      </header>
      <main className="phone-body">
        {NEEDS_BATCH.includes(tab) && (lockedSchool || tab !== "beranda") && (
          <label className="ctx" htmlFor="batch-pick">
            <span className="ctx-label">Kiriman</span>
            <select id="batch-pick" value={batchId} onChange={(e) => { setBatchId(e.target.value); setJumlah(""); setMsg(null); }}>
              <option value="">Pilih kiriman</option>
              {sorted.map((b) => <option key={b.batch_id} value={b.batch_id}>{batchLabel(b)}</option>)}
            </select>
            {!visibleBatches.length && (
              <span className="hint">{lockedSchool ? `Belum ada kiriman untuk ${lockedSchool}.` : "Belum ada kiriman. Daftar muncul setelah dapur memberangkatkan makanan."}</span>
            )}
            {batch && (
              <span className="ctx-meta">{batch.porsi} ompreng · <StatusChip status={batch.status} />{sopirArrived && batch.status === "dikirim" ? <span className="badge info">Sopir sudah tiba</span> : null}</span>
            )}
          </label>
        )}
        {tab === "beranda" && (
          <>
            {!lockedSchool ? (
              <>
                <h2>Sekolah saya</h2>
                <p className="hint">Cari sekolah lalu pilih — tanpa mengetik ID. Semua tab ikut sekolah yang dipilih.</p>
                <label className="field" htmlFor="school-search"><span>Cari nama sekolah</span>
                  <input id="school-search" name="school-search" type="search" placeholder="cth: SDN 05" value={schoolQuery} onChange={(e) => void searchSchools(e.target.value)} autoComplete="off" />
                </label>
                {schoolBusy && <p className="hint">Mencari…</p>}
                {!schoolBusy && schoolQuery.trim().length >= 2 && !schoolOptions.length && (
                  <p className="hint">Tidak ketemu. Coba kata lain, atau periksa ejaan nama sekolah.</p>
                )}
                {!!schoolOptions.length && (
                  <ul className="queue">
                    {schoolOptions.map((s) => (
                      <li key={s.id}>
                        <button className="btn wide" onClick={() => lockSchool(s.id)}>{`${s.nama} · ${s.id}`}</button>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="hint">Punya kode dari papan sekolah? <button className="chip" onClick={() => goTab("pindai")}>Pindai QR</button></p>
              </>
            ) : (
              <>
                <div className="summary">
                  <span className="summary-school">{lockedSchoolName || lockedSchool}</span>
                  <span className="summary-meta">{`${visibleBatches.length} kiriman · ${siswaTotal} siswa`}</span>
                  <button className="chip" onClick={unlockSchool}>Ganti sekolah</button>
                </div>
                <h2>Kiriman hari ini</h2>
                {!batch
                  ? <p className="hint">Pilih kiriman di atas, lalu pakai tombol tugas.</p>
                  : <p className="hint">{`${batch.porsi} ompreng · `}<StatusChip status={batch.status} /></p>}
                <div className="task-grid">
                  <button className="btn primary" disabled={!batch} onClick={() => goTab("terima")}><PackageCheck size={18} aria-hidden /> Terima</button>
                  <button className="btn" disabled={!batch} onClick={() => goTab("hitung")}><PieChart size={18} aria-hidden /> Hitung sisa</button>
                  <button className="btn" disabled={!batch} onClick={() => goTab("foto")}><Camera size={18} aria-hidden /> Foto QC</button>
                </div>
              </>
            )}
          </>
        )}
        {tab === "riwayat" && (
          <>
            <p className="hint">Antrean kirim + sinyal kiriman terpilih.</p>
            <div className="offline" role="status">
              <span>{queue.length ? `${queue.length} data menunggu dikirim` : "Semua data sudah terkirim."}</span>
              <button className="btn" onClick={() => void sync()} disabled={!queue.length}>Kirim ulang</button>
            </div>
            {!queue.length && <p className="hint">Tidak ada data menunggu. Data baru masuk antrean hanya saat sinyal hilang.</p>}
            <ul className="queue">
              {queue.map((q) => (
                <li key={q.id}>{`${TYPE_LABEL[q.type] || "Data"} · ${fmt(q.created_at)}${q.attempts ? ` · dicoba ${q.attempts}x` : ""}`}</li>
              ))}
            </ul>
            <h2>Sinyal kiriman ini</h2>
            {!batch && <p className="hint">Pilih kiriman di Beranda untuk melihat dan mencatat sinyal.</p>}
            {batch && !signals.length && <p className="hint">Belum ada sinyal untuk kiriman ini.</p>}
            {signals.map((s, i) => (
              <article key={s.signal_id ?? i} className="signal">
                <span className="badge info">{s.source === "sopir" ? "Sopir" : s.source === "sekolah" ? "Sekolah" : "Lainnya"}</span>
                <p>{s.text}</p>
                <p className="hint">{fmt(s.created_at)}</p>
              </article>
            ))}
          </>
        )}

        {tab === "siswa" && (
          <>
            {!lockedSchool
              ? <p className="hint">Kunci sekolah dulu di Beranda.</p>
              : (
                <>
                  <p className="hint">Tanpa nama asli — identitas = kode siswa. Foto wajah tidak disimpan.</p>
                  <label className="field" htmlFor="reg-ref"><span>Kode siswa baru</span><input id="reg-ref" name="reg-ref" type="text" placeholder="AB12" maxLength={6} autoCapitalize="characters" value={regRef} onChange={(e) => setRegRef(e.target.value.toUpperCase())} /></label>
                  <label className="field" htmlFor="reg-kelas"><span>Kelas</span><input id="reg-kelas" name="reg-kelas" type="text" placeholder="3A" maxLength={32} value={regKelas} onChange={(e) => setRegKelas(e.target.value)} /></label>
                  <label className="field" htmlFor="reg-alergi"><span>Alergi (opsional)</span><input id="reg-alergi" name="reg-alergi" type="text" placeholder="kacang" maxLength={200} value={regAlergi} onChange={(e) => setRegAlergi(e.target.value)} /></label>
                  <label className="check"><input type="checkbox" checked={consentOrtu} onChange={() => setConsentOrtu((v) => !v)} /> Izin ortu untuk wajah (wajib sebelum daftar wajah)</label>
                  <button className="btn primary" onClick={() => void doRegisterSiswa()}>Daftarkan siswa</button>
                  <h2>Daftar ({siswaTotal} siswa)</h2>
                  <button className="btn" onClick={() => void loadSiswaList()}>Muat daftar</button>
                  <ul className="queue">
                    {siswaList.map((s) => (
                      <li key={s.siswa_ref} className="row">
                        <span>{`${s.siswa_ref} · ${s.kelas || "-"} · ${s.face_enrolled ? "wajah ✓" : "wajah ✗"}`}</span>
                        {!s.face_enrolled && (
                          <button className="chip tap" onClick={() => void doEnrollFace(s.siswa_ref, consentOrtu)}>Daftar wajah</button>
                        )}
                      </li>
                    ))}
                  </ul>
                </>
              )}
          </>
        )}

        {tab === "terima" && (
          <>
            <p className="hint">Urutan: terima kiriman, hitung sisa, lalu sopir menjemput ompreng.</p>
            {batch?.status === "dikirim" ? (
              <>
                <label className="field"><span>Jumlah ompreng diterima</span>
                  <input type="number" inputMode="numeric" min="0" value={jumlah} onChange={(e) => setJumlah(e.target.value.replace(/[^0-9]/g, ""))} />
                </label>
                {lack > 0 && <p className="msg warn">{`Kurang ${lack} dari kiriman. Kekurangan akan dilaporkan ke owner, jangan diambil dari kiriman lain.`}</p>}
                <button className="btn primary" onClick={() => void receive()} disabled={spinner}>Terima kiriman</button>
                <button className="btn danger" onClick={() => setRejectOpen((v) => !v)} aria-expanded={rejectOpen}>Tidak diterima</button>
                {rejectOpen && (
                  <div className="card">
                    <label className="field"><span>Alasan</span>
                      <select value={rejectReason} onChange={(e) => setRejectReason(e.target.value)}>{REJECT.map((r) => <option key={r}>{r}</option>)}</select>
                    </label>
                    {rejectReason === "Lainnya" && <label className="field"><span>Keterangan</span><textarea rows={2} value={rejectNote} onChange={(e) => setRejectNote(e.target.value)} /></label>}
                    <button className="btn danger" onClick={() => void reject()} disabled={spinner}>Kirim penolakan</button>
                  </div>
                )}
              </>
            ) : batch ? (
              <p className="hint">{batch.status === "tidak_diterima" ? "Kiriman ini ditolak. Tunggu dapur mengantar ulang." : "Kiriman ini sudah diterima. Lanjut ke tab Hitung."}</p>
            ) : <p className="hint">Pilih kiriman di atas.</p>}
          </>
        )}

        {tab === "hitung" && (
          <>
            <p className="hint">Isi sisa per kuadran dalam persen. Sisa tinggi diteruskan ke owner sebagai sinyal, bukan vonis selera.</p>
            <div className="qgrid">
              {Object.entries(waste).map(([k, v]) => (
                <label key={k} className="field" htmlFor={`waste-${k}`}><span>{`${k} (%)`}</span>
                  <input id={`waste-${k}`} name={`waste-${k}`} type="number" inputMode="numeric" min="0" max="100" value={v} onChange={(e) => setWaste({ ...waste, [k]: e.target.value })} />
                </label>
              ))}
            </div>
            <button className="btn primary" onClick={reviewWaste} disabled={spinner}>Simpan hitungan</button>
            {batch?.status === "tidak_diterima" && <p className="hint">Kiriman ditolak, tidak perlu menghitung.</p>}
          </>
        )}

        {tab === "foto" && (
          <>
            <p className="hint">Foto porsi sebagai bukti kiriman. Foto disimpan offline bila sinyal lemah, dikirim otomatis saat online.</p>
            {!batch
              ? <p className="hint">Pilih kiriman dulu di atas.</p>
              : (
                <>
                  <p className="hint">{`${batch.school_id} · ${fmtDay(batch.tanggal)} · ${batch.porsi} ompreng`}</p>
                  {!fotoPreview ? (
                    <button className="btn primary" onClick={() => fotoRef.current?.click()}><Camera size={18} aria-hidden /> Ambil foto</button>
                  ) : (
                    <>
                      <img src={fotoPreview} alt="Pratinjau foto QC" style={{ width: "100%", borderRadius: 12 }} />
                      <div className="sheet-actions">
                        <button className="btn" onClick={() => { setFotoFile(null); setFotoPreview(""); }}>Ulang</button>
                        <button className="btn primary" onClick={() => void sendFoto()} disabled={spinner}>Gunakan foto</button>
                      </div>
                    </>
                  )}
                  <input ref={fotoRef} type="file" accept="image/*" capture="environment" hidden onChange={pickFoto} />
                </>
              )}
          </>
        )}

        {tab === "harga" && (
          <>
            {!lockedSchool ? (
              <p className="hint">Pilih sekolah dulu di Beranda.</p>
            ) : !priceBahan ? (
              <>
                <p className="hint">Pilih bahan, lalu nilai harga — tanpa mengetik ID. Pemasok opsional.</p>
                <label className="field" htmlFor="bahan-search"><span>Cari bahan</span>
                  <input id="bahan-search" name="bahan-search" type="search" placeholder="cth: beras" value={priceQuery} onChange={(e) => void searchBahan(e.target.value)} autoComplete="off" />
                </label>
                {priceBusy && <p className="hint">Mencari…</p>}
                {!priceBusy && priceQuery.trim().length >= 2 && !priceOptions.length && (
                  <p className="hint">Katalog bahan belum berisi kata itu. Minta dapur menambah bahan, lalu coba lagi.</p>
                )}
                {!!priceOptions.length && (
                  <ul className="queue">
                    {priceOptions.map((b) => (
                      <li key={b.kode}>
                        <button className="btn wide" onClick={() => pickBahan(b)}>{`${b.nama} · Rp${Number(b.harga_per_satuan || 0).toLocaleString("id-ID")}/${b.satuan}`}</button>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            ) : (
              <>
                <p className="hint">{`${priceBahan.nama} · satuan ${priceBahan.satuan}`}{priceBahan.harga_per_satuan ? ` · katalog Rp${Number(priceBahan.harga_per_satuan).toLocaleString("id-ID")}` : ""} <button className="chip" onClick={() => { setPriceBahan(null); setPriceResult(null); setPriceQuery(""); }}>Ganti bahan</button></p>
                <div className="qgrid">
                  {[10000, 15000, 20000, 25000, 30000, 40000, 50000, 75000].map((n) => (
                    <button key={n} className={`btn${priceNilai === String(n) ? " on" : ""}`} onClick={() => setPriceNilai(String(n))}>{`Rp${n.toLocaleString("id-ID")}`}</button>
                  ))}
                </div>
                <div className="stepper">
                  <button type="button" className="btn ghost" onClick={() => stepPrice(-1000)} aria-label="Kurangi seribu">−1rb</button>
                  <input id="price-value" name="price-value" inputMode="numeric" value={priceNilai} onChange={(e) => setPriceNilai(e.target.value.replace(/[^0-9]/g, ""))} aria-label="Harga per satuan (rupiah)" placeholder="cth: 42000" />
                  <button type="button" className="btn ghost" onClick={() => stepPrice(1000)} aria-label="Tambah seribu">+1rb</button>
                </div>
                {priceNilai && !/^[1-9][0-9]*$/.test(priceNilai) && <p className="msg warn">Isi harga dalam rupiah, angka saja.</p>}
                <button className="btn primary" disabled={spinner || !/^[1-9][0-9]*$/.test(priceNilai)} onClick={() => void checkPrice()}>Cek harga</button>
                {priceResult && (
                  <div className="card" role="status">
                    {priceResult.verdict === "tidak_ada_acuan" ? (
                      <><h2>Belum ada pembanding</h2><p className="hint">Harga tercatat. Butuh {config_MIN_SAMPEL} nota pembanding sebelum sistem bisa menilai wajar atau tidak.</p></>
                    ) : (
                      <><h2>{priceResult.verdict === "wajar" ? "Harga wajar" : priceResult.verdict === "di_atas_batas" ? "Di atas acuan" : "Di bawah acuan"}</h2>
                      <dl className="facts">
                        <div><dt>Harga Anda</dt><dd>{`Rp${Number(priceNilai).toLocaleString("id-ID")}`}</dd></div>
                        <div><dt>Acuan</dt><dd>{`Rp${Number(priceResult.acuan.median).toLocaleString("id-ID")}`}</dd></div>
                        <div><dt>Selisih</dt><dd>{`${priceResult.selisih_pct}%`}</dd></div>
                        <div><dt>Batas wajar</dt><dd>{`${priceResult.batas_wajar_pct}%`}</dd></div>
                      </dl>
                      <p className="hint">{priceResult.penjelasan}</p></>
                    )}
                  </div>
                )}
              </>
            )}
          </>
        )}

        {tab === "pindai" && (
          <>
            <p className="hint">Arahkan kamera ke QR dari papan sekolah atau layar dapur. Kode terisi otomatis, tanpa mengetik.</p>
            {!qrPreview ? (
              <>
                <button className="btn primary" onClick={() => qrRef.current?.click()}>Pindai QR (buka kamera)</button>
                <label className="field" htmlFor="qr-manual"><span>Kode manual (bila kamera tak bisa membaca)</span>
                  <input id="qr-manual" name="qr-manual" type="text" placeholder="Tempel kode dari papan sekolah" value={qrCode} onChange={(e) => setQrCode(e.target.value.trim())} autoComplete="off" />
                </label>
                <button className="btn" disabled={!qrCode.trim() || spinner} onClick={() => void redeemQr()}>Gunakan kode ini</button>
              </>
            ) : (
              <>
                <img src={qrPreview} alt="Pratinjau QR" style={{ width: "100%", borderRadius: 12 }} />
                <p className="hint">Kode: {qrCode || "tidak terbaca"}</p>
                {!qrCode && (
                  <label className="field" htmlFor="qr-manual-2"><span>Kode manual</span>
                    <input id="qr-manual-2" name="qr-manual-2" type="text" placeholder="Ketik kode dari papan sekolah" value={qrCode} onChange={(e) => setQrCode(e.target.value.trim())} autoComplete="off" />
                  </label>
                )}
                <div className="sheet-actions">
                  <button className="btn" onClick={() => { setQrFile(null); setQrPreview(""); setQrCode(""); }}>Ulang</button>
                  <button className="btn primary" disabled={!qrCode || spinner} onClick={() => void redeemQr()}>Gunakan sekolah ini</button>
                </div>
              </>
            )}
            <input ref={qrRef} type="file" accept="image/*" capture="environment" hidden onChange={pickQr} />
          </>
        )}

        {tab === "tentang" && (
          <>
            <p className="hint">Meal QC · QC makanan dan ketertelusuran bahan MBG.</p>
            <ul className="queue">
              <li>Data observasi, bukan vonis: foto bukan bukti gizi, sisa bukan bukti selera.</li>
              <li>Antrean offline: data disimpan di HP, dikirim otomatis saat online.</li>
              <li>Bahasa: aplikasi ini berbahasa Indonesia; pilihan EN tersedia untuk staf pendamping.</li>
            </ul>
            <h2>Bahasa</h2>
            <LangSwitch />
            <AppFooter />
          </>
        )}

        {tab === "lainnya" && (
          <div className="groups">
            {MORE_GROUPS.map(([group, items]) => (
              <section key={group} className="group" aria-labelledby={`g-${group}`}>
                <h2 id={`g-${group}`} className="group-title">{group}</h2>
                <ul className="group-list">
                  {items.map(([Icon, id, label, desc]) => (
                    <li key={id}>
                      <button className="row-btn" onClick={() => goTab(id)}>
                        <Icon size={20} aria-hidden className="row-ico" />
                        <span className="row-text"><strong>{label}</strong><small>{desc}</small></span>
                        <ChevronRight size={18} aria-hidden className="row-chev" />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}

        {tab === "pantangan" && (
          <>
            <p className="hint">Pakai kode siswa (4-6 huruf/angka). Tanpa nama asli, demi privasi.{lockedSchool ? ` Sekolah: ${lockedSchool}.` : ""}</p>
            {!lockedSchool && <p className="msg warn">Kunci sekolah dulu di Beranda agar pantangan tercatat untuk sekolah yang benar.</p>}
            <label className="field" htmlFor="pantangan-ref"><span>Kode siswa</span><input id="pantangan-ref" name="pantangan-ref" type="text" placeholder="AB12" maxLength={6} autoCapitalize="characters" value={siswaRef} onChange={(e) => setSiswaRef(e.target.value.toUpperCase())} /></label>
            <label className="field" htmlFor="pantangan-kategori"><span>Kategori</span>
              <select id="pantangan-kategori" name="pantangan-kategori" value={kategori} onChange={(e) => setKategori(e.target.value)}>{KATEGORI.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
            </label>
            {kategori === "alergi" && <p className="msg warn">Alergi wajib dicek sebelum makanan dibagikan.</p>}
            <button className="btn primary" onClick={() => void savePantangan()}>Simpan pantangan</button>
            <h2>Tercatat di perangkat ini</h2>
            {!pantanganDone.length ? <p className="hint">Belum ada pantangan. Tambahkan kode siswa yang punya alergi atau pantangan.</p> : (
              <ul className="queue">{pantanganDone.map((p) => <li key={`${p.ref}-${p.kategori}`}>{`${p.ref} · ${(KATEGORI.find(([v]) => v === p.kategori) || [0, p.kategori])[1]}`}</li>)}</ul>
            )}
          </>
        )}

        {tab === "pesan-suara" && (
          <>
            <p className="hint">Rekam laporan suara ke dapur. Audio di-queue ke perangkat bila offline; STT tetap di server.</p>
            {VoiceMod ? <VoiceMod.AudioRecorder /> : (
              <button className="btn primary" onClick={() => void lazyImportVoice().then(setVoiceMod)}>Buka perekam suara</button>
            )}
          </>
        )}

        {tab === "tanya-sop" && (
          <>
            <p className="hint">Jawaban bersitasi dari SOP dapur. Bila korpus belum ada, sistem mengatakannya terus terang.</p>
            <div className="chat" role="log" aria-live="polite">
              {chatMsgs.map((m, i) => (
                <div key={i} className={`bubble ${m.from}`}>
                  {m.text}
                  {m.cite ? <div className="bubble-cite">Sumber: {m.cite}</div> : null}
                </div>
              ))}
            </div>
            <label className="field" htmlFor="sop-q"><span>Pertanyaan</span>
              <textarea id="sop-q" name="sop-q" rows={2} value={chatText} onChange={(e) => setChatText(e.target.value)} placeholder="Contoh: bolehkah menu ini untuk siswa alergi kacang?" />
            </label>
            <button className="btn primary" disabled={chatBusy || !chatText.trim()} onClick={async () => {
              const q = chatText.trim(); if (!q) return;
              setChatMsgs((m) => [...m, { from: "user", text: q }]); setChatText(""); setChatBusy(true);
              const { result, error } = await askCopilot(q);
              const j = result || {};
              const ans = (j && (j.answer || j.text)) || (error
                ? (["db_unavailable", "corpus_unavailable"].includes(error)
                  ? "Jawaban SOP belum tersedia. Minta dapur menambahkan dokumen SOP, lalu tanya lagi."
                  : "Tidak bisa menghubungi layanan SOP. Coba lagi saat sinyal ada.")
                : "Tidak ada jawaban.");
              setChatMsgs((m) => [...m, { from: "ai", text: ans, cite: (j.citations || [])[0] }]);
              setChatBusy(false);
            }}>{chatBusy ? "Menunggu jawaban…" : "Kirim"}</button>
          </>
        )}

        {tab === "detail" && (
          <>
            <p className="hint">Sekolah hanya membaca kiriman miliknya sendiri.</p>
            <button className="btn primary" onClick={() => void doDetail()}>Muat detail</button>
            {detailOut && (
              <dl className="kv">
                {[["Kiriman", detailOut.batch_id], ["Dapur (SPPG)", detailOut.sppg_id], ["Sekolah", detailOut.school_id],
                  ["Tanggal", detailOut.tanggal], ["Porsi dikirim", detailOut.porsi], ["Diterima", detailOut.jumlah_diterima],
                  ["Dibalikin", detailOut.jumlah_dibalikin], ["Status", (STATUS[detailOut.status] || [detailOut.status])[0]],
                  ["Dibuat", fmt(detailOut.created_at)]].map(([k, v]) => (
                  <div key={k}><dt>{k}</dt><dd>{v === null || v === undefined || v === "" ? "—" : String(v)}</dd></div>
                ))}
              </dl>
            )}
          </>
        )}

        {tab === "alert" && (
          <>
            <p className="hint">Hanya alert untuk siswa di sekolah ini. Tanpa nama asli.</p>
            <label className="field" htmlFor="alert-ref"><span>Kode siswa</span><input id="alert-ref" name="alert-ref" type="text" placeholder="AB12" autoCapitalize="characters" value={siswaId} onChange={(e) => setSiswaId(e.target.value.toUpperCase())} /></label>
            <label className="field" htmlFor="alert-school"><span>Sekolah (dari kiriman terpilih)</span><input id="alert-school" name="alert-school" type="text" value={batch?.school_id ?? ""} readOnly /></label>
            <button className="btn primary" onClick={() => void doSiswaAlerts()}>Muat alert{seenSiswa ? ` (${seenSiswa} baru)` : ""}</button>
            {!siswaAlerts.length ? <p className="hint">Belum ada alert.</p> : siswaAlerts.map((a, i) => <p key={i} className="hint">{String(a.pesan ?? a.text ?? "")} · {fmt(a.created_at)}</p>)}
          </>
        )}

        {tab === "daftar" && (
          <>
            <p className="hint">Empat foto wajib ada. Sekolah: {lockedSchoolName || lockedSchool || "pilih dulu di Beranda"}.</p>
            <fieldset className="slots">
              <legend className="hint">Centang foto yang sudah ada</legend>
              {["Bangunan", "Depan sekolah", "Kantin", "Operator MBG"].map((l, i) => (
                <label key={l} className="check"><input type="checkbox" checked={slots[i]} onChange={() => setSlots(slots.map((s, j) => (j === i ? !s : s)))} /> {`Foto ${l.toLowerCase()}`}</label>
              ))}
            </fieldset>
            <button className="btn primary" onClick={() => void verify()}>Periksa kelengkapan</button>
            {verifyResult && (verifyResult.verified
              ? <p className="msg ok">Lengkap ✓ Siap disetujui admin.</p>
              : <p className="msg warn">{`Belum lengkap: ${(verifyResult.missing || []).join(", ")}`}</p>)}
          </>
        )}

        {msg && <p className={`msg ${msg.tone}`} role="status">{msg.text}</p>}
        <p className="hint foot">Data masuk antrean dulu, aman saat sinyal buruk.</p>
      </main>

      <nav className="bottomnav" aria-label="Menu utama">
        {MAIN_TABS.map(([id, label, Icon]) => (
          <button key={id} type="button" className={`btn${navTab === id ? " on" : ""}`} aria-current={navTab === id ? "page" : undefined} onClick={() => goTab(id)}>
            <Icon size={20} aria-hidden /><span>{label}</span>
          </button>
        ))}
        <button type="button" className={`btn${navTab === "lainnya" ? " on" : ""}`} aria-current={navTab === "lainnya" ? "page" : undefined} onClick={() => goTab("lainnya")}>
          <MoreHorizontal size={20} aria-hidden /><span>Lainnya</span>
        </button>
      </nav>

      {queueOpen && (
        <div className="sheet-backdrop" role="presentation" onClick={() => setQueueOpen(false)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="q-title" onClick={(e) => e.stopPropagation()}>
            <h2 id="q-title">Antrean kirim</h2>
            <p className="hint">{queue.length ? `${queue.length} data menunggu dikirim.` : "Semua data sudah terkirim."}</p>
            {!!queue.length && (
              <ul className="queue">{queue.map((q) => <li key={q.id}>{`${TYPE_LABEL[q.type] || "Data"} · ${fmt(q.created_at)}`}</li>)}</ul>
            )}
            <div className="sheet-actions">
              <button className="btn" onClick={() => setQueueOpen(false)}>Tutup</button>
              <button className="btn primary" onClick={() => void sync()} disabled={!queue.length}>Kirim ulang</button>
            </div>
          </div>
        </div>
      )}

      {wasteReview && (
        <div className="sheet-backdrop" role="presentation" onClick={() => setWasteReview(null)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="w-title" onClick={(e) => e.stopPropagation()}>
            <h2 id="w-title">Simpan hitungan sisa?</h2>
            <p className="hint">{batch ? `${batch.school_id} · ${fmtDay(batch.tanggal)}` : ""}</p>
            <dl className="facts">{Object.entries(wasteReview).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{`${v}%`}</dd></div>)}</dl>
            <p className="hint">Setelah disimpan, perubahan tercatat di jejak audit.</p>
            <div className="sheet-actions">
              <button className="btn" onClick={() => setWasteReview(null)}>Periksa lagi</button>
              <button className="btn primary" onClick={() => void saveWaste()}>Simpan</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
