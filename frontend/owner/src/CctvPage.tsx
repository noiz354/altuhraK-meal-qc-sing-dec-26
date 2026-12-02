import { Suspense, lazy, useMemo, useState } from "react";
import { EmptyState, LoadingState, ErrorState } from "@shared/states/index";
import { normalizeDetection, dapurAlert } from "@shared/cctv/detector";
import { streamUrls, validCameraId } from "@shared/cctv/camera";
import { SegmentGallery } from "@shared/cctv/SegmentGallery";
import { coalesceMealAlerts, isMealAlertGroup } from "@shared/timeline";
import { timeAgo } from "@shared/time";

// AT-07: flag live_monitor OFF = 0 byte; komponen dimuat lazy
// (LiveTile mengimpor HlsPlayer -> hls.js hanya bila halaman dibuka).
import { hlsUrlFor, snapshotUrlFor, mjpegUrlFor, liveEventsUrlFor } from "@shared/cctv/LiveTile";

const LiveTile = lazy(() => import("@shared/cctv/LiveTile").then((m) => ({ default: m.LiveTile })));
const LiveGallery = lazy(() => import("@shared/cctv/LiveTile").then((m) => ({ default: m.LiveGallery })));
const LiveAlertForm = lazy(() => import("@shared/cctv/LiveTile").then((m) => ({ default: m.LiveAlertForm })));

const apiKey = () =>
  (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_KEY ||
  localStorage.getItem("mealqc.apiKey") ||
  "dev-admin-token";

export function CctvPage() {
  const [cams, setCams] = useState<Array<{ id: string; name?: string; zone?: string; status?: string; captured_at?: string; hls_url?: string }>>([]);
  const [camErr, setCamErr] = useState<string | null>(null);
  const [camId, setCamId] = useState<string | null>(null);
  const [show, setShow] = useState(false);
  const [frames, setFrames] = useState<{ id: string; captured_at?: string; camera_id?: string }[]>([]);
  const [yolo, setYolo] = useState<Array<{ eventId: string; class?: string; type: string; confidence: number; alert?: string | null; occurredAt?: string }>>([]);
  const [yoloErr, setYoloErr] = useState<string | null>(null);
  // SSE + mjpeg ikut kamera yang di-join (camId), bukan hardcode.
  const [events, setEvents] = useState<string[]>([]);
  const [useMjpeg, setUseMjpeg] = useState(false);
  const [eventsLive, setEventsLive] = useState(false);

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
    const r = await fetch("/v1/cameras/discover", { headers: { "X-Api-Key": apiKey() } }).catch(() => null);
    if (!r?.ok) { setCamErr("Gagal memuat daftar kamera."); return; }
    const j = (await r.json()) as { items?: typeof cams };
    setCams(j.items ?? []);
  }

  function joinCam(id: string) {
    setCamId(id); setShow(true);
    fetch(`/v1/qc/live/frames?camera_id=${encodeURIComponent(id)}`, { headers: { "X-Api-Key": apiKey() } })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => j && setFrames(Array.isArray(j.items) ? j.items : []))
      .catch(() => {});
    fetch(`/v1/cameras/${encodeURIComponent(id)}/alerts`, { headers: { "X-Api-Key": apiKey() } })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        const rows = Array.isArray(j?.alerts) ? j.alerts : [];
        setYolo(rows.map((x: { class?: string; type?: string; confidence?: number; dedup_key?: string; occurredAt?: string }) => {
          const d = normalizeDetection({ object: x.class ?? x.type ?? "", confidence: x.confidence ?? 0 });
          return { eventId: x.dedup_key ?? `${x.class}-${x.occurredAt}`, class: d?.object ?? x.class, type: x.type, confidence: d?.confidence ?? 0, alert: d?.alert ?? dapurAlert(d?.object ?? ""), occurredAt: x.occurredAt };
        }));
      })
      .catch(() => setYoloErr("Gagal memuat alert YOLO."));
  }
  if (!show) {
    return (
      <section className="card" aria-label="Daftar kamera live">
        <h2>Kamera dapur</h2>
        <p>Pemantauan — bukan bukti QC. Pilih kamera yang live untuk join, tanpa ketik ID.</p>
        <button className="btn" onClick={() => void loadCams()}>Muat kamera</button>
        {camErr && <p className="hint" role="alert">{camErr}</p>}
        {cams.length === 0 ? (
          <p className="hint">Belum ada kamera. Tekan Muat kamera dulu.</p>
        ) : (
          <ul className="inv-list">
            {cams.map((c) => (
              <li key={c.id}>
                <button type="button" className="inv-row" onClick={() => joinCam(c.id)}>
                  <span className="inv-main"><strong>{c.name || c.id}</strong><small>{`${c.zone ?? ""} · ${c.captured_at ?? "belum pernah"}`}</small></span>
                  <span className={`badge ${c.status === "live" ? "ok" : "warn"}`}>{c.status === "live" ? "Live" : c.status === "usang" ? "Usang" : "Belum"}</span>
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
      <h2>Kamera dapur</h2>
      <div className="card">
        <h3>Stream mjpeg & event kamera</h3>
        <button className="btn" onClick={() => setUseMjpeg((v) => !v)}>{useMjpeg ? "Sembunyikan mjpeg" : "Tampilkan mjpeg"}</button>{" "}
        <button className="btn" onClick={() => void startEvents()} disabled={eventsLive}>{eventsLive ? "Mendengarkan…" : "Dengarkan event kamera"}</button>
        {useMjpeg && <img src={mjpegUrlFor(camId ?? "cctv")} alt="stream dapur mjpeg" style={{ width: "100%", marginTop: 8 }} />}
        {events.length > 0 && <ul>{events.map((e, i) => <li key={i} className="mono">{e.slice(0, 200)}</li>)}</ul>}
      </div>
      <Suspense fallback={<LoadingState label="Memuat kamera…" />}>
        <LiveTile
          cameraId={camId ?? "cctv"}
          hlsUrl={hlsUrlFor(camId ?? "cctv")}
          jpgUrl={snapshotUrlFor(camId ?? "cctv")}
          apiKey={apiKey()}
        />
        <LiveAlertForm cameraId={camId ?? "cctv"} apiKey={apiKey()} />
        <LiveGallery items={frames} />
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
      <Suspense fallback={<LoadingState label="Memuat galeri segmen…" />}>
        <SegmentGallery />
      </Suspense>
    </section>
  );
}
