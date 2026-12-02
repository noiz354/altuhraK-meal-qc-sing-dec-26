// AT-07: tile HLS dari MediaMTX + snapshot JPEG (ADR-0005) + galeri +
// alert manual. Tanpa penilaian orang (P4). Flag live_monitor: OFF = 0 byte
// (hls.js dimuat lazy di consumer via @shared/camera/HlsPlayer).
// Camera & stream di-provided oleh consumer (CctvPage/DapurLiveCctv).

import { useEffect, useRef, useState } from "react";
import { HlsPlayer } from "@shared/camera/HlsPlayer";
import { cctvLog } from "./debugLog";

export type StreamState = "live" | "offline" | "idle";
export const LABEL = "Pemantauan — bukan bukti QC";
export const REFRESH_S = 10; // polling snapshot JPEG (T1)

export function hlsUrlFor(cameraId: string): string {
  // MediaMTX serve {path}/index.m3u8 (bukan playlist.m3u8). Ikuti redirect
  // cookie-check otomatis (hls.js menanganinya).
  const base =
    (import.meta as unknown as { env?: Record<string, string> }).env
      ?.VITE_HLS_BASE || "/hls";
  return `${base.replace(/\/$/, "")}/${encodeURIComponent(cameraId)}/index.m3u8`;
}

export function snapshotUrlFor(cameraId: string): string {
  return `/v1/qc/live/${encodeURIComponent(cameraId)}.jpg`;
}

export function mjpegUrlFor(cameraId: string, rung: string = "L4"): string {
  return `/v1/qc/live/${encodeURIComponent(cameraId)}.mjpeg?rung=${encodeURIComponent(rung)}`;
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
    if (!jpgUrl) { cctvLog("tile", "tanpa-jpgUrl", { cameraId }); return; }
    cctvLog("tile", "mulai-poll-snapshot", { cameraId, jpgUrl });
    let closed = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopPoll = false; // 404 = berhenti total, bukan retry
    const poll = async () => {
      const t0 = Date.now();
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
          cctvLog("tile", "snapshot-ok", { cameraId, ms: Date.now() - t0, bytes: blob.size });
        }
      } catch (e) {
        if (closed) return;
        // 404 = belum ada frame (kamera belum siaran): keadaan jujur, bukan
        // error jaringan — berhenti poll, tampilkan pesan kosong.
        if (String(e).includes("HTTP 404")) {
          cctvLog("tile", "snapshot-kosong-belum-siaran", { cameraId });
          setFails(0);
          stopPoll = true;
          return;
        }
        setFails((f) => f + 1);
        cctvLog("tile", "snapshot-gagal", { cameraId, err: String(e), ms: Date.now() - t0 });
      } finally {
        // 404 sudah set stopPoll (tidak dijadwalkan ulang).
        if (!closed && !stopPoll) timer = setTimeout(poll, REFRESH_S * 1000);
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
  // Tanpa hlsUrl: langsung snapshot (jangan render player kosong yang
  // gagal "Unable to play media"). HLS hanya untuk kamera IP via MediaMTX.
  const primary = hlsError || !hlsUrl ? snapshotSrc : hlsUrl;
  const showPlayer = Boolean(primary && (hlsError || hlsUrl));

  return (
    <article className="camera-card" aria-label={`Kamera ${cameraId}`}>
      <div className="video-frame">
        {showPlayer && primary ? (
          <HlsPlayer
            playerSrc={primary}
            onError={(e) => {
              setHlsError(String(e));
              cctvLog("tile", "hls-gagal-fallback-snapshot", { cameraId, err: String(e), primary });
              // fallback HLS error -> snapshot tersimpan (ADR 0009 WHEP analog)
            }}
          />
        ) : snapshotSrc ? (
          <img src={snapshotSrc} alt={`frame ${cameraId}`} style={{ width: "100%" }} />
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

export function LiveGallery({ items, apiKey }: { items: { id: string; captured_at?: string; camera_id?: string }[]; apiKey?: string }) {
  const [urls, setUrls] = useState<Record<string, string>>({});
  useEffect(() => {
    cctvLog("galeri", "muat", { n: items.length, pertama: items[0]?.id });
    let closed = false;
    const load = async () => {
      const next: Record<string, string> = {};
      let ok = 0, gagal = 0;
      for (const it of items.slice(0, 12)) {
        try {
          const r = await fetch(galleryUrlFor(it.id), {
            headers: apiKey ? { "X-Api-Key": apiKey } : {},
          });
          if (!r.ok) { gagal++; cctvLog("galeri", "frame-gagal", { id: it.id, http: r.status }); continue; }
          const blob = await r.blob();
          next[it.id] = URL.createObjectURL(blob);
          ok++;
        } catch (e) { gagal++; cctvLog("galeri", "frame-gagal", { id: it.id, err: String(e) }); }
      }
      cctvLog("galeri", "selesai", { ok, gagal });
      if (!closed) setUrls(next);
    };
    void load();
    return () => { closed = true; };
  }, [items, apiKey]);
  if (!items.length)
    return <p className="hint">Tidak ada frame pada rentang ini</p>;
  return (
    <div className="live-gallery-grid">
      {items.slice(0, 12).map((it) => (
        <figure key={it.id}>
          {urls[it.id] ? (
            <img src={urls[it.id]} alt={`frame ${it.camera_id ?? ""} ${it.captured_at ?? ""}`} />
          ) : (
            <div className="video-placeholder" role="img" aria-label="Memuat frame">Memuat…</div>
          )}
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
    <form onSubmit={submit} className="card" aria-label={`Alert manual ${cameraId}`}>
      <h2>Alert manual — {cameraId}</h2>
      <label className="field"><span>Temuan</span>
        <textarea
          value={teks}
          onChange={(e) => setTeks(e.target.value)}
          required
          maxLength={500}
          rows={3}
          style={{ width: "100%", font: "inherit", borderRadius: 8, padding: 10 }}
          placeholder="Contoh: daging di sink air — SOP cuci daging"
        />
      </label>
      <label className="field"><span>Catatan (opsional)</span>
        <input value={catatan} onChange={(e) => setCatatan(e.target.value)} maxLength={1000} />
      </label>
      <div>
        <button type="submit" className="btn primary">
          Kirim alert
        </button>
      </div>
      <p className="hint" role="status">
        {status}
      </p>
    </form>
  );
}
