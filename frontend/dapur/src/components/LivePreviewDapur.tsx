// Live preview dapur: kamera HP -> frame JPEG berkala -> POST /v1/qc/photos
// mode=monitoring (tanpa inference, tanpa verdict). Owner melihatnya lewat
// GET /v1/cameras/discover (status live) + galeri frames.
// Kontrak backend: JPEG <= 300KB, >= 5 dtk per kamera (429 bila lebih cepat).
import { useEffect, useRef, useState } from "react";

const API_KEY =
  (import.meta as unknown as { env?: Record<string, string> }).env
    ?.VITE_API_KEY || "dev-admin-token";

function apiKey(): string {
  return localStorage.getItem("mealqc.apiKey") || API_KEY;
}

export function LivePreviewDapur({ cameraId = "cctv" }: { cameraId?: string }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [on, setOn] = useState(false);
  const [err, setErr] = useState("");
  const [sent, setSent] = useState(0);
  const [lastAt, setLastAt] = useState("");

  async function start() {
    setErr("");
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "environment" },
      });
      streamRef.current = s;
      if (videoRef.current) {
        videoRef.current.srcObject = s;
        await videoRef.current.play().catch(() => {});
      }
      setOn(true);
      const tick = async () => {
        const v = videoRef.current;
        if (!v || v.videoWidth === 0) return;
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
        fd.append("camera_id", cameraId);
        const r = await fetch("/v1/qc/photos", {
          method: "POST",
          headers: { "X-Api-Key": apiKey() },
          body: fd,
        }).catch(() => null);
        if (r?.ok) {
          setSent((n) => n + 1);
          setLastAt(new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" }));
        } else if (r && r.status !== 429) {
          setErr(`Gagal kirim frame: HTTP ${r.status}`);
        }
      };
      void tick();
      // 10 dtk: aman dari batas 429 (5 dtk) + hemat baterai/kuota.
      timerRef.current = setInterval(() => void tick(), 10000);
    } catch {
      setErr("Kamera tidak tersedia. Izinkan akses kamera di browser.");
    }
  }

  function stop() {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setOn(false);
  }

  useEffect(() => () => stop(), []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section className="card" aria-label="Siaran live dapur">
      <h2>Siaran live dapur</h2>
      <p className="hint">Kamera HP dapur dikirim sebagai frame pemantauan (bukan bukti QC). Owner melihatnya di halaman Pantau dapur.</p>
      <video ref={videoRef} muted playsInline style={{ width: "100%", maxHeight: 240, background: "#000", borderRadius: 8 }} aria-label="Pratinjau kamera dapur" />
      <p style={{ marginTop: 8 }}>
        {!on ? (
          <button className="btn primary" onClick={() => void start()}>Mulai siaran</button>
        ) : (
          <button className="btn" onClick={stop}>Hentikan siaran</button>
        )}
      </p>
      {sent > 0 && <p className="hint" role="status">{`${sent} frame terkirim · terakhir ${lastAt}`}</p>}
      {err && <p className="hint" role="alert">{err}</p>}
    </section>
  );
}
