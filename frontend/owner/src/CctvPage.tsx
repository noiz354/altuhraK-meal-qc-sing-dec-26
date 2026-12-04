import { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import { Bell, Camera, CameraOff, Ear, Image as ImageIcon, LayoutGrid, Radio, RefreshCw, Scissors, Video, VideoOff } from "lucide-react";
import { EmptyState, LoadingState, ErrorState } from "@shared/states/index";
import { normalizeDetection, dapurAlert } from "@shared/cctv/detector";
import { playWhep } from "@shared/cctv/whep";
import { cctvLog } from "@shared/cctv/debugLog";
import { HlsPlayer } from "@shared/camera/HlsPlayer";
import { SegmentGallery } from "@shared/cctv/SegmentGallery";
import { coalesceMealAlerts, isMealAlertGroup } from "@shared/timeline";
import { timeAgo } from "@shared/time";

// AT-07: flag live_monitor OFF = 0 byte; komponen dimuat lazy
// (HlsPlayer mengimpor hls.js hanya bila halaman dibuka).
import { snapshotUrlFor, liveEventsUrlFor } from "@shared/cctv/LiveTile";

const LiveGallery = lazy(() => import("@shared/cctv/LiveTile").then((m) => ({ default: m.LiveGallery })));
const LiveAlertForm = lazy(() => import("@shared/cctv/LiveTile").then((m) => ({ default: m.LiveAlertForm })));

const apiKey = () =>
  (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_KEY ||
  localStorage.getItem("mealqc.apiKey") ||
  "dev-admin-token";

// Strip 5 frame terakhir (fade-in per frame baru) — bukti gerak.
function StripTerakhir({ cameraId, apiKey, frames }: { cameraId: string; apiKey: string; frames: { id: string }[] }) {
  const [urls, setUrls] = useState<Record<string, string>>({});
  useEffect(() => {
    let closed = false;
    const ctl = new AbortController();
    void (async () => {
      const next: Record<string, string> = {};
      for (const f of frames.slice(0, 5)) {
        if (urls[f.id]) { next[f.id] = urls[f.id]; continue; }
        try {
          const r = await fetch(`/v1/qc/live/frames/${encodeURIComponent(f.id)}.jpg`, { headers: { "X-Api-Key": apiKey }, signal: ctl.signal });
          if (!r.ok) continue;
          next[f.id] = URL.createObjectURL(await r.blob());
        } catch { /* abaikan per frame */ }
      }
      if (!closed) setUrls((u) => ({ ...u, ...next }));
    })();
    return () => { closed = true; ctl.abort(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cameraId, frames.map((f) => f.id).join(",")]);
  const ada = frames.filter((f) => urls[f.id]);
  if (!ada.length) return null;
  return (
    <div className="card cctv-strip" aria-label="Frame terakhir">
      {ada.map((f) => (
        <img key={f.id} src={urls[f.id]} alt="" aria-hidden="true" />
      ))}
      <style>{`.cctv-strip{display:flex;gap:6px;overflow:hidden}.cctv-strip img{width:96px;height:54px;object-fit:cover;border-radius:8px}`}</style>
    </div>
  );
}

// Degradasi jujur: snapshot terakhir + label waktu (BUKAN live).
function SnapshotDegradasi({ cameraId, apiKey, onStamped }: { cameraId: string; apiKey: string; onStamped: (s: string) => void }) {  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let closed = false;
    const ctl = new AbortController();
    fetch(snapshotUrlFor(cameraId), { headers: { "X-Api-Key": apiKey }, signal: ctl.signal })
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((b) => {
        if (closed) return;
        setSrc(URL.createObjectURL(b));
        const stamp = `Snapshot · diperbarui ${new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`;
        onStamped(stamp);
        cctvLog("owner", "snapshot-degradasi", { cameraId });
      })
      .catch(() => { if (!closed) onStamped(""); });
    return () => { closed = true; ctl.abort(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cameraId]);
  if (!src) return <p className="hint">Belum ada frame untuk kamera ini</p>;
  return <img src={src} alt="snapshot terakhir kamera" className="mt-2 w-full" />;
}

export function CctvPage() {
  const [cams, setCams] = useState<Array<{ id: string; name?: string; zone?: string; status?: string; captured_at?: string; hls_url?: string | null }>>([]);
  const [camErr, setCamErr] = useState<string | null>(null);
  const [camsLoading, setCamsLoading] = useState(true);
  const [camId, setCamId] = useState<string | null>(null);
  const [camHls, setCamHls] = useState<string | null>(null);
  const [show, setShow] = useState(false);
  const [tab, setTab] = useState<"galeri" | "segmen" | "alert">("galeri");
  const [frames, setFrames] = useState<{ id: string; captured_at?: string; camera_id?: string }[]>([]);
  const [yolo, setYolo] = useState<Array<{ eventId: string; class?: string; type: string; confidence: number; alert?: string | null; occurredAt?: string }>>([]);
  const [yoloErr, setYoloErr] = useState<string | null>(null);
  // SSE ikut kamera yang di-join (camId), bukan hardcode.
  const [events, setEvents] = useState<string[]>([]);
  const [eventsLive, setEventsLive] = useState(false);
  // WebRTC play dari MediaMTX (HP siaran via WHIP): backend hanya memberi URL.
  const [camWhep, setCamWhep] = useState<string | null>(null);
  const [whepErr, setWhepErr] = useState<string | null>(null);
  // Mode tonton: satu-satunya sumber kebenaran tampilan.
  // "webrtc" = video WHEP jalan; "hls" = HLS via LiveTile; "snapshot" =
  // degradasi jujur (BUKAN live) bila keduanya gagal.
  const [mode, setMode] = useState<"webrtc" | "hls" | "snapshot">("webrtc");
  const [snapAt, setSnapAt] = useState<string>("");
  const whepVideoRef = useRef<HTMLVideoElement | null>(null);
  const whepAbort = useRef<AbortController | null>(null);

  // Auto-coba WHEP: effect di bawah berjalan sekali saat URL publish tiba
  // (dipicu perubahan camWhep). Tidak ada tombol manual — satu pola otomatis.

  async function startEvents() {
    setEvents(["Membuka stream …"]);
    setEventsLive(true);
    const tr = await fetch("/v1/sse/tickets", { method: "POST", headers: { "X-Api-Key": apiKey() } }).catch(() => null);
    const ticket = tr?.ok ? ((await tr.json()) as { ticket?: string }).ticket : undefined;
    const es = new EventSource(`${liveEventsUrlFor(camId ?? "cctv")}${ticket ? `?ticket=${encodeURIComponent(ticket)}` : ""}`);
    es.onmessage = (e) => setEvents((s) => [...s.slice(-20), e.data]);
    es.onerror = () => { setEventsLive(false); setEvents((s) => [...s, "stream tertutup/gagal"]); es.close(); };
  }
  // Alert YOLO digabung per kamera+label dalam 10 menit (shared/timeline) + label waktu relatif (shared/time).
  const yoloFeed = useMemo(
    () => coalesceMealAlerts(yolo.map((a) => ({ id: a.eventId, cameraId: camId ?? "cctv", label: a.class || a.type, occurredAt: a.occurredAt || "" }))),
    [yolo, camId],
  );

  async function loadCams() {
    setCamErr(null);
    setCamsLoading(true);
    try { await loadCamsInner(); } finally { setCamsLoading(false); }
  }
  // Daftar kamera dimuat otomatis saat halaman dibuka (tadinya wajib tekan tombol dulu).
  useEffect(() => { void loadCams(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function loadCamsInner() {
    cctvLog("owner", "discover-mulai", {});
    const t0 = Date.now();
    const r = await fetch("/v1/cameras/discover", { headers: { "X-Api-Key": apiKey() } }).catch((e) => {
      cctvLog("owner", "discover-jaringan-gagal", { err: String(e) });
      return null;
    });
    if (!r) { setCamErr("Gagal memuat daftar kamera."); return; }
    cctvLog("owner", "discover-respons", { http: r.status, ms: Date.now() - t0 });
    if (!r?.ok) { setCamErr("Gagal memuat daftar kamera."); return; }
    const j = (await r.json()) as { items?: typeof cams };
    cctvLog("owner", "discover-hasil", { n: j.items?.length ?? 0, live: j.items?.filter((c) => c.status === "live").length ?? 0 });
    setCams(j.items ?? []);
  }

  function joinCam(id: string, hls?: string | null) {
    cctvLog("owner", "join", { id, hlsDariDiscover: hls });
    setCamId(id);
    // Hanya HLS beneran (index.m3u8); bila discover tidak bawa URL,
    // fallback ke /publish (backend tahu pola MediaMTX).
    const hlsOk = hls && hls.includes("/index.m3u8") ? hls : null;
    setCamHls(hlsOk); setShow(true);
    setMode("hls");
    setSnapAt("");
    if (!hlsOk) {
      fetch(`/v1/cameras/${encodeURIComponent(id)}/publish`, { headers: { "X-Api-Key": apiKey() } })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => { const u = (j as { hls_url?: string } | null)?.hls_url; cctvLog("owner", "publish-fallback", { hls: u }); if (u && u.includes("/index.m3u8")) setCamHls(u); })
        .catch((e) => cctvLog("owner", "publish-gagal", { err: String(e) }));
    } else {
      cctvLog("owner", "hls-dari-discover", { hls: hlsOk });
    }
    // Ambil URL publish/tonton dari backend (tanpa proxy media).
    setCamWhep(null); setWhepErr(null);
    try { whepAbort.current?.abort(); } catch { /* abaikan */ }
    // Ambil URL publish/tonton dari backend (tanpa proxy media).
    // Urutan: WHEP dulu bila ada URL-nya; HLS tetap dimuat LiveTile di bawah.
    fetch(`/v1/cameras/${encodeURIComponent(id)}/publish`, { headers: { "X-Api-Key": apiKey() } })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        const w = (j as { whep_url?: string } | null)?.whep_url;
        cctvLog("owner", "publish-whep", { whep: w });
        if (w) { setCamWhep(w); }
      })
      .catch(() => {});
    fetch(`/v1/qc/live/frames?camera_id=${encodeURIComponent(id)}`, { headers: { "X-Api-Key": apiKey() } })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => j && setFrames(Array.isArray(j.items) ? j.items : []))
      .catch(() => {});
    // 404 = kamera belum terdaftar di backend (bukan error): tampilkan
    // keadaan kosong jujur, bukan pesan error merah.
    fetch(`/v1/cameras/${encodeURIComponent(id)}/alerts`, { headers: { "X-Api-Key": apiKey() } })
      .then((r) => {
        if (r.status === 404) { setYolo([]); return null; }
        return r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`));
      })
      .then((j) => {
        const rows = Array.isArray(j?.alerts) ? j.alerts : [];
        setYolo(rows.map((x: { class?: string; type?: string; confidence?: number; dedup_key?: string; occurredAt?: string }) => {
          const d = normalizeDetection({ object: x.class ?? x.type ?? "", confidence: x.confidence ?? 0 });
          return { eventId: x.dedup_key ?? `${x.class}-${x.occurredAt}`, class: d?.object ?? x.class, type: x.type, confidence: d?.confidence ?? 0, alert: d?.alert ?? dapurAlert(d?.object ?? ""), occurredAt: x.occurredAt };
        }));
      })
      .catch(() => setYoloErr("Gagal memuat alert YOLO."));
  }
  // Gallery terikat kamera ter-join: refresh berkala selama halaman tonton
  // terbuka. Gambar tiap frame dimuat via fetch+header (pola konsisten dgn
  // snapshot di LiveTile); kosong = pesan jujur di LiveGallery.
  useEffect(() => {
    if (!show || !camId) return;
    const t = setInterval(() => {
      fetch(`/v1/qc/live/frames?camera_id=${encodeURIComponent(camId)}`, { headers: { "X-Api-Key": apiKey() } })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => j && setFrames(Array.isArray(j.items) ? j.items : []))
        .catch(() => {});
    }, 15000);
    return () => clearInterval(t);
  }, [show, camId]);

  // Auto-coba WHEP sekali setelah URL publish tiba (urutan: WHEP → HLS).
  // Gagal = catat error lalu jatuh ke HLS; tidak diam-diam.
  // Catatan race: <video ref> baru ada setelah render mode "webrtc",
  // jadi naikkan mode dulu, negosiasi di effect terpisah.
  useEffect(() => {
    if (!show || !camId || !camWhep || mode !== "hls") return;
    setWhepErr(null);
    setMode("webrtc");
    cctvLog("owner", "whep-otomatis-coba", { camId, whep: camWhep });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show, camId, camWhep]);

  useEffect(() => {
    if (!show || !camId || !camWhep || mode !== "webrtc") return;
    const v = whepVideoRef.current;
    if (!v) { cctvLog("owner", "whep-tanpa-elemen-video", { camId }); return; }
    let cancelled = false;
    const ctl = new AbortController();
    whepAbort.current = ctl;
    cctvLog("owner", "whep-nego-mulai", { camId, whep: camWhep });
    void (async () => {
      try {
        await playWhep(v, camWhep, ctl.signal);
        if (!cancelled) cctvLog("owner", "whep-otomatis-ok", { camId });
      } catch (e) {
        if (cancelled || ctl.signal.aborted) return;
        const msg = String(e);
        setWhepErr(`WebRTC gagal: ${msg}. Jatuh ke HLS.`);
        cctvLog("owner", "whep-gagal-fallback-hls", { err: msg });
        setMode(camHls ? "hls" : "snapshot");
      }
    })();
    return () => { cancelled = true; ctl.abort(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show, camId, camWhep, mode]);

  function backToList() {
    setShow(false); setCamId(null); setCamHls(null);
    setCamWhep(null); setMode("hls"); setWhepErr(null);
    try { whepAbort.current?.abort(); } catch { /* abaikan */ }
    setFrames([]); setYolo([]); setEvents([]);
    setEventsLive(false);
  }
  if (!show) {
    return (
      <section className="card" aria-label="Daftar kamera live">
        <h2>Kamera dapur</h2>
        <p>Pemantauan — bukan bukti QC. Pilih kamera yang live untuk join, tanpa ketik ID.</p>
        <button className="btn" onClick={() => void loadCams()} disabled={camsLoading}>{camsLoading ? "Memuat…" : "Muat kamera"}</button>
        {camErr && <p className="hint" role="alert">{camErr}</p>}
        {camsLoading && cams.length === 0 ? (
          <p className="hint" role="status">Mencari kamera dapur…</p>
        ) : cams.length === 0 ? (
          <p className="hint">{camErr ? "Daftar kamera belum bisa dimuat." : "Belum ada kamera terdaftar untuk dapur ini."}</p>
        ) : (
          <ul className="inv-list">
            {cams.map((c) => (
              <li key={c.id}>
                <button type="button" className="inv-row cctv-row" onClick={() => joinCam(c.id, c.hls_url)}>
                  <span className="inv-main"><strong>{c.name || c.id}</strong><small>{`${c.zone ?? ""} · ${c.captured_at ?? "belum pernah"}`}</small></span>
                  <span className={`badge ${c.status === "live" ? "ok" : "warn"}`}>{c.status === "live" ? (<><Camera data-icon="inline-start" /> Live</>) : c.status === "usang" ? "Usang" : (<><CameraOff data-icon="inline-start" /> Belum</>)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    );
  }
  return (
    <section>
      <p><button className="btn" onClick={backToList}>← Daftar kamera</button></p>
      <h2>Kamera dapur</h2>
      <div className="card cctv-watch">
        <h3>Stream kamera</h3>
        {/* Satu slot video 16:9 — sumber berganti, posisi tetap. */}
        <div className="cctv-slot" aria-busy={mode === "hls" && !camHls}>
          <span className={`cctv-badge ${mode === "webrtc" ? "ok" : mode === "hls" ? "warn" : ""}`} role="status">
            {mode === "webrtc" ? (<><Radio data-icon="inline-start" /> WebRTC <span className="cctv-pulse" aria-hidden="true" /></>) : mode === "hls" ? (<><Video data-icon="inline-start" /> HLS</>) : (<><ImageIcon data-icon="inline-start" /> Snapshot</>)}
            {snapAt ? ` · ${snapAt}` : ""}
          </span>
          {mode === "webrtc" && camWhep ? (
            <video ref={whepVideoRef} muted playsInline autoPlay className="cctv-video" aria-label={`WebRTC ${camId ?? ""}`} />
          ) : mode === "snapshot" ? (
            <SnapshotDegradasi cameraId={camId ?? "cctv"} apiKey={apiKey()} onStamped={setSnapAt} />
          ) : camHls ? (
            <HlsPlayer playerSrc={camHls} onError={(e) => { const m = String(e); cctvLog("owner", "hls-gagal-fallback-snapshot", { err: m }); setMode("snapshot"); }} />
          ) : (
            <div className="cctv-skeleton" role="img" aria-label="Menyiapkan stream" />
          )}
        </div>
        <p className="hint cctv-order">WebRTC → HLS → Snapshot nyata dari frame terakhir.</p>
        <p className="cctv-actions mt-2">
          <button className="btn" onClick={() => { setMode("hls"); setWhepErr(null); cctvLog("owner", "whep-coba-ulang", { camId }); }}><RefreshCw data-icon="inline-start" /> Coba WHEP ulang</button>{" "}
          <button className="btn" onClick={() => void startEvents()} disabled={eventsLive}>{eventsLive ? "Mendengarkan…" : (<><Ear data-icon="inline-start" /> Dengarkan event kamera</>)}</button>
        </p>
        {whepErr && <p className="hint cctv-err" role="alert">{whepErr}</p>}
        {events.length > 0 && <ul>{events.map((e, i) => <li key={i} className="mono">{e.slice(0, 200)}</li>)}</ul>}
      </div>
      {/* 5. Strip 10 dtk terakhir: bukti gambar bergerak walau video buffering. */}
      {frames.length > 0 && (
        <StripTerakhir cameraId={camId ?? "cctv"} apiKey={apiKey()} frames={frames.slice(0, 5)} />
      )}
      {/* Tab detail: 1 render aktif (gallery / segmen / alert). */}
      <div className="card cctv-tabs" role="tablist" aria-label="Detail kamera">
        {(["galeri", "segmen", "alert"] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} className={`cctv-tab${tab === t ? " aktif" : ""}`} onClick={() => setTab(t)}>
            {t === "galeri" ? <LayoutGrid data-icon="inline-start" /> : t === "segmen" ? <Scissors data-icon="inline-start" /> : <Bell data-icon="inline-start" />}
            {t === "galeri" ? "Galeri" : t === "segmen" ? "Segmen + VLM" : `Alert${yoloFeed.length ? ` (${yoloFeed.length})` : ""}`}
          </button>
        ))}
      </div>
      {tab === "galeri" && (
        <Suspense fallback={<LoadingState label="Memuat galeri…" />}>
          {frames.length === 0 ? (
            <p className="hint"><VideoOff data-icon="inline-start" /> Belum ada frame untuk kamera ini</p>
          ) : (
            <LiveGallery items={frames} apiKey={apiKey()} />
          )}
        </Suspense>
      )}
      {tab === "segmen" && (
        <Suspense fallback={<LoadingState label="Memuat galeri segmen…" />}>
          <SegmentGallery videoId={undefined} />
        </Suspense>
      )}
      {tab === "alert" && (
        <>
          <Suspense fallback={<LoadingState label="Memuat form…" />}>
            <LiveAlertForm cameraId={camId ?? "cctv"} apiKey={apiKey()} />
          </Suspense>
          <section className="card" aria-label="Alert YOLO">
            <h2>Alert YOLO</h2>
            <p className="hint">Deteksi worker (person/PPE). Advisory, bukan vonis.</p>
            {yoloErr && <p className="hint" role="alert">{yoloErr}</p>}
            {yolo.length === 0 && !yoloErr ? (
              <p className="hint">Belum ada alert. Nyalakan worker CCTV bila kamera aktif.</p>
            ) : (
              <ul className="feed">
                {yoloFeed.slice(0, 10).map((a) => (
                  <li key={a.id}>
                    <span className="dot warn" aria-hidden="true" />
                    <div>
                      <strong>
                        {isMealAlertGroup(a) ? `${a.label} ×${a.occurrences}` : (a.label || "")} · {timeAgo(isMealAlertGroup(a) ? a.latest.occurredAt : a.occurredAt, { locale: "id" })}
                      </strong>
                      <p>{isMealAlertGroup(a) ? `${a.occurrences} kejadian dalam 10 menit terakhir di ${a.cameraId}.` : (a.cameraId || "")}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </section>
  );
}
