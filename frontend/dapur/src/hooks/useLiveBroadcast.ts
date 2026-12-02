// Hook siaran live persisten: stream + interval hidup di level App,
// jadi pindah tab tidak menghentikan kirim frame. Satu video element
// (ref bersama) dirender ulang di tab Pantau tanpa memutus stream.
import { useEffect, useRef, useState } from "react";
import { publishWhip } from "@shared/cctv/whip";
import { cctvLog } from "@shared/cctv/debugLog";

const API_KEY =
  (import.meta as unknown as { env?: Record<string, string> }).env
    ?.VITE_API_KEY || "dev-admin-token";

function apiKey(): string {
  return localStorage.getItem("mealqc.apiKey") || API_KEY;
}

export function useLiveBroadcast(cameraId = "cctv") {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [on, setOn] = useState(false);
  const [err, setErr] = useState("");
  const [sent, setSent] = useState(0);
  const [lastAt, setLastAt] = useState("");
  const [liveMode, setLiveMode] = useState<"frame" | "whip">("frame");
  const whipRef = useRef<{ close: () => void } | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const onRef = useRef(false);
  // ID siaran aktif (bisa diganti via dialog sebelum mulai; tidak berubah
  // saat siaran jalan — ganti ID = hentikan dulu).
  const camRef = useRef(cameraId);
  camRef.current = cameraId;

  // Tempel stream ke <video> yang sedang terpasang (setiap pindah tab).
  function attach() {
    const v = videoRef.current;
    const s = streamRef.current;
    if (v && s && v.srcObject !== s) {
      v.srcObject = s;
      void v.play().catch(() => {});
    }
  }

  async function tick() {
    const v = videoRef.current;
    if (!v || v.videoWidth === 0) return;
    // Bukti 429: timestamp tiap tick + id interval (ganda = 2 timer jalan).
    cctvLog("dapur", "frame-tick", { cameraId: camRef.current, timer: timerRef.current ? "ada" : "tidak", t: new Date().toISOString() });
    const w = 480;
    const h = Math.max(1, Math.round((v.videoHeight * w) / v.videoWidth));
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    c.getContext("2d")?.drawImage(v, 0, 0, w, h);
    const blob = await new Promise<Blob | null>((res) =>
      c.toBlob((b) => res(b), "image/jpeg", 0.7));
    if (!blob) return;
    const fd = new FormData();
    fd.append("file", blob, `live-${Date.now()}.jpg`);
    fd.append("mode", "monitoring");
    fd.append("camera_id", camRef.current);
    const r = await fetch("/v1/qc/photos", {
      method: "POST",
      headers: { "X-Api-Key": apiKey() },
      body: fd,
    }).catch(() => null);
    if (r?.ok) {
      setSent((n) => n + 1);
      setLastAt(new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" }));
      cctvLog("dapur", "frame-terkirim", { cameraId: camRef.current, t: new Date().toISOString() });
    } else if (r && r.status !== 429) {
      setErr(`Gagal kirim frame: HTTP ${r.status}`);
      cctvLog("dapur", "frame-gagal", { http: r.status });
    } else if (r?.status === 429) {
      // Bukti 429: Retry-After server + jeda sejak kirim sukses terakhir.
      const ra = r.headers.get("Retry-After");
      cctvLog("dapur", "frame-429-tunggu", { retryAfter: ra, t: new Date().toISOString() });
    }
  }

  async function start(mode: "frame" | "whip" = "frame") {
    setErr("");
    cctvLog("dapur", "siaran-mulai", { mode, cameraId: camRef.current });
    if (onRef.current) {
      // Bukti start-ganda: tombol dipencet 2x tanpa stop.
      cctvLog("dapur", "siaran-sudah-jalan-abaikan", { mode, liveMode });
      return;
    }
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "environment" },
      });
      streamRef.current = s;
      onRef.current = true;
      setOn(true);
      setLiveMode(mode);
      attach();
      if (mode === "whip") {
        // Publish WebRTC langsung ke MediaMTX; backend hanya memberi URL.
        const key = apiKey();
        const r = await fetch(`/v1/cameras/${encodeURIComponent(camRef.current)}/publish`, {
          headers: { "X-Api-Key": key },
        }).catch(() => null);
        const j = (await r?.json().catch(() => null)) as { whip_url?: string } | null;
        if (!j?.whip_url) throw new Error("URL publish tidak ada");
        const ctl = new AbortController();
        abortRef.current = ctl;
        whipRef.current = await publishWhip(s, j.whip_url, ctl.signal);
        setSent(1);
        setLastAt("WHIP live");
        return;
      }
      void tick();
      timerRef.current = setInterval(() => void tick(), 10000);
    } catch {
      setErr("Kamera tidak tersedia. Izinkan akses kamera di browser.");
      cctvLog("dapur", "kamera-ditolak", {});
    }
  }

  function stop() {
    cctvLog("dapur", "siaran-berhenti", { terkirim: sent });
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    try { abortRef.current?.abort(); } catch { /* abaikan */ }
    abortRef.current = null;
    whipRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    onRef.current = false;
    setOn(false);
  }

  // Bersihkan hanya saat App unmount (tutup tab browser), bukan pindah tab.
  useEffect(() => () => {
    if (timerRef.current) clearInterval(timerRef.current);
    try { abortRef.current?.abort(); } catch { /* abaikan */ }
    streamRef.current?.getTracks().forEach((t) => t.stop());
  }, []);

  return { videoRef, on, err, sent, lastAt, liveMode, start, stop, attach };
}
