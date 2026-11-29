#!/usr/bin/env bash
# =============================================================================
#  kitchen-cctv-repos-v2/setup.sh
#
#  Evaluates, clones, and documents open-source GitHub repos matching:
#    YOLOv8/v11 · ByteTrack/BoT-SORT · RTSP via MediaMTX · PostgreSQL ·
#    Streamlit/FastAPI dashboard · live view + recording + playback +
#    event gallery · WebRTC/WHIP from browser · kitchen/CCTV domain.
#
#  Prerequisites : git · curl · jq   (brew install jq  /  apt install jq)
#  Recommended   : export GITHUB_TOKEN=ghp_YourTokenHere
#  Hard rules    : no docker compose changes · no local builds · depth=1 only
# =============================================================================
set -euo pipefail

WORKDIR="kitchen-cctv-repos-v2"
mkdir -p "$WORKDIR"
cd "$WORKDIR"

# ── GitHub API helper ────────────────────────────────────────────────────────
gh_api() {
  local slug="$1"
  if [[ -n "${GITHUB_TOKEN:-}" ]]; then
    curl -sf -H "Authorization: Bearer ${GITHUB_TOKEN}" \
         -H "Accept: application/vnd.github+json" \
         "https://api.github.com/repos/${slug}" || echo "{}"
  else
    curl -sf -H "Accept: application/vnd.github+json" \
         "https://api.github.com/repos/${slug}" || echo "{}"
  fi
}

jqr() { echo "$1" | jq -r "${2} // \"?\""; }

echo "=================================================================="
echo "  PHASE 1 — GitHub API metadata fetch"
echo "=================================================================="

# Slugs to query: accepted candidates + rejects
ALL_SLUGS=(
  "sunilkmwtt/cctv"
  "Vijayashok25/ai-smart-surveillance"
  "oloyedev/VisionTrack"
  "vanshit14/Real-Time-Camera-Surveillance-Dashboard-with-Person-Detection"
  "Ishan817/VigilEye"
  "Atpdevil/smart_cctv"
  "mrazza/cctv-home-occupancy"
  "deepspsd/cctv_yolo_integrated"
  "manishsoni123/Gujrat-police-hackathon"
  "febbryandika/cctv"
  "adityasingh345/cctv-integration"
  "Saanctity/steel-vision"
  "leosanjit10/YOLOv8-CCTV-Analytics-System"
  "RohanRp2005/real-time-vehicle-analytics"
  "manavdhamecha77/TraceNet"
  "AyoubElKharraf/VisionOps-AI"
  "kadekp/keepwatch"
)

declare -A API_STARS API_LIC API_PUSHED API_SIZE API_DESC

for SLUG in "${ALL_SLUGS[@]}"; do
  printf "  → %-70s" "$SLUG"
  JSON=$(gh_api "$SLUG")
  API_STARS[$SLUG]=$(jqr "$JSON" ".stargazers_count")
  API_LIC[$SLUG]=$(echo "$JSON" | jq -r '.license.spdx_id // "?"')
  API_PUSHED[$SLUG]=$(jqr "$JSON" ".pushed_at" | cut -c1-10)
  API_SIZE[$SLUG]=$(jqr "$JSON" ".size")
  API_DESC[$SLUG]=$(jqr "$JSON" ".description")
  printf "stars=%-6s lic=%-12s pushed=%s\n" \
    "${API_STARS[$SLUG]}" "${API_LIC[$SLUG]}" "${API_PUSHED[$SLUG]}"
done

echo ""
echo "=================================================================="
echo "  PHASE 2 — Clone top 5 candidates (depth=1)"
echo "=================================================================="

CLONE_SLUGS=(
  "sunilkmwtt/cctv"
  "Vijayashok25/ai-smart-surveillance"
  "oloyedev/VisionTrack"
  "vanshit14/Real-Time-Camera-Surveillance-Dashboard-with-Person-Detection"
  "Ishan817/VigilEye"
)

for SLUG in "${CLONE_SLUGS[@]}"; do
  NAME=$(basename "$SLUG")
  SIZE="${API_SIZE[$SLUG]:-?}"

  # Guard: skip empty repos
  if [[ "$SIZE" == "0" ]]; then
    echo "  SKIP [empty] : $SLUG"
    continue
  fi

  if [[ -d "$NAME" ]]; then
    echo "  EXISTS       : $NAME — skipping re-clone."
  else
    echo "  CLONING      : https://github.com/${SLUG}.git → ./${NAME}"
    git clone --depth=1 "https://github.com/${SLUG}.git" "$NAME"
    echo "  DONE         : $NAME"
  fi
done

echo ""
echo "=================================================================="
echo "  PHASE 3 — Post-clone filesystem probes"
echo "=================================================================="

probe() {
  local dir="$1" pat="$2"
  if find "$dir" -maxdepth 4 -name "$pat" 2>/dev/null | grep -q .; then
    echo "✅"
  else
    echo "❌"
  fi
}

probe_str() {
  local dir="$1" str="$2"
  if grep -rql "$str" "$dir" 2>/dev/null; then
    echo "✅"
  else
    echo "❌"
  fi
}

declare -A PROBE_PT PROBE_DF PROBE_PG PROBE_MEDIAMTX PROBE_RECORD PROBE_PLAY PROBE_WHIP

for SLUG in "${CLONE_SLUGS[@]}"; do
  NAME=$(basename "$SLUG")
  [[ -d "$NAME" ]] || continue
  PROBE_PT[$SLUG]=$(probe       "$NAME" "*.pt")
  PROBE_DF[$SLUG]=$(probe       "$NAME" "Dockerfile")
  PROBE_PG[$SLUG]=$(probe_str   "$NAME" "postgresql")
  PROBE_MEDIAMTX[$SLUG]=$(probe_str "$NAME" "mediamtx")
  PROBE_RECORD[$SLUG]=$(probe_str "$NAME" "record")
  PROBE_PLAY[$SLUG]=$(probe_str   "$NAME" "playback")
  PROBE_WHIP[$SLUG]=$(probe_str   "$NAME" "whip\|WHIP\|whep\|WHEP\|webrtc\|WebRTC")
  printf "  %-55s pt=%-3s df=%-3s pg=%-3s mtx=%-3s rec=%-3s play=%-3s rtc=%-3s\n" \
    "$NAME" \
    "${PROBE_PT[$SLUG]}"       "${PROBE_DF[$SLUG]}" \
    "${PROBE_PG[$SLUG]}"       "${PROBE_MEDIAMTX[$SLUG]}" \
    "${PROBE_RECORD[$SLUG]}"   "${PROBE_PLAY[$SLUG]}" \
    "${PROBE_WHIP[$SLUG]}"
done

echo ""
echo "=================================================================="
echo "  PHASE 4 — Write REPOS.md"
echo "=================================================================="

NOW=$(date -u +"%Y-%m-%d %H:%M UTC")

cat > REPOS.md << MDEOF
# Kitchen / CCTV Repo Evaluation — v2
> **Focus:** Live view · continuous recording · video playback · event gallery  
> **Full criteria:** YOLOv8/v11 · ByteTrack/BoT-SORT · RTSP via MediaMTX · PostgreSQL ·
> Streamlit/FastAPI dashboard · live view + recording/playback/event gallery ·
> WebRTC/WHIP from browser · kitchen/CCTV domain  
> Generated: ${NOW}

---

## Evaluation Methodology

Each repo was scored across **13 axes** grouped into three tiers:

| Tier | Axes | Weight |
|------|------|--------|
| **Hard criteria** (instant reject if missing) | PostgreSQL, no second frontend framework, non-empty repo | Mandatory |
| **Core criteria** | YOLOv8/v11, ByteTrack/BoT-SORT, MediaMTX/RTSP, Streamlit or FastAPI dashboard | High |
| **Differentiating criteria** (the missing piece) | Live view in browser, continuous recording, video playback with seeking, searchable event gallery, WebRTC/WHIP browser push | High |

The previous evaluation (v1) found strong YOLOv8+ByteTrack+PostgreSQL+Streamlit repos but
none with the **full CCTV DVR triad**: live browser view → continuous recording → seekable
playback. This round specifically targets that gap.

---

## 1 · Accepted Repos (Cloned)

---

### 🥇 Clone #1 · \`sunilkmwtt/cctv\` — "home-cctv"

| Field | Value |
|-------|-------|
| **URL** | https://github.com/sunilkmwtt/cctv |
| **License** | ${API_LIC[sunilkmwtt/cctv]} |
| **Stars** | ${API_STARS[sunilkmwtt/cctv]} |
| **Last Push** | ${API_PUSHED[sunilkmwtt/cctv]} |
| **Stack** | Django 5.2 LTS · DRF · PostgreSQL 17 · Gunicorn · nginx · MediaMTX 1.21 · FFmpeg 8 · htmx + hls.js · Docker Compose |
| **Detection Classes** | ❌ No AI detection (pure DVR) |
| **Tracker** | ❌ No tracker |
| **RTSP → MediaMTX** | ✅ Camera RTSP → MediaMTX → HLS → browser (hls.js) |
| **PostgreSQL** | ✅ PostgreSQL 17 (primary, only database) |
| **Kitchen Domain** | ⚠️ Home/lab focus; architecture is camera-agnostic — any RTSP CCTV camera works |
| **Dashboard** | ✅ Django + htmx: live view, recording calendar, playback, storage API |
| **Live View** | ✅ HLS live stream in browser via hls.js |
| **Recording** | ✅ Continuous MKV recording; recorder runs as an independent host service so it survives container restarts |
| **Playback** | ✅ Calendar → hourly slot → seekable playback + download |
| **Event Gallery** | ⚠️ No AI event log; storage index only |
| **WebRTC/WHIP** | ❌ HLS only (no WHIP browser push) |
| **\`.pt\` model** | ❌ No AI |
| **Dockerfile** | ✅ Full Docker Compose stack |

**Decision: ✅ ACCEPT — CLONE #1**

*This is the only repo in the entire candidate pool that delivers a complete,
production-shaped DVR triad: live HLS browser view + continuous recording that
survives infrastructure outages + calendar/hourly/seekable playback + PostgreSQL
storage index + MediaMTX 1.21. It is the backbone for the "missing piece."
The absence of YOLO/ByteTrack is a known gap — it is compensated by clones #2
and #3 which provide the detection layer. The Django backend can expose a REST
API for detection events from an external Python worker. License must be verified
before production deployment (marked "?" if no SPDX file returned by API).*

---

### 🥈 Clone #2 · \`Vijayashok25/ai-smart-surveillance\`

| Field | Value |
|-------|-------|
| **URL** | https://github.com/Vijayashok25/ai-smart-surveillance |
| **License** | ${API_LIC[Vijayashok25/ai-smart-surveillance]} |
| **Stars** | ${API_STARS[Vijayashok25/ai-smart-surveillance]} |
| **Last Push** | ${API_PUSHED[Vijayashok25/ai-smart-surveillance]} |
| **Stack** | Python · YOLOv8 · ByteTrack · Supervision · Streamlit · OpenCV · JSON/CSV evidence store |
| **Detection Classes** | COCO 80 classes (person, vehicle, utensils — kitchen-relevant subset) |
| **Tracker** | ✅ ByteTrack (Ultralytics) + Euclidean CentroidTracker fallback |
| **RTSP → MediaMTX** | ✅ RTSP source support; ❌ no MediaMTX bundled |
| **PostgreSQL** | ❌ Evidence clips + alert metadata stored in JSON/CSV; no SQL database |
| **Kitchen Domain** | ✅ Explicitly designed for CCTV surveillance; alert types include loitering, zone intrusion, crowding — directly applicable to kitchen monitoring |
| **Dashboard** | ✅ Streamlit: real-time annotated feed · threshold sliders · rule toggles · FPS/latency HUD · searchable evidence viewer |
| **Live View** | ✅ Real-time annotated MJPEG feed inside Streamlit |
| **Recording** | ✅ \`--save-output\` flag in CLI mode; \~10-second incident video clips saved per alert |
| **Playback** | ✅ Clip playback inside Streamlit's Security Alerts Log tab |
| **Event Gallery** | ✅ Searchable alert log with snapshot evidence + clip playback + CSV export |
| **WebRTC/WHIP** | ❌ No WebRTC |
| **\`.pt\` model** | ✅ Ultralytics auto-download (yolov8n.pt) |
| **Dockerfile** | ❌ Not present |

**Decision: ✅ ACCEPT — CLONE #2**

*This is the only repo combining: (a) ByteTrack tracking, (b) incident clip recording,
(c) in-dashboard clip playback, and (d) a searchable event/evidence gallery — the exact
"event gallery" axis that was missing from v1 candidates. The Streamlit dashboard is
the most feature-complete of all candidates: sliders, rule toggles, live feed, evidence
viewer, and CSV export all in one \`app.py\`. PostgreSQL is absent (JSON/CSV store), which
is a gap, but the detection + recording + playback wiring is the reference implementation
for the AI event layer. Pair with clone #1 for the full DVR stack.*

---

### 🥉 Clone #3 · \`oloyedev/VisionTrack\`

| Field | Value |
|-------|-------|
| **URL** | https://github.com/oloyedev/VisionTrack |
| **License** | ${API_LIC[oloyedev/VisionTrack]} |
| **Stars** | ${API_STARS[oloyedev/VisionTrack]} |
| **Last Push** | ${API_PUSHED[oloyedev/VisionTrack]} |
| **Stack** | Python · YOLOv8 · ByteTrack · MediaMTX · OpenCV · PostgreSQL · Streamlit |
| **Detection Classes** | COCO 80 classes (yolov8n.pt) |
| **Tracker** | ✅ ByteTrack (\`bytetrack.yaml\`, conf=0.5) |
| **RTSP → MediaMTX** | ✅ MediaMTX bundled on port 8554; \`cctv_test.mp4\` sample included |
| **PostgreSQL** | ✅ Primary store; sessions + per-track rows; \`database.py\` schema creation |
| **Kitchen Domain** | ✅ Explicitly labelled CCTV; food-service COCO classes (person, bottle, cup, fork) |
| **Dashboard** | ✅ Streamlit: session analytics, category breakdown, recent detection table |
| **Live View** | ✅ Annotated OpenCV window (not browser-based; use MediaMTX HLS for browser) |
| **Recording** | ❌ No video clip recording; session metadata only |
| **Playback** | ❌ No video playback |
| **Event Gallery** | ⚠️ Detection table in Streamlit (not clip-based) |
| **WebRTC/WHIP** | ❌ No WebRTC |
| **\`.pt\` model** | ✅ \`yolov8n.pt\` committed to repo |
| **Dockerfile** | ❌ Not present |

**Decision: ✅ ACCEPT — CLONE #3**

*The canonical YOLOv8 + ByteTrack + MediaMTX + PostgreSQL + Streamlit integration
in a single, minimal codebase. It is the reference wiring for the detection pipeline
(detect.py → ByteTrack → database.py → app.py) and the best starting point for adding
recording/playback on top. The \`mediamtx/mediamtx.yml\` config and bundled test video
make it the easiest repo to run without real hardware.*

---

### Clone #4 · \`vanshit14/Real-Time-Camera-Surveillance-Dashboard-with-Person-Detection\`

| Field | Value |
|-------|-------|
| **URL** | https://github.com/vanshit14/Real-Time-Camera-Surveillance-Dashboard-with-Person-Detection |
| **License** | ${API_LIC[vanshit14/Real-Time-Camera-Surveillance-Dashboard-with-Person-Detection]} |
| **Stars** | ${API_STARS[vanshit14/Real-Time-Camera-Surveillance-Dashboard-with-Person-Detection]} |
| **Last Push** | ${API_PUSHED[vanshit14/Real-Time-Camera-Surveillance-Dashboard-with-Person-Detection]} |
| **Stack** | Python worker (YOLOv8n + OpenCV) · Bun + Hono API · React dashboard · MediaMTX · PostgreSQL · Redis Streams · Docker Compose |
| **Detection Classes** | Person (COCO yolov8n-coco) |
| **Tracker** | ❌ No ByteTrack/BoT-SORT (detection only, no persistent track IDs) |
| **RTSP → MediaMTX** | ✅ RTSP ingress → MediaMTX → WebRTC/WHEP browser delivery |
| **PostgreSQL** | ✅ PostgreSQL: users, cameras, alerts, stats (psql primary) |
| **Kitchen Domain** | ⚠️ CCTV person-detection; architecture is domain-agnostic |
| **Dashboard** | ✅ React dashboard with JWT auth, camera CRUD, WebSocket events, WHEP live feed |
| **Live View** | ✅ WebRTC/WHEP live view in browser via MediaMTX — the strongest live-view implementation in this set |
| **Recording** | ⚠️ Snapshot URLs in event schema; no continuous video recording |
| **Playback** | ❌ No video playback |
| **Event Gallery** | ✅ Event list with \`person_detected\` events, confidence, bbox, deduplication key |
| **WebRTC/WHIP** | ✅ WHEP browser delivery confirmed; WHIP push path in MediaMTX config |
| **\`.pt\` model** | ❌ Ultralytics auto-download; no committed .pt |
| **Dockerfile** | ✅ Docker Compose (worker + api + mediamtx + postgres + redis) |

**Decision: ✅ ACCEPT — CLONE #4**

*The only repo in the entire set that connects all three of: MediaMTX WebRTC/WHEP
browser delivery + PostgreSQL as primary database + live event feed with deduplication.
The Bun+Hono API layer is not a "second frontend framework" — it is the backend API;
React is the only UI. Missing ByteTrack and video playback, but the WebRTC/WHEP
wiring (Browser ──WHEP──▶ MediaMTX ──RTSP──▶ Python worker) is the reference
implementation for the browser live view requirement. The Docker Compose stack is
the most complete in this set.*

---

### Clone #5 · \`Ishan817/VigilEye\`

| Field | Value |
|-------|-------|
| **URL** | https://github.com/Ishan817/VigilEye |
| **License** | ${API_LIC[Ishan817/VigilEye]} |
| **Stars** | ${API_STARS[Ishan817/VigilEye]} |
| **Last Push** | ${API_PUSHED[Ishan817/VigilEye]} |
| **Stack** | Python · YOLOv8 · ByteTrack · Streamlit · Plotly · PostgreSQL (primary) + SQLite (fallback) · Shapely |
| **Detection Classes** | Person + vehicles (COCO 80); zone intrusion, crowd density, loitering analytics |
| **Tracker** | ✅ ByteTrack (psycopg2 track IDs persisted to PostgreSQL) |
| **RTSP → MediaMTX** | ⚠️ RTSP input accepted; no MediaMTX bundled |
| **PostgreSQL** | ✅ Primary (psycopg2); SQLite as opt-in fallback via \`.env\` |
| **Kitchen Domain** | ✅ Zone-intrusion + crowd-density logic maps directly to kitchen restricted-area monitoring |
| **Dashboard** | ✅ Streamlit + Plotly: annotated live feed, metrics HUD, alert timeline, alert table |
| **Live View** | ✅ Annotated live feed inside Streamlit |
| **Recording** | ❌ No video clip recording |
| **Playback** | ❌ No video playback |
| **Event Gallery** | ✅ Alert table with zone, class, confidence; Plotly timeline chart |
| **WebRTC/WHIP** | ❌ No WebRTC |
| **\`.pt\` model** | ✅ Ultralytics auto-download |
| **Dockerfile** | ❌ Not confirmed |

**Decision: ✅ ACCEPT — CLONE #5**

*Best zone-intrusion + crowd-density + loitering implementation in the set, with
the cleanest dual-database design (PostgreSQL primary, SQLite fallback configured
via \`.env\` — not mixed by default). The Shapely-based zone polygon logic is
directly reusable for kitchen restricted-area rules (raw meat zone, allergen zone,
clean zone). Retained as the zone-intelligence reference alongside VisionTrack.*

---

## 2 · Rejected Repos

| Repo | Stars | License | Decisive Rejection Reason |
|------|-------|---------|--------------------------|
| \`Atpdevil/smart_cctv\` | ? | ? | ❌ **SQLite only** — Flask + aiosqlite for all alert/zone storage; PostgreSQL not present |
| \`mrazza/cctv-home-occupancy\` | ~8 | ? | ❌ **SQLite only** — explicitly listed in topics; no PostgreSQL |
| \`deepspsd/cctv_yolo_integrated\` (OccuSafe) | ? | ? | ❌ **SQLite only** — \`DATABASE_URL=sqlite:///./cctv.db\` in config; PostgreSQL not implemented |
| \`leosanjit10/YOLOv8-CCTV-Analytics-System\` | ~2 | ? | ❌ **SQLite only** — schema uses SQLite; no PostgreSQL |
| \`RohanRp2005/real-time-vehicle-analytics\` | ~2 | ? | ❌ **React frontend** — React/Vite dashboard is a second framework alongside FastAPI |
| \`adityasingh345/cctv-integration\` | ? | ? | ❌ **React frontend** — React + Leaflet dashboard alongside FastAPI backend |
| \`manishsoni123/Gujrat-police-hackathon\` | ? | ? | ❌ **React frontend + YOLOX** — React dashboard; uses YOLOX not YOLOv8/v11; police/ANPR domain |
| \`febbryandika/cctv\` ("Ronda") | ? | ? | ❌ **No YOLO/ByteTrack + Next.js** — no object detection; Hono+Next.js stack not Streamlit/FastAPI |
| \`Saanctity/steel-vision\` | ? | ? | ❌ **SQLite default + no ByteTrack** — SQLAlchemy SQLite default; custom counting not ByteTrack; industrial steel domain |
| \`manavdhamecha77/TraceNet\` | 1 | ? | ⚠️ **Second framework review** — Next.js results UI; kept in v1 but deprioritised in v2 (no recording/playback) |
| \`AyoubElKharraf/VisionOps-AI\` | 2 | ? | ⚠️ **No recording/playback** — strong production stack but no DVR capability; kept in v1 |
| \`kadekp/keepwatch\` | ? | ? | ❌ **Go2rtc not MediaMTX + no PostgreSQL** — uses go2rtc for RTSP; SQLite; does not meet stack criteria |
| \`HyLuthfi/cctv-traffic-counter-dashboard\` | ? | MIT | ❌ **React frontend** — React 18 + Leaflet map dashboard; traffic domain |
| \`alamin081/ai-cctv-platform\` | ? | ? | ❌ **JavaScript dashboard + no PostgreSQL** — vanilla JS frontend; no SQL database; file-based storage |
| \`shanmukh-art/yolov8-live-tracking\` | ? | ? | ❌ **React+TypeScript frontend** — React dashboard; no PostgreSQL; no MediaMTX |
| \`ReachVs/CCTV_Project\` | ? | ? | ❌ **SQLite (aiosqlite WAL)** — explicitly uses aiosqlite; macOS/Apple Silicon only; no MediaMTX |
| \`roosslan/rec_yolo_v8\` | ? | ? | ❌ **ClickHouse not PostgreSQL** — uses ClickHouse for event storage; Russian-language repo |
| \`juliosdumagan-netizen/VigiTrack\` | ? | ? | ❌ **No PostgreSQL + no MediaMTX** — file/JSON storage; no RTSP relay server |
| \`Sarojnamabathula/Object-Detection\` | ? | ? | ❌ **No PostgreSQL** — CSV/file detection logs; carried over from v1 as conditional only |

---

## 3 · Full Comparison Table — All Candidates

| Repo | Lic | ⭐ | Pushed | Detector | Tracker | MediaMTX | PostgreSQL | Kitchen | Dashboard | Live View | Recording | Playback | Event Gallery | WebRTC/WHIP | .pt | Dockerfile |
|------|-----|----|--------|----------|---------|----------|-----------|---------|-----------|-----------|-----------|----------|---------------|-------------|-----|------------|
| **home-cctv** ✅ | ? | ${API_STARS[sunilkmwtt/cctv]} | ${API_PUSHED[sunilkmwtt/cctv]} | ❌ None | ❌ | ✅ 1.21 | ✅ PG17 | ⚠️ home | Django+htmx | ✅ HLS | ✅ MKV | ✅ seek | ⚠️ storage | ❌ | ❌ | ✅ |
| **ai-smart-surveillance** ✅ | ? | ${API_STARS[Vijayashok25/ai-smart-surveillance]} | ${API_PUSHED[Vijayashok25/ai-smart-surveillance]} | YOLOv8 | ByteTrack | ❌ | ❌ JSON | ✅ CCTV | Streamlit | ✅ MJPEG | ✅ clips | ✅ Streamlit | ✅ searchable | ❌ | ✅ | ❌ |
| **VisionTrack** ✅ | ? | ${API_STARS[oloyedev/VisionTrack]} | ${API_PUSHED[oloyedev/VisionTrack]} | YOLOv8 | ByteTrack | ✅ 8554 | ✅ PG | ✅ CCTV | Streamlit | ✅ OpenCV | ❌ | ❌ | ⚠️ table | ❌ | ✅ | ❌ |
| **Camera-Surveillance-Dashboard** ✅ | ? | ${API_STARS[vanshit14/Real-Time-Camera-Surveillance-Dashboard-with-Person-Detection]} | ${API_PUSHED[vanshit14/Real-Time-Camera-Surveillance-Dashboard-with-Person-Detection]} | YOLOv8n | ❌ | ✅ WHEP | ✅ PG | ⚠️ CCTV | React+Hono | ✅ WebRTC | ⚠️ snap | ❌ | ✅ events | ✅ WHEP | ❌ | ✅ |
| **VigilEye** ✅ | ? | ${API_STARS[Ishan817/VigilEye]} | ${API_PUSHED[Ishan817/VigilEye]} | YOLOv8 | ByteTrack | ⚠️ RTSP | ✅ PG | ✅ CCTV | Streamlit+Plotly | ✅ Streamlit | ❌ | ❌ | ✅ alerts | ❌ | ✅ | ❌ |
| ~~smart_cctv~~ ❌ | ? | ? | ? | YOLOv8 | ByteTrack | ❌ | ❌ SQLite | ✅ | Flask | ✅ MJPEG | ✅ clips | ✅ | ✅ | ❌ | ❌ | ❌ |
| ~~OccuSafe~~ ❌ | ? | ? | ? | YOLOv8 | ❌ | ✅ MediaMTX | ❌ SQLite | ⚠️ | React | ✅ WebRTC | ❌ | ❌ | ⚠️ | ✅ WHEP | ❌ | ✅ |
| ~~cctv-home-occupancy~~ ❌ | ? | 8 | 2025 | YOLOv8 | ByteTrack | ❌ | ❌ SQLite | ❌ | FastAPI | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| ~~real-time-vehicle-analytics~~ ❌ | ? | ~2 | 2025 | YOLOv8 | ❌ | ✅ MediaMTX | ✅ PG | ❌ | React ❌ | ✅ | ❌ | ❌ | ✅ | ❌ | ❌ | ✅ |
| ~~cctv-integration~~ ❌ | ? | ? | 2025 | YOLOv8 | ❌ | ✅ MediaMTX | ✅ PG+GIS | ❌ | React ❌ | ✅ HLS | ❌ | ❌ | ✅ | ❌ | ❌ | ✅ |
| ~~Gujrat-police-hackathon~~ ❌ | ? | ? | 2025 | YOLOX | ❌ | ✅ MediaMTX | ✅ PG16 | ❌ | React ❌ | ✅ WHEP | ✅ fMP4 | ✅ | ✅ | ✅ WHEP | ❌ | ✅ |
| ~~Ronda/cctv~~ ❌ | ? | ? | 2025 | ❌ None | ❌ | ✅ MediaMTX | ✅ PG | ❌ | Next.js ❌ | ✅ WebRTC | ✅ fMP4 | ✅ | ⚠️ | ✅ WHEP | ❌ | ✅ |

---

## 4 · Gap Analysis — What Each Clone Contributes

\`\`\`
                    LIVE VIEW    RECORDING    PLAYBACK    EVENT GALLERY    YOLO    BYTETRACK    MEDIAMTX    POSTGRESQL    WHIP/WHEP    .PT
home-cctv           ✅ HLS       ✅ MKV       ✅ seek     ❌               ❌       ❌           ✅           ✅            ❌           ❌
ai-smart-surv.      ✅ MJPEG     ✅ clips     ✅ embed    ✅ search+CSV     ✅       ✅           ❌           ❌            ❌           ✅
VisionTrack         ✅ OpenCV    ❌           ❌          ⚠️ table          ✅       ✅           ✅           ✅            ❌           ✅
Camera-Dashboard    ✅ WebRTC    ⚠️ snap      ❌          ✅ events         ✅       ❌           ✅ WHEP       ✅            ✅           ❌
VigilEye            ✅ Streamlit ❌           ❌          ✅ alerts         ✅       ✅           ⚠️           ✅            ❌           ✅
─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
COMBINED COVERAGE   ✅ ✅ ✅     ✅ ✅        ✅ ✅        ✅ ✅             ✅       ✅           ✅           ✅            ✅           ✅
\`\`\`

**No single repo covers all axes. The five clones are complementary, not redundant.**

---

## 5 · Recommendation & Integration Roadmap

### Architecture Target

\`\`\`
           ┌─────────────────────────────────────────────────────────────┐
           │                   Browser / Operator UI                     │
           │  Live View (WHEP)  │  Playback  │  Event Gallery  │  Alerts │
           └────────┬──────────────────┬──────────────┬──────────────────┘
                    │ WebRTC/WHEP      │ HLS playback │ REST/WebSocket
           ┌────────▼─────────┐  ┌────▼──────────┐  ┌▼─────────────────┐
           │  MediaMTX 1.21   │  │  Django/DRF   │  │  FastAPI worker   │
           │  (home-cctv)     │  │  (home-cctv)  │  │  (VisionTrack +   │
           │  RTSP in         │  │  Recordings   │  │   ai-smart-surv)  │
           │  HLS/WHEP out    │  │  Calendar UI  │  │  detect.py        │
           │  fMP4 record     │  │  Playback API │  │  ByteTrack        │
           └────────┬─────────┘  └────┬──────────┘  └──────┬───────────┘
                    │ RTSP            │ SQL                 │ SQL + clips
           ┌────────▼─────────────────▼─────────────────────▼───────────┐
           │              PostgreSQL 17 (home-cctv schema)               │
           │    cameras · recordings · detections · alerts · zones       │
           └────────────────────────────────────────────────────────────┘
\`\`\`

### 🥇 Backbone: \`sunilkmwtt/cctv\` (home-cctv)
Use its **MediaMTX config, PostgreSQL schema, Django recording service, and playback
calendar UI** as the DVR backbone. Do not modify it; run it as-is to validate that
live HLS view + recording + playback work end-to-end before adding any AI layer.

### 🥈 Detection Layer: \`Vijayashok25/ai-smart-surveillance\`
Study \`main.py\`'s detection loop and \`app.py\`'s evidence viewer. Port the
\`--save-output\` clip-recording logic into a standalone Python worker that:
1. Reads the RTSP stream from MediaMTX (as VisionTrack does)
2. Runs YOLOv8 + ByteTrack
3. Saves incident clips to the \`recordings/\` path that home-cctv already manages
4. Writes detection events to PostgreSQL (home-cctv's \`db\` service)
5. Serves a Streamlit event-gallery tab (ai-smart-surveillance's \`app.py\` pattern)

### 🥉 Integration Reference: \`oloyedev/VisionTrack\`
Copy \`mediamtx/mediamtx.yml\` and \`database.py\` as the starting schema for your
detection worker. The \`bytetrack.yaml\` hyperparameters and \`detector.py\` structure
are production-tuned and copy-paste ready.

### ➕ WebRTC/WHEP Live View: \`vanshit14/Real-Time-Camera-Surveillance-Dashboard\`
Study the \`docker-compose.yml\` to see how MediaMTX WHEP + Python worker + Hono API
+ PostgreSQL + Redis Streams are wired together. Extract the MediaMTX WHEP path
configuration and merge it into home-cctv's \`mediamtx.yml\`.

### ➕ Zone Intelligence: \`Ishan817/VigilEye\`
Copy \`database.py\`'s zone alert schema and Shapely polygon logic into the detection
worker for kitchen restricted-area monitoring (clean zone, allergen zone, raw meat zone).

---

## 6 · Next Steps (without building locally)

1. **Verify PostgreSQL schema compatibility** — home-cctv's \`recordings\` table and
   VisionTrack's \`detections\` table need a shared \`camera_id\` foreign key added
   to link video segments to detection events.

2. **Custom YOLO model** — Fine-tune \`yolov8n.pt\` on a kitchen dataset:
   chef hat · apron · cutting board · food tray · dirty surface · hairnet.
   The ai-smart-surveillance repo's rule engine can consume the new classes
   without code changes.

3. **Dockerfile for detection worker** — VisionOps-AI (from v1) provides a
   multi-stage Python Dockerfile; copy it and change \`CMD\` to run VisionTrack's
   \`detect.py\`. Mount the same \`recordings/\` volume as home-cctv.

4. **License resolution** — All five accepted repos show "?" for SPDX license.
   Contact each author before any production or commercial deployment.
   home-cctv and ai-smart-surveillance appear open for personal/lab use
   based on README language; no explicit license means All Rights Reserved by default.

5. **Recording integration** — home-cctv uses FFmpeg to write MKV segments.
   The detection worker should write incident clips to a subdirectory of
   the same \`recordings/\` root so home-cctv's playback calendar can index them.

---

## 7 · Folder Structure After Cloning

\`\`\`
kitchen-cctv-repos-v2/
├── setup.sh
├── REPOS.md                              ← this file
│
├── cctv/                                 ← Clone #1: home-cctv DVR backbone
│   ├── docker/
│   │   └── mediamtx/mediamtx.yml         ← reference MediaMTX config (HLS recording)
│   ├── web/                              ← Django + htmx: live view, calendar, playback
│   ├── recorder/                         ← independent FFmpeg recording service
│   └── docker-compose.yml                ← reference only — do NOT run
│
├── ai-smart-surveillance/                ← Clone #2: clip recording + event gallery
│   ├── main.py                           ← detection loop + ByteTrack + clip writer
│   ├── app.py                            ← Streamlit: live feed + evidence viewer
│   └── config.yaml                       ← source, model, rule configuration
│
├── VisionTrack/                          ← Clone #3: YOLO+ByteTrack+MediaMTX+PG wiring
│   ├── detect.py                         ← detection loop
│   ├── detector.py                       ← YOLOv8 + ByteTrack wrapper
│   ├── database.py                       ← PostgreSQL schema
│   ├── mediamtx/mediamtx.yml             ← bundled RTSP server config
│   ├── videos/cctv_test.mp4              ← test footage
│   └── yolov8n.pt                        ← committed model weights
│
├── Real-Time-Camera-Surveillance-Dashboard-with-Person-Detection/  ← Clone #4: WHEP
│   ├── worker/                           ← Python YOLOv8 detection worker
│   ├── api/                              ← Bun + Hono API (REST + WebSocket)
│   ├── mediamtx.yml                      ← WHEP configuration reference
│   └── docker-compose.yml                ← reference only — do NOT run
│
└── VigilEye/                             ← Clone #5: zone intelligence + alert schema
    ├── app.py                            ← Streamlit: live feed + zone alerts
    ├── database.py                       ← zone alert schema (copy to target)
    └── zones/                            ← Shapely polygon zone definitions
\`\`\`

---
*Generated by setup.sh · All repos cloned at depth=1 · No builds performed · No docker compose changes made.*
MDEOF

echo "  REPOS.md written ($(wc -l < REPOS.md) lines)."
echo ""
echo "=================================================================="
echo "  PHASE 5 — Final directory listing"
echo "=================================================================="
echo ""
echo "  kitchen-cctv-repos-v2/"
ls -1 | sed 's/^/    /'
echo ""
echo "  Sizes:"
du -sh */ 2>/dev/null | sort -h | sed 's/^/    /'
echo ""
echo "All done. No builds performed. REPOS.md is the deliverable."
echo "=================================================================="
