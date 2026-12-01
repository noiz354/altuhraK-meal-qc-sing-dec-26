// AT-07: tile HLS dari MediaMTX + snapshot JPEG (ADR-0005) + galeri +
// alert manual. Tanpa penilaian orang (P4). Flag live_monitor: OFF = 0 byte
// (hls.js dimuat lazy di consumer via @shared/camera/HlsPlayer).
// Camera & stream di-provided oleh consumer (CctvPage/DapurLiveCctv).

import { useEffect, useRef, useState } from "react";
import { HlsPlayer } from "@shared/camera/HlsPlayer";

export type StreamState = "live" | "offline" | "idle";
export const LABEL = "Pemantauan — bukan bukti QC";
export const REFRESH_S = 10; // polling snapshot JPEG (T1)

export function hlsUrlFor(cameraId: string): string {
  // MediaMTX HLS per kamera. Dev: /hls diproxy ke :8888 (vite.config);
  // prod: VITE_HLS_BASE menunjuk host MediaMTX langsung.
  const base =
    (import.meta as unknown as { env?: Record<string, string> }).env
      ?.VITE_HLS_BASE || "/hls";
  return `${base.replace(/\/$/, "")}/${encodeURIComponent(cameraId)}/playlist.m3u8`;
}

export function snapshotUrlFor(cameraId: string): string {
  return `/v1/qc/live/${encodeURIComponent(cameraId)}.jpg`;
}

export function mjpegUrlFor(cameraId: string): string {
  return `/v1/qc/live/${encodeURIComponent(cameraId)}.mjpeg`;
}

export function liveEventsUrlFor(cameraId: string): string {
  return `/v1/qc/live/${encodeURIComponent(cameraId)}/events`;
}

export function galleryUrlFor(frameId: string): string {
  return `/v1/qc/live/frames/${encodeURIComponent(frameId)}.jpg`;
}

export function feedKey(apiKey: string, hls: string, jpg: string): string {
  return `${apiKey}|${hls}|${jpg}`;
}

type Props = {
  cameraId: string;
  hlsUrl?: string;
  jpgUrl?: string;
  apiKey?: string;
};

export function LiveTile({ cameraId, hlsUrl, jpgUrl, apiKey }: Props) {
  const [hlsError, setHlsError] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<string | null>(null);
  const [fails, setFails] = useState(0);
  const [lastOkAt, setLastOkAt] = useState(0);
  const lastOkRef = useRef(0);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // Snapshot T1 polling sequential (menunggu respons sebelumnya selesai).
  useEffect(() => {
    if (!jpgUrl) return;
    let closed = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const poll = async () => {
      try {
        const r = await fetch(jpgUrl, {
          headers: apiKey ? { "X-Api-Key": apiKey } : {},
        });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const blob = await r.blob();
        if (!closed && mounted.current) {
          setSnapshot(URL.createObjectURL(blob));
          lastOkRef.current = Date.now();
          setLastOkAt(lastOkRef.current);
          setFails(0);
        }
      } catch (e) {
        if (closed) return;
        setFails((f) => f + 1);
      } finally {
        if (!closed) timer = setTimeout(poll, REFRESH_S * 1000);
      }
    };
    void poll();
    return () => {
      closed = true;
      if (timer) clearTimeout(timer);
    };
  }, [jpgUrl, apiKey]);

  const offline = fails >= 3;
  const snapshotSrc = snapshot ?? undefined;
  const primary = hlsError ? snapshotSrc : hlsUrl ?? snapshotSrc;

  return (
    <article className="camera-card" aria-label={`Kamera ${cameraId}`}>
      <div className="video-frame">
        {primary ? (
          <HlsPlayer
            playerSrc={primary}
            onError={(e) => {
              setHlsError(String(e));
              // fallback HLS error -> snapshot tersimpan (ADR 0009 WHEP analog)
            }}
          />
        ) : (
          <div
            className="video-placeholder"
            role="img"
            aria-label={offline ? "Kamera offline" : "Memuat kamera"}
          >
            {offline ? "Offline" : "Memuat…"}
          </div>
        )}
        <span
          className={`state-pill ${offline ? "error" : "live"}`}
          aria-label="Status tile"
        >
          {offline ? "offline" : hlsError ? "snapshot" : "live"}
        </span>
      </div>
      <div className="camera-body">
        <div>
          <h2 style={{ fontSize: 16, margin: "4px 0" }}>{cameraId}</h2>
          <p style={{ margin: 0, fontSize: 13 }}>
            {LABEL}
            {lastOkAt > 0 ? ` · diterima ${Math.max(0, Math.round((Date.now() - lastOkAt) / 1000))} dtk lalu` : " · belum pernah terlihat"}
          </p>
        </div>
        {hlsError && snapshotSrc && (
          <p className="hint">Video bermasalah — menampilkan snapshot (bukan live).</p>
        )}
      </div>
    </article>
  );
}

export function LiveGallery({ items }: { items: { id: string; captured_at?: string; camera_id?: string }[] }) {
  if (!items.length)
    return <p className="hint">Tidak ada frame pada rentang ini</p>;
  return (
    <div className="live-gallery-grid">
      {items.map((it) => (
        <figure key={it.id}>
          <img src={galleryUrlFor(it.id)} alt={`frame ${it.camera_id ?? ""} ${it.captured_at ?? ""}`} />
          <figcaption>
            {it.camera_id ?? ""} · {it.captured_at ?? ""} · {LABEL}
          </figcaption>
        </figure>
      ))}
    </div>
  );
}

export function LiveAlertForm({ cameraId, apiKey, onSent }: { cameraId: string; apiKey?: string; onSent?: () => void }) {
  const [teks, setTeks] = useState("");
  const [catatan, setCatatan] = useState("");
  const [status, setStatus] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teks.trim()) return;
    try {
      const r = await fetch("/v1/qc/live/alerts", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(apiKey ? { "X-Api-Key": apiKey } : {}),
        },
        body: JSON.stringify({ camera_id: cameraId, teks, catatan: catatan || null }),
      });
      if (r.ok) {
        setStatus(`Alert tersimpan (${new Date().toLocaleTimeString("id-ID")})`);
        setTeks("");
        setCatatan("");
        onSent?.();
      } else {
        setStatus("Gagal menyimpan alert. Coba lagi.");
      }
    } catch {
      setStatus("Layanan sementara tidak tersedia, data frame belum bisa ditampilkan");
    }
  };

  return (
    <form onSubmit={submit} className="live-alert" aria-label={`Alert manual ${cameraId}`}>
      <label>
        Alert manual — {cameraId}
        <textarea
          value={teks}
          onChange={(e) => setTeks(e.target.value)}
          required
          maxLength={500}
          placeholder="Contoh: daging di sink air — SOP cuci daging"
        />
      </label>
      <label>
        Catatan (opsional)
        <input value={catatan} onChange={(e) => setCatatan(e.target.value)} maxLength={1000} />
      </label>
      <div className="live-alert-actions">
        <button type="submit" className="btn small">
          Kirim alert
        </button>
      </div>
      <p className="hint" role="status">
        {status}
      </p>
    </form>
  );
}
