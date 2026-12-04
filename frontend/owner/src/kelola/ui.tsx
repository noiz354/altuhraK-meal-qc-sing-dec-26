// Kelola owner: blok UI bersama untuk semua tab (2026-12-04).
// Aturan: tidak ada JSON/ID mentah di layar; error server -> kalimat awam;
// tiap tab memuat datanya sendiri (loading / kosong / gagal + Coba lagi).
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Alert, AlertDescription, AlertTitle, Skeleton } from "@shared/ui/shadcn/feedback";
import { Select } from "@shared/ui/shadcn/input";
import { listSchools, listSppg, type SchoolRow } from "../api.ts";

// ---------- teks ----------
const ERR: Record<string, string> = {
  invalid_api_key: "Kunci akses aplikasi ditolak server. Hubungi admin.",
  http_401: "Kunci akses aplikasi ditolak server. Hubungi admin.",
  forbidden: "Akun ini tidak punya izin untuk aksi ini.",
  http_403: "Akun ini tidak punya izin untuk aksi ini.",
  db_unavailable: "Server sedang tidak bisa menyimpan data. Coba lagi sebentar lagi.",
  not_found: "Data tidak ditemukan. Mungkin sudah dihapus atau kodenya salah.",
  sppg_not_found: "Dapur (SPPG) tidak ditemukan. Pilih dapur lain.",
  school_not_found: "Sekolah tidak ditemukan. Pilih sekolah lain.",
  batch_not_found: "Kiriman tidak ditemukan. Pilih kiriman lain.",
  supplier_required: "Nota ini belum punya supplier. Kaitkan supplier dulu di tab Nota.",
  supplier_nama_beda: "Kode supplier sudah dipakai dengan nama lain.",
  invalid_coordinates: "Koordinat tidak valid. Lintang -90..90, bujur -180..180.",
  depot_tanpa_koordinat: "Lokasi dapur belum diisi. Isi dulu di tab Sistem > Lokasi.",
  kind_tidak_dikenal: "Jenis lokasi tidak dikenal.",
  angka_tidak_valid: "Isi angka yang benar.",
  invalid_id: "Isian berisi karakter yang tidak diizinkan. Pakai huruf, angka, atau tanda hubung.",
  kode_kedaluwarsa_atau_terpakai: "Kode sudah kedaluwarsa atau sudah dipakai. Buat kode baru.",
  http_422: "Isian belum lengkap atau formatnya salah.",
  http_404: "Data tidak ditemukan.",
  http_409: "Data yang sama sudah ada.",
  http_500: "Server sedang bermasalah. Coba lagi sebentar lagi.",
  http_502: "Server sedang bermasalah. Coba lagi sebentar lagi.",
  http_503: "Layanan sementara tidak tersedia. Coba lagi sebentar lagi.",
};

/** Error apa pun (ApiError / fetch gagal) -> 1 kalimat untuk owner. */
export function errText(e: unknown, fallback = "Gagal. Coba lagi."): string {
  const code = (e && typeof e === "object" && "code" in e) ? String((e as { code: unknown }).code)
    : e instanceof Error ? e.message : "";
  if (ERR[code]) return ERR[code];
  if (e instanceof TypeError) return "Tidak bisa terhubung ke server. Periksa koneksi.";
  const status = (e && typeof e === "object" && "status" in e) ? Number((e as { status: unknown }).status) : 0;
  if (status >= 500) return ERR.http_500;
  return fallback;
}

export const rupiah = (n: number | null | undefined): string =>
  typeof n === "number" && Number.isFinite(n)
    ? new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n)
    : "-";

export const tanggalPanjang = (iso?: string | null): string => {
  if (!iso) return "-";
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
};

export const jamTanggal = (iso?: string | null): string => {
  if (!iso) return "-";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
};

/** Kode panjang (uuid) -> 6 karakter terakhir, untuk dibaca manusia. */
export const kodePendek = (id?: string | null): string => (id ? `#${String(id).slice(-6).toUpperCase()}` : "-");

export const hariIni = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
export const tambahHari = (iso: string, n: number): string => {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

// ---------- komponen ----------
export type Notice = { kind: "ok" | "err" | "info"; text: string } | null;

export function NoticeBar({ notice }: { notice: Notice }) {
  if (!notice) return null;
  return (
    <Alert variant={notice.kind === "err" ? "destructive" : undefined} role={notice.kind === "err" ? "alert" : "status"} className="kl-notice">
      <AlertDescription>{notice.text}</AlertDescription>
    </Alert>
  );
}

/** Kartu langkah: nomor + judul + deskripsi singkat + isi. */
export function StepCard({ n, title, desc, children, aside, label }: {
  n?: number; title: string; desc?: string; children: ReactNode; aside?: ReactNode; label?: string;
}) {
  return (
    <section className="card kl-card" aria-label={label ?? title}>
      <header className="kl-card-head">
        {n != null && <span className="kl-step-num" aria-hidden="true">{n}</span>}
        <div className="kl-card-titles">
          <h2>{title}</h2>
          {desc && <p className="hint">{desc}</p>}
        </div>
        {aside && <div className="kl-card-aside">{aside}</div>}
      </header>
      <div className="kl-card-body">{children}</div>
    </section>
  );
}

export function LoadState({ loading, error, empty, emptyText, onRetry, children }: {
  loading: boolean; error: string | null; empty?: boolean; emptyText?: string; onRetry?: () => void; children: ReactNode;
}) {
  if (loading) return <div className="kl-loading" aria-label="Memuat"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /></div>;
  if (error) {
    return (
      <Alert variant="destructive" role="alert">
        <AlertTitle>Belum bisa dimuat</AlertTitle>
        <AlertDescription>
          {error}{" "}
          {onRetry && <button type="button" className="btn kl-inline-btn" onClick={onRetry}>Coba lagi</button>}
        </AlertDescription>
      </Alert>
    );
  }
  if (empty) return <p className="kl-empty">{emptyText ?? "Belum ada data."}</p>;
  return <>{children}</>;
}

export function Stat({ label, value, tone }: { label: string; value: ReactNode; tone?: "ok" | "warn" | "bad" }) {
  return (
    <div className={`kl-stat${tone ? ` ${tone}` : ""}`}>
      <span className="kl-stat-label">{label}</span>
      <strong className="kl-stat-value">{value}</strong>
    </div>
  );
}

// ---------- data master (SPPG + sekolah), dibagi semua tab ----------
export type SppgRow = { id: string; nama: string };
type Master = { sppg: SppgRow[]; schools: SchoolRow[] };
let masterCache: Promise<Master> | null = null;

function fetchMaster(): Promise<Master> {
  return Promise.all([
    listSppg().then((r) => ((r as { items?: Array<Record<string, unknown>> }).items ?? [])
      .map((s) => ({ id: String(s.id ?? ""), nama: String(s.nama ?? s.id ?? "") })).filter((s) => s.id)),
    listSchools().then((r) => r.items ?? []),
  ]).then(([sppg, schools]) => ({ sppg, schools }));
}

export function useMaster() {
  const [data, setData] = useState<Master>({ sppg: [], schools: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback((force = false) => {
    if (force || !masterCache) masterCache = fetchMaster();
    setLoading(true); setError(null);
    masterCache
      .then((m) => { setData(m); setLoading(false); })
      .catch((e) => { masterCache = null; setError(errText(e, "Daftar dapur dan sekolah belum bisa dimuat.")); setLoading(false); });
  }, []);
  useEffect(() => { load(); }, [load]);
  const schoolName = useCallback((id?: string | null) => data.schools.find((s) => s.id === id)?.nama ?? (id ? kodePendek(id) : "-"), [data.schools]);
  const sppgName = useCallback((id?: string | null) => data.sppg.find((s) => s.id === id)?.nama ?? (id || "-"), [data.sppg]);
  return { ...data, loading, error, reload: () => load(true), schoolName, sppgName };
}

export function SppgPicker({ value, onChange, sppg, label = "Dapur (SPPG)", id }: {
  value: string; onChange: (v: string) => void; sppg: SppgRow[]; label?: string; id: string;
}) {
  return (
    <label className="field" htmlFor={id}>
      <span>{label}</span>
      <Select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{sppg.length ? "Pilih dapur…" : "Belum ada dapur terdaftar"}</option>
        {sppg.map((s) => <option key={s.id} value={s.id}>{s.nama}</option>)}
      </Select>
    </label>
  );
}

export function SchoolPicker({ value, onChange, schools, sppgId, label = "Sekolah", id }: {
  value: string; onChange: (v: string) => void; schools: SchoolRow[]; sppgId?: string; label?: string; id: string;
}) {
  const list = sppgId ? schools.filter((s) => s.sppg_id === sppgId) : schools;
  return (
    <label className="field" htmlFor={id}>
      <span>{label}</span>
      <Select id={id} value={value} onChange={(e) => onChange(e.target.value)} disabled={!list.length}>
        <option value="">{list.length ? "Pilih sekolah…" : sppgId ? "Dapur ini belum punya sekolah" : "Belum ada sekolah"}</option>
        {list.map((s) => <option key={s.id} value={s.id}>{s.nama}</option>)}
      </Select>
    </label>
  );
}
