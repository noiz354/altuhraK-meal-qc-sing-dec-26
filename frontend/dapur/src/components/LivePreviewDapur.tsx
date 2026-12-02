// Presenter siaran live: pilih kamera dulu, baru mulai. State/stream/interval
// milik hook useLiveBroadcast di App — pindah tab tidak memutus siaran.
import { useEffect, useState } from "react";
import type { useLiveBroadcast } from "../hooks/useLiveBroadcast";
import { listCameras } from "../api";

type Broadcast = ReturnType<typeof useLiveBroadcast>;

interface Cam { id: string; zone?: string }

export function LivePreviewDapur({ broadcast, cameraId, onPick }: {
  broadcast: Broadcast; cameraId: string; onPick: (id: string) => void;
}) {
  const { videoRef, on, err, sent, lastAt, liveMode, start, stop, attach } = broadcast;
  const [cams, setCams] = useState<Cam[]>([]);
  const [baru, setBaru] = useState("");

  useEffect(() => { attach(); }); // tempel stream tiap render tab Pantau
  // Daftar ID dari backend — pilih, bukan ketik tiap siaran.
  useEffect(() => {
    let tutup = false;
    listCameras().then((r) => {
      if (tutup) return;
      const items = ((r.result as { cameras?: Cam[] })?.cameras ?? []) as Cam[];
      setCams(items);
      if (!cameraId && items.length === 1 && items[0].id) onPick(items[0].id);
    }).catch(() => {});
    return () => { tutup = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section className="card" aria-label="Siaran live dapur">
      <h2>Siaran live dapur</h2>
      <p className="hint">Pilih kamera dulu, baru mulai. Frame = hemat kuota (10 dtk). Siaran = video nyata via WebRTC langsung ke MediaMTX.</p>
      {!on && (
        <label className="field"><span>Kamera siaran</span>
          <select value={cameraId} onChange={(e) => onPick(e.target.value)} aria-label="Pilih kamera siaran">
            <option value="">— pilih —</option>
            {cams.map((c) => <option key={c.id} value={c.id}>{c.id}{c.zone ? ` · ${c.zone}` : ""}</option>)}
            {!cams.some((c) => c.id === cameraId) && cameraId && <option value={cameraId}>{cameraId}</option>}
          </select>
        </label>
      )}
      {!on && !cams.some((c) => c.id === cameraId) && (
        <label className="field"><span>Atau ID baru</span>
          <input value={baru} onChange={(e) => setBaru(e.target.value)} placeholder="mis. dapur-1" />
        </label>
      )}
      <video ref={videoRef} muted playsInline style={{ width: "100%", maxHeight: 240, background: "#000", borderRadius: 8 }} aria-label="Pratinjau kamera dapur" />
      <p style={{ marginTop: 8 }}>
        {!on ? (
          <>
            <button className="btn" disabled={!cameraId && !baru} onClick={() => { if (baru.trim() && !cameraId) onPick(baru.trim()); void start("frame"); }}>Mulai frame</button>{" "}
            <button className="btn primary" disabled={!cameraId && !baru} onClick={() => { if (baru.trim() && !cameraId) onPick(baru.trim()); void start("whip"); }}>Mulai siaran</button>
          </>
        ) : (
          <button className="btn" onClick={stop}>Hentikan {liveMode === "whip" ? "siaran" : "frame"}</button>
        )}
      </p>
      {on && <p className="hint" role="status">Siaran jalan · kamera {cameraId} · {sent} frame terkirim</p>}
      {sent > 0 && <p className="hint" role="status">{`${sent} frame terkirim · terakhir ${lastAt}`}</p>}
      {err && <p className="hint" role="alert">{err}</p>}
    </section>
  );
}
