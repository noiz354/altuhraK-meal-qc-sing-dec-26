// CCTV debug log: terstruktur, satu pintu, bisa dimatikan via VITE_CCTV_DEBUG=0.
// Format: [cctv][<fitur>] <pesan> {data}. Cari di console dengan filter "cctv".
const ENABLED =
  (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_CCTV_DEBUG !== "0";

export function cctvLog(feat: string, msg: string, data?: unknown) {
  if (!ENABLED) return;
  const line = `[cctv][${feat}] ${msg}`;
  if (data !== undefined) {
    try {
      console.log(line, JSON.parse(JSON.stringify(data)));
    } catch {
      console.log(line);
    }
  } else {
    console.log(line);
  }
}
