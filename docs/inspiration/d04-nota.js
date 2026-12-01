/* D04 Nota supplier (AT-06 / F04/F20/F26) — tampil di layar Dapur (view-dapur).
   Kontrak: tabel rows + label `basis` + selisih bila != 0 (penanda
   `mismatch`) + baris `needs_review` menonjol; bila `total_diketahui:false`
   tulis "belum dibaca" (bukan "Rp 0"). Teks nama baris di-escape
   (escapeHtml) sehingga `<script>` tampil sebagai teks.
   Tanpa API: mode simulasi (contoh statis). Avec API konfigurasi:
   POST /v1/invoices + PUT /v1/invoices/{id}/koreksi.
   Dimuat lazy via import("./d04-nota.js") agar OFF = 0 byte di luar Dapur.
*/
export const D04 = (() => {
  function escapeHtml(s) {
    return String(s ?? "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  }

  function fmtRp(v) {
    if (v == null || v === "") return "—";
    return "Rp " + Number(v).toLocaleString("id-ID");
  }

  // Render satu invoice ke DOM (data dari GET/POST invoices).
  function render(inv, root) {
    const r = root || document;
    const basis = r.querySelector("#d04-basis");
    const tabel = r.querySelector("#d04-tabel");
    const tbody = r.querySelector("#d04-tbody");
    const selisihEl = r.querySelector("#d04-selisih");
    const totalEl = r.querySelector("#d04-total");
    if (basis) basis.textContent = "basis: " + (inv.basis ?? "-");
    tbody.innerHTML = "";
    for (const row of inv.rows || []) {
      const tr = document.createElement("tr");
      tr.innerHTML =
        "<td>" + escapeHtml(row.nama) + "</td>" +
        "<td>" + escapeHtml(row.qty) + "</td>" +
        "<td>" + escapeHtml(row.harga_satuan == null ? "—" : fmtRp(row.harga_satuan)) + "</td>" +
        "<td>" + escapeHtml(row.total == null ? "—" : fmtRp(row.total)) + "</td>" +
        "<td>" + (row.needs_review ? '<span class="badge warn">Perlu dicek</span>' : "") +
        (row.mismatch_baris ? ' <span class="badge danger">mismatch</span>' : "") + "</td>";
      tbody.appendChild(tr);
    }
    tabel.hidden = false;
    // total_diketahui:false -> "belum dibaca" (bukan "Rp 0").
    totalEl.textContent = inv.total_diketahui ? fmtRp(inv.total_rp) : "belum dibaca";
    // selisih hanya bila != 0, dengan penanda mismatch.
    if (inv.selisih != null && inv.selisih !== 0) {
      selisihEl.hidden = false;
      selisihEl.innerHTML = "selisih: " + escapeHtml(fmtRp(inv.selisih)) +
        (inv.mismatch ? ' <span class="badge danger">mismatch</span>' : "");
    } else {
      selisihEl.hidden = true;
    }
    return true;
  }

  return { escapeHtml, fmtRp, render };
})();
