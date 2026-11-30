// Ported & adapted from ai-smart-surveillance Streamlit evidence viewer — pola saja.
// Adaptasi Meal QC: gallery alert CCTV sebagai tabel React di owner (CCTV-06),
// bukan Streamlit. Tampil: snapshot placeholder + baris alert + CSV export.
// Ledger: alert tercatat di audit_logs (store.append_audit) di backend ingest;
// gallery hanya membaca /v1/cameras/alerts (fail-open, kosong tidak crash).

import { useMemo, useState } from "react";
import { EmptyState } from "../states/index";
import type { Alert } from "./types";

function toCsv(alerts: Alert[]): string {
  const rows = [["eventId", "cameraId", "type", "zone", "confidence", "occurredAt", "dedupeKey"]];
  for (const a of alerts) {
    rows.push([a.eventId, a.cameraId, a.type, a.zone, String(a.confidence), a.occurredAt, a.dedupeKey]);
  }
  return rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
}

export function AlertGallery({ alerts }: { alerts: Alert[] }) {
  const [filter, setFilter] = useState("");
  const [zoneFilter, setZoneFilter] = useState("");

  const zones = useMemo(() => [...new Set(alerts.map((a) => a.zone || "—"))].sort(), [alerts]);
  const filtered = alerts.filter(
    (a) =>
      (!filter || a.type.toLowerCase().includes(filter.toLowerCase())) &&
      (!zoneFilter || a.zone === zoneFilter),
  );

  if (alerts.length === 0) {
    return <EmptyState title="Belum ada alert" body="Alert YOLO akan tampil di sini (worker CCTV-02 → /v1/cameras/alerts)." />;
  }

  const downloadCsv = () => {
    const blob = new Blob([toCsv(filtered)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "alert-cctv.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="card" aria-label="Gallery alert CCTV">
      <h2 style={{ marginTop: 0 }}>Gallery alert ({filtered.length}/{alerts.length})</h2>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
        <label>
          Tipe:{" "}
          <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="person_detected" />
        </label>
        <label>
          Zona:{" "}
          <select value={zoneFilter} onChange={(e) => setZoneFilter(e.target.value)}>
            <option value="">Semua</option>
            {zones.map((z) => (
              <option key={z} value={z}>{z}</option>
            ))}
          </select>
        </label>
        <button className="btn" onClick={downloadCsv}>Unduh CSV</button>
      </div>
      <table>
        <thead>
          <tr><th>Tipe</th><th>Kamera</th><th>Zona</th><th>Keyakinan</th><th>Waktu</th><th>Snapshot</th></tr>
        </thead>
        <tbody>
          {filtered.slice(0, 50).map((a) => (
            <tr key={a.eventId}>
              <td>{a.type}</td>
              <td>{a.cameraId}</td>
              <td>{a.zone || "—"}</td>
              <td>{Math.round(a.confidence * 100)}%</td>
              <td>{new Date(a.occurredAt).toLocaleString("id-ID")}</td>
              <td>{a.snapshotUrl ? <a href={a.snapshotUrl}>Lihat</a> : <span className="hint">—</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
