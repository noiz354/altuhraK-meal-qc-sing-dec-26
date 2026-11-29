# Kartu GitHub Saja — F01–F45 (tanpa kode tempel)

Link = pola referensi saja, bukan dependensi. Bila bertentangan dengan P1 (gateway OpenAI-compatible via env, model lokal dilarang) dan P4 (advisory, tanpa vonis), pola dibuang. Lisensi/bintang belum terverifikasi = `?`.

| ID | Fitur | Status | Repo referensi | Lisensi | Dipakai untuk |
|---|---|---|---|---|---|
| F01 | Vision QC Q1–Q4 | PARTIAL | https://github.com/aihpi/pilotproject-food-waste | ? | Prompt foto→JSON % sisa/kuadran |
| F02 | SOP/halal RAG | PARTIAL | — | — | Blocker korpus D3, bukan repo |
| F03 | Voice note + TTS | PARTIAL | — | — | Gateway sudah cukup |
| F04/F20/F26 | OCR nota | PARTIAL | https://github.com/hellpuffyt/receipt-ocr | ? | Ekstraksi field + confidence (tanpa Tesseract) |
| F05 | Menu 2 mingguan | PARTIAL | — | — | AKG/TKPI Indonesia tidak ada di repo umum |
| F06 | Rantai dingin | PARTIAL | https://github.com/Oumayma-da/Cold_Chain_Monitoring_ioT | ? | Threshold + incident + eskalasi (tanpa hardware/Firebase) |
| F07 | NL-to-SQL | SPEC_ONLY | — | — | text2sql/SQLCoder = model lokal/LangChain (P1) |
| F08 | Triase keluhan | PARTIAL | https://github.com/scikit-learn/scikit-learn | BSD-3 | Baseline klasifikasi teks |
| F09 | Materi pelatihan | SPEC_ONLY | — | — | Konten belum ada |
| F10 | Cache/router/eval | PARTIAL | https://github.com/explosion/spaCy | MIT | Referensi eval saja |
| F11/F40 | Live pantau | PARTIAL | https://github.com/aiortc/aiortc | BSD-3 | Pola streaming; verdict dari frame dilarang (ADR-0005) |
| F12–F13 | Pendaftaran SPPG/sekolah | BUILD | — internal | — | Tidak disentuh |
| F14 | Rute pasok | BUILD | https://github.com/ghyze/osrm-backend | BSD-2 | Referensi rute saja |
| F15–F16 | Jadwal / pemberangkatan | BUILD | — internal | — | Tidak disentuh |
| F17 | Agregat sisa | PARTIAL | https://github.com/plotly/plotly.py | MIT | Pola agregasi bukti |
| F18–F19 | Pengalihan / eval supplier | BUILD | — internal | — | Tidak disentuh |
| F21 | Rekap pembayaran | BUILD | https://github.com/michi-miller/awesome-fastapi | MIT | Referensi struktur |
| F22 | Siklus ompreng | BUILD | — internal | — | Tidak disentuh |
| F23 | Antrean offline | PARTIAL | https://github.com/jakearchibald/idb-keyval | Apache-2.0 | Pola antrean lokal |
| F24 | Pantangan | BUILD | — internal | — | Tidak disentuh |
| F25 | Retake precheck | BUILD | https://github.com/scikit-image/scikit-image | BSD-3 | Referensi metrik fokus |
| F27–F28 | Sidak / verifikasi rantai | BUILD | https://github.com/keanemind/python-constraint | BSD-3 | Hash-chain tetap internal |
| F29 | Eskalasi | PARTIAL | https://github.com/sqlalchemy/sqlalchemy | MIT | Pola tier/ACK; jangan tambah ORM |
| F30 | Onboarding | BUILD | — internal | — | Tidak disentuh |
| F31–F36 | Cup/opt-out/pencairan/kuota/fraud/medis | FLAG | — | — | Simulasi |
| F37 | CCTV analytics | FLAG | https://github.com/ultralytics/ultralytics | AGPL-3.0 | **Jangan adopsi** (AGPL + P4) |
| F38 | Native apps | FLAG | — | — | Link/QR |
| F39 | Dapur 3D | FLAG | https://github.com/mrdoob/three.js | MIT | Sudah vendor 0.187.0 |
| F41 | Voice Lab | PARTIAL | — | — | Induk F03 |
| F42 | Klip insiden | FLAG | https://github.com/unjs/mediabunny | MPL-2.0 | Pola rekam klip |
| F43 | Passkey | FLAG | https://github.com/Yubico/python-webauthn | BSD-2 | Pola WebAuthn |
| F44 | Face server | LOCKED | — | — | Ditolak P4 |
| F45 | Provider alternatif | RETIRED | — | — | Ganti vendor = env (P1) |
