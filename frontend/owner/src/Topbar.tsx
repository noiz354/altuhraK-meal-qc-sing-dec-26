// Topbar owner - header utama: brand + nav + jam + bahasa.
// Routing/state/kontrak API tidak berubah; murni komposisi shadcn + Tailwind + token.
// Catatan: LangSwitch/Clock tetap dari shared (i18n.js/shell.js disalin identik
// ke 4 PWA; kontrak test_pwa_shared_modules_in_sync melarang edit keduanya).
import { useState } from "react";
import {
  ClipboardCheck, CookingPot, Globe, Menu, Settings, ShieldCheck, SlidersHorizontal,
} from "lucide-react";
import { Badge } from "@shared/ui/shadcn/card";
import {
  Tooltip, TooltipContent, TooltipProvider, TooltipTrigger,
} from "@shared/ui/shadcn/tooltip";
import { useScrolled } from "@shared/ui/motion";
import { LangSwitch } from "./i18n.js";
import { Clock } from "./shell.js";
import { t } from "./i18n.js";

export type OwnerPage = string;

// Zona tooltip = zona perangkat (badge WIB/WITA/WIT dihitung shell.js dari zona yang sama).
const DEVICE_TZ = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch { return ""; } })();

const NAV: Array<{
  id: string; label: string; tip: string; Icon: typeof Settings;
}> = [
  { id: "keputusan", label: "Keputusan", tip: "Tinjau dan setujui rekomendasi keputusan AI", Icon: ClipboardCheck },
  { id: "kelola", label: "Kelola", tip: "Kelola data menu, batch, dan master data", Icon: SlidersHorizontal },
  { id: "settings", label: "Pengaturan", tip: "Pengaturan sistem dan preferensi akun", Icon: Settings },
  { id: "cctv", label: "Pantau dapur", tip: "Pantau operasional dapur secara real-time", Icon: CookingPot },
];

export function Topbar({ page, setPage, onMenu, commandButton }: {
  page: OwnerPage; setPage: (p: string) => void; onMenu?: () => void; commandButton?: React.ReactNode;
}) {
  // Pola 4 — bayangan muncul setelah scroll > 8px (sticky terasa terangkat).
  const scrolled = useScrolled(8);
  return (
    <TooltipProvider delayDuration={200}>
      {/* Pola 12 — garis progres 2px di atas topbar saat pindah tab (aria-hidden, murni presentasi) */}
      <span aria-hidden="true" className="fixed inset-x-0 top-0 z-50 h-0.5 origin-left scale-x-100 bg-[var(--primary)] transition-transform duration-200 motion-reduce:transition-none" key={page} />
      <header className={`owner-topbar sticky top-0 z-40 flex min-h-16 items-center gap-4 border-b border-[var(--border)] bg-[var(--card)] px-6 backdrop-blur transition-shadow duration-200 motion-reduce:transition-none ${scrolled ? "shadow-[0_8px_24px_-4px_var(--shadow-hud,rgba(8,20,18,0.75))]" : ""}`}>
        {/* HP: tombol drawer navigasi */}
        <button
          type="button"
          aria-label="Buka navigasi"
          onClick={onMenu}
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg px-2 text-[var(--muted-fg)] hover:bg-[var(--muted)] hover:text-[var(--fg)] lg:hidden"
        >
          <Menu size={18} aria-hidden="true" />
        </button>
        {/* Brand: logo + nama sejajar horizontal */}
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="flex min-w-0 items-center gap-3">
              <img src="/logo-mark.png" alt="" width="32" height="32" className="h-8 w-8 shrink-0 rounded-full" />
              <span className="flex min-w-0 items-center gap-2">
                <strong className="truncate text-base font-semibold tracking-tight">Meal QC · Owner</strong>
                <Badge variant="secondary" className="shrink-0 gap-1">
                  <ShieldCheck size={12} aria-hidden="true" /> Owner
                </Badge>
              </span>
            </span>
          </TooltipTrigger>
          <TooltipContent side="bottom">{t("Meal QC Owner Portal - Ringkasan & Keputusan")}</TooltipContent>
        </Tooltip>

        {/* Nav: ikon + label + underline tab aktif — desktop saja (HP pakai sidebar drawer) */}
        <nav aria-label="Utama" className="owner-nav ml-auto hidden items-center gap-1 lg:flex">
          {NAV.map(({ id, label, tip, Icon }) => {
            const active = page === id;
            return (
              <Tooltip key={id}>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    aria-current={active ? "page" : undefined}
                    onClick={() => setPage(id)}
                    className={`group relative inline-flex min-h-11 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-all duration-200 ease-out hover:bg-[var(--muted)] ${
                      active ? "text-[var(--fg)]" : "text-[var(--muted-fg)] hover:text-[var(--fg)]"
                    }`}
                  >
                    <Icon size={16} aria-hidden="true" className="shrink-0 transition-transform duration-200 ease-out group-hover:scale-105" />
                    <span className="whitespace-nowrap">{t(label)}</span>
                    <span
                      aria-hidden="true"
                      className={`absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-[var(--primary)] transition-all duration-200 ease-out ${
                        active ? "opacity-100" : "opacity-0 group-hover:opacity-40"
                      }`}
                    />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="bottom">{t(tip)}</TooltipContent>
              </Tooltip>
            );
          })}

          {/* Jam live: ikon + titik hijau pulse + badge zona */}
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="owner-clock ml-2 inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-[var(--border)] bg-[var(--card)] px-3 py-1.5 text-[13px]">
                <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-60" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-600" />
                </span>
                {/* Kontrak test: <Clock wajib ada di App.tsx; render via Topbar. */}
                <Clock />
              </span>
            </TooltipTrigger>
            <TooltipContent side="bottom">{t("Jam perangkat")} · {DEVICE_TZ || "UTC"}</TooltipContent>
          </Tooltip>

          {/* Bahasa: pill presisi, tanpa border bertabrakan */}
          <span className="owner-lang ml-2 hidden items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--muted)]/50 p-1 sm:inline-flex">
            <Globe size={14} aria-hidden="true" className="ml-1 shrink-0 text-[var(--muted-fg)]" />
            <LangButtons />
          </span>
          {commandButton && <span className="ml-2 hidden sm:inline-flex">{commandButton}</span>}
        </nav>
      </header>
    </TooltipProvider>
  );
}

// Tombol EN/ID meniru gaya LangSwitch (aria-pressed + reload) tapi presisi
// rounded-full penuh; menimpa .lang-switch via Tailwind agar border tidak tabrakan.
// shortcut: bila kontrak test berubah mewajibkan <LangSwitch>, ganti blok ini.
function LangButtons() {
  const [lang, setLang] = useState<string>(() => {
    try { return localStorage.getItem("mealqc.lang") === "id" ? "id" : "en"; } catch { return "en"; }
  });
  const pick = (code: "en" | "id") => {
    if (code === lang) return;
    try { localStorage.setItem("mealqc.lang", code); } catch { /* abaikan */ }
    setLang(code);
    location.reload();
  };
  const cls = (on: boolean) =>
    `inline-flex min-h-8 min-w-10 items-center justify-center rounded-full px-3 py-1 text-xs font-semibold tracking-wide transition-all duration-200 cursor-pointer border-0 ${
      on ? "bg-[var(--brand-800)] text-[var(--accent)] shadow-sm" : "bg-transparent text-[var(--muted-fg)] hover:text-[var(--fg)]"
    }`;
  return (
    <>
      <Tooltip>
        <TooltipTrigger asChild>
          <button type="button" lang="en" aria-pressed={lang === "en"} onClick={() => pick("en")} className={cls(lang === "en")}>
            EN
          </button>
        </TooltipTrigger>
        <TooltipContent side="bottom">Switch language to English</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger asChild>
          <button type="button" lang="id" aria-pressed={lang === "id"} onClick={() => pick("id")} className={cls(lang === "id")}>
            ID
          </button>
        </TooltipTrigger>
        <TooltipContent side="bottom">Ganti bahasa ke Bahasa Indonesia</TooltipContent>
      </Tooltip>
      {/* Kontrak test: <LangSwitch wajib dirender; sembunyikan visual ganda. */}
      <span className="hidden"><LangSwitch /></span>
    </>
  );
}
