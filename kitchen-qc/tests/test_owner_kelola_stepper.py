"""Kontrak stepper Kelola pro max: dropdown SPPG + Sheet, seleksi menu + porsi,
rekap nota + tautan pengajuan (desain agen flow, skill flow-forms + flow-sharing).

Satu section, tiga langkah bebas urutan, 1 aksi utama per langkah.
Status selalu badge teks Selesai/Aktif/Belum (tidak pernah hanya warna).
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
APP = (ROOT / "frontend" / "owner" / "src" / "App.tsx").read_text()
API = (ROOT / "frontend" / "owner" / "src" / "api.ts").read_text()
CSS = (ROOT / "frontend" / "owner" / "src" / "index.css").read_text()
LANG = (ROOT / "frontend" / "owner" / "src" / "lang.js").read_text()
BLOK = APP.split('aria-label="Alur SPPG menu invoice"')[1].split("</section>")[0]


def test_kelola_stepper_has_three_steps():
    assert 'aria-label="Alur SPPG menu invoice"' in APP
    assert APP.count('className={`kelola-step') == 3
    assert 'aria-current={kelolaStep === "sppg"' in APP
    assert 'aria-current={kelolaStep === "menu"' in APP
    assert 'aria-current={kelolaStep === "invoice"' in APP


def test_sppg_dropdown_and_sheet():
    # Dropdown pilih + buat baru, Sheet Dapur baru, tanpa form inline panjang.
    assert "Pilih dapur" in BLOK
    assert "Buat baru" in BLOK
    assert "Simpan dapur" in BLOK and BLOK.count("Simpan dapur") == 1
    assert "Tambah SPPG" in BLOK and BLOK.count("Tambah SPPG") == 1
    assert "<Sheet open={sppgSheet}" in APP
    assert "SheetTitle" in APP and "Dapur baru" in BLOK
    # Pilihan dipakai ulang menu (sinkron sppg_id), bukan ketik ulang.
    assert "setSppgId" in APP and "setMenuPlanForm" in BLOK


def test_single_primary_action_per_step():
    # 1 aksi utama per langkah; tanpa Next/Kembali di blok.
    assert "Berikutnya" not in BLOK and "Kembali" not in BLOK
    assert BLOK.count("Buat plan") == 2  # tombol + empty state merujuk aksi yang sama
    assert BLOK.count("Unggah nota") == 0  # uploader = input file, bukan tombol
    assert "Ajukan ke pemerintah" in BLOK
    assert "Tandai dibayar" in BLOK
    assert ">Bayar</button>" not in BLOK  # tombol mentah diganti


def test_menu_selection_and_portion():
    assert "Pilih hidangan" in BLOK
    assert "Porsi per hari" in BLOK
    assert "Unduh daftar belanja" in BLOK
    assert "Export CSV" not in BLOK  # label lama diganti
    assert "Kode plan" in BLOK and "Plan ID" not in BLOK


def test_invoice_recap_and_link():
    assert "Rekap nota" in BLOK
    assert "Tautan pengajuan" in BLOK
    assert "Salin tautan" in BLOK
    assert "Ajukan ke pemerintah" in BLOK
    assert "Simpan koreksi" in BLOK
    assert "Invoice ID" not in BLOK  # input mentah diganti uploader
    assert "?invoice=" in APP  # tautan client
    assert "export async function uploadInvoice" in API  # wrapper multipart baru


def test_pengajuan_pemerintah_dari_harga_bahan():
    assert "Pengajuan ke pemerintah" in BLOK
    assert "Hitung pengajuan" in BLOK
    assert "Status bayar instansi" in BLOK
    assert "Tanggal janji bayar" in BLOK
    assert "Cetak pengajuan" in BLOK
    assert "export async function hitungPengajuan" in API
    assert "export async function simpanPengajuan" in API


def test_kelola_stepper_status_never_color_only():
    for label in ('"Selesai"', '"Aktif"', '"Belum"', "Perlu dicek", "Tandai dibayar", "Dibayar"):
        assert label in APP, f"status teks {label} hilang"
    # invStatus mentah ("dikonfirmasi"/"belum_dikonfirmasi") dinormalisasi via
    # .replace("_"," ") + kamus EN; label ID tampil dari status server apa adanya.


def test_kelola_stepper_no_duplicate_cards():
    assert APP.count("Muat SPPG</button>") == 0  # tombol lama diganti dropdown otomatis
    assert APP.count("Export CSV") == 0
    assert APP.count(">Bayar</button>") == 0


def test_kelola_stepper_css_and_i18n():
    assert ".kelola-steps" in CSS and ".kelola-step.on" in CSS
    assert "outline-offset: 2px" in CSS
    for key in ("Pilih dapur", "Pilih hidangan", "Rekap nota", "Tautan pengajuan",
                "Ajukan ke pemerintah", "Selesai", "Aktif", "Belum"):
        assert key in LANG, f"kamus EN {key!r} hilang dari lang.js"


def test_no_dev_terms_or_dashes_in_new_strings():
    for bad in ("Plan ID", "Invoice ID", "Export CSV", ">Link<", "\u2014", "\u2013"):
        assert bad not in BLOK, f"istilah terlarang {bad!r} di blok Kelola"
