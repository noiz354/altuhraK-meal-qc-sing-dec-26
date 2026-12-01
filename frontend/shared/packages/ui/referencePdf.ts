// Ported & adapted from BARANGAY admin-portal lib/pdf/reference-guide.ts (MIT, hand-rolled PDF,
// tanpa jspdf/pdf-lib). Adaptasi Meal QC: panduan referensi SOP/indikasi untuk owner/admin.

export interface PdfSection {
  title: string;
  lines: string[];
}

function escapePdf(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)").replace(/\r/g, " ");
}

export function buildReferenceGuidePdf(sections: PdfSection[], title = "Panduan Referensi Meal QC"): Uint8Array {
  const esc = escapePdf;
  const tLine = (x: number, y: number, size: number, font: "F1" | "F2", s: string) =>
    `BT /${font} ${size} Tf 16 ${y} Td (${esc(s)}) Tj ET`;
  // Font objects: 3 = Helvetica, 4 = Helvetica-Bold. Pages object: 2. Catalog: 1.
  const pages: string[] = [];
  let page = "";
  let y = 780;
  const emit = (s: string, size: number, font: "F1" | "F2") => {
    if (y < 40) { pages.push(page); page = ""; y = 780; }
    page += tLine(16, y, size, font, s) + "\n";
    y -= size + 4;
  };
  emit(title, 16, "F2");
  emit("Data simulasi — bukan bukti QC.", 10, "F1");
  y -= 6;
  for (const sec of sections) {
    emit(sec.title, 13, "F2");
    for (const l of sec.lines) emit(l, 11, "F1");
    y -= 8;
  }
  pages.push(page);

  const objs: Array<[number, string]> = [
    [1, "<< /Type /Catalog /Pages 2 0 R >>"],
    [3, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"],
    [4, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>"],
  ];
  let nextId = 5;
  const pageIds: number[] = [];
  for (const p of pages) {
    const streamId = nextId++;
    const pageId = nextId++;
    objs.push([streamId, `<< /Length ${p.length} >>\nstream\n${p}endstream`]);
    objs.push([pageId, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Contents ${streamId} 0 R /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> >>`]);
    pageIds.push(pageId);
  }
  objs.push([2, `<< /Type /Pages /Kids [${pageIds.map((k) => `${k} 0 R`).join(" ")}] /Count ${pageIds.length} >>`]);
  objs.sort((a, b) => a[0] - b[0]);

  const parts: string[] = ["%PDF-1.4"];
  const offsets = new Map<number, number>();
  let at = 9; // setelah "%PDF-1.4\n"
  for (const [id, body] of objs) {
    offsets.set(id, at);
    const text = `${id} 0 obj\n${body}\nendobj\n`;
    parts.push(text);
    at += text.length;
  }
  const xrefAt = at;
  const size = objs.length + 1;
  parts.push("xref");
  parts.push(`0 ${size}`);
  parts.push("0000000000 65535 f");
  for (let i = 1; i < size; i++) {
    parts.push(String(offsets.get(i) ?? 0).padStart(10, "0") + " 00000 n");
  }
  parts.push("trailer");
  parts.push(`<< /Size ${size} /Root 1 0 R >>`);
  parts.push("startxref");
  parts.push(String(xrefAt));
  parts.push("%%EOF");
  return new TextEncoder().encode(parts.join(""));
}

export function downloadPdf(sections: PdfSection[], filename: string, title?: string) {
  const bytes = buildReferenceGuidePdf(sections, title);
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
