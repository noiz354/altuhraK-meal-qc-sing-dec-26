"""Tulis ulang bersih helper shared/time|timeline|badges — kontrak hasil akhir TS.

Tiga modul di frontend/shared/packages/{time,timeline,badges}.ts adalah implementasi
sendiri (clean-room) Meal QC, BUKAN salinan BARANGAY_AI (proprietary), nurby (AGPL),
atau mbghub (LGPL): hanya pola yang dipelajari (timeAgo id/en, coalesce window,
badge seen-state). Test ini mengunci kontrak + memastikan helper dipakai app.
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SHARED = ROOT / "frontend" / "shared" / "packages"
TIME = (SHARED / "time.ts").read_text()
LINE = (SHARED / "timeline.ts").read_text()
BADGE = (SHARED / "badges.ts").read_text()
OWNER_CCTV = (ROOT / "frontend" / "owner" / "src" / "CctvPage.tsx").read_text()
SOPIR = (ROOT / "frontend" / "sopir" / "src" / "App.tsx").read_text()
SEKOLAH = (ROOT / "frontend" / "sekolah" / "src" / "App.tsx").read_text()

FORBIDDEN = ["supabase", "next/link", "next/navigation", "next/image",
             "from \"next", "from 'next"]


def test_helpers_clean_room_no_source_copy():
    for name, src in (("time.ts", TIME), ("timeline.ts", LINE), ("badges.ts", BADGE)):
        assert len(src) > 500, name
        assert "Tulis ulang bersih (clean-room)" in src, name
        for bad in FORBIDDEN:
            assert bad not in src, f"{name} meniru sumber: {bad}"
        assert ("export function" in src or "export const" in src), name


def test_time_ts_kontrak():
    for k in ("export type MealLocale", "export function timeAgo",
              "export function formatMealDateTime", "export function mealDayLabel",
              "Asia/Jakarta", "baru saja", '"id"', '"en"'):
        assert k in TIME, k


def test_timeline_ts_kontrak():
    for k in ("export interface MealAlertLike", "export interface MealAlertGroup",
              "export function mealGroupKey", "export function coalesceMealAlerts",
              "export function isMealAlertGroup", "occurrences", "10 * 60_000"):
        assert k in LINE, k


def test_badges_ts_kontrak():
    for k in ("export const MEAL_BADGES_CHANGED", "export function countActiveStatuses",
              "export function readSeenIds", "export function countUnseen",
              "export function markIdsSeen", "mealqc:nav-badges-changed",
              "mealqc:seen:"):
        assert k in BADGE, k


def test_owner_cctv_memakai_time_dan_timeline():
    assert 'from "@shared/timeline"' in OWNER_CCTV
    assert "coalesceMealAlerts" in OWNER_CCTV and "isMealAlertGroup" in OWNER_CCTV
    assert 'from "@shared/time"' in OWNER_CCTV and "timeAgo(" in OWNER_CCTV
    assert "yoloFeed" in OWNER_CCTV


def test_sopir_memakai_badges():
    assert "@shared/badges" in SOPIR
    assert "countActiveStatuses" in SOPIR


def test_sekolah_memakai_badges():
    assert 'from "@shared/badges"' in SEKOLAH
    assert "markIdsSeen" in SEKOLAH and "countUnseen" in SEKOLAH and "readSeenIds" in SEKOLAH
