// Adaptasi BARANGAY ResidentCsvImport: parser CSV quote-aware tanpa deps.
// Batas Meal QC: maksimal 1 MB, 1–200 baris, dedupe di dalam file.

export interface CsvRow {
  [header: string]: string;
}

export function parseCsv(text: string): CsvRow[] {
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const rows: string[][] = [];
  let cur: string[] = [];
  let cell = "";
  let inQuote = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (inQuote) {
      if (ch === '"') {
        if (text[i + 1] === '"') { cell += '"'; i++; }
        else inQuote = false;
      } else cell += ch;
    } else if (ch === '"') inQuote = true;
    else if (ch === ",") { cur.push(cell); cell = ""; }
    else if (ch === "\n") { cur.push(cell); cell = ""; rows.push(cur); cur = []; }
    else if (ch === "\r") { /* skip, \n berikutnya yang menutup */ }
    else cell += ch;
  }
  if (inQuote) throw new Error("CSV rusak: kutip tidak ditutup.");
  cur.push(cell);
  rows.push(cur);
  const clean = rows.filter((r) => r.some((c) => c.trim() !== ""));
  if (clean.length === 0) throw new Error("CSV kosong.");
  const header = clean[0]!.map((h) => h.trim());
  return clean.slice(1).map((r) => {
    const out: CsvRow = {};
    header.forEach((h, idx) => { out[h] = (r[idx] ?? "").trim(); });
    return out;
  });
}

export interface ImportValidation {
  rows: CsvRow[];
  errors: string[];
}

export function validateImportRows(rows: CsvRow[], required: string[]): ImportValidation {
  const errors: string[] = [];
  if (rows.length > 200) errors.push("Maksimal 200 baris.");
  const seen = new Set<string>();
  rows.forEach((r, idx) => {
    const line = idx + 2;
    for (const k of required) {
      if (!r[k]) errors.push(`Baris ${line}: ${k} kosong.`);
    }
    const dedupe = Object.values(r).join("|");
    if (seen.has(dedupe)) errors.push(`Baris ${line}: duplikat di file ini.`);
    seen.add(dedupe);
  });
  return { rows, errors };
}

export function csvTemplate(headers: string[]): string {
  return headers.join(",") + "\n";
}

export function downloadBlob(content: string, filename: string, type = "text/csv") {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
