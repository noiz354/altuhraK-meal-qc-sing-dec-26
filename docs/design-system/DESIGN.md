# Meal QC — Design System Specification (`DESIGN.md`)

> **System Version:** 1.0.0
> **Domain:** Real-Time AI Computer Vision Meal Tray Quality Control
> **Target Stack:** React 19, TypeScript, Tailwind CSS v4 (`@theme`), `shadcn/ui`, Lucide Icons

---

## 1. Design Philosophy & Brand Pillars

Meal QC translates the precision of industrial computer-vision telemetry into an operational, glare-resistant interface built for high-throughput kitchen and catering inspection lines.

### Visual DNA Extraction (Signal vs. Noise)

* **Retained Core Signal:** Deep emerald-charcoal dark surfaces with subtle technical micro-grids; high-contrast semantic polarity separating compliant compartments (`[OK]`) from missing or non-compliant compartments (`[ALERT]`); corner-bracket targeting reticles; uppercase monospace bracketed labels; dot-matrix status indicators; and a controlled multi-stop spectral gradient reserved strictly for active AI scan traces and primary inference triggers.
* **Excluded Promotional Artifacts:** Decorative trophies, sponsor lockups, heavy rainbow corner vignettes, and non-functional sci-fi clutter are strictly excluded. Every pixel on screen must serve rapid tray verification.

### Four Core Pillars

1. **Surgical Precision:** Bounding boxes, compartment polygons, and confidence readouts align cleanly to physical stainless-steel tray geometry without obscuring food texture or color.
2. **Glanceable Telemetry:** Operators process dozens of trays per minute. Pass/fail states must register within `< 200ms` via peripheral color, structural reticle shifts, and uppercase bracketed tags.
3. **Glove-Ready Ergonomics:** Designed for bright overhead kitchen lighting, wet hands, and nitrile/food-safe gloves—enforcing dark anti-glare surfaces, `>= 48px x 48px` touch targets, and generous hit-area separation.
4. **Deterministic Feedback:** Every inference cycle, manual override, and offline queue sync produces explicit visual and motion feedback. Ambiguous states are prohibited.

---

## 2. Design Tokens (Tailwind CSS v4 `@theme` & `shadcn/ui`)

All colors are defined in **OKLCH** for perceptual uniformity across displays, paired with exact **Hex** fallbacks.

### 2.1 Color Token Reference

| Token Name | OKLCH Value | Hex Fallback | Luminance Tier / Semantic Role |
| --- | --- | --- | --- |
| `--bg-canvas` | `oklch(0.16 0.032 172)` | `#051613` | Base application shell & micro-grid canvas |
| `--bg-surface` | `oklch(0.21 0.038 172)` | `#0A221D` | Primary cards, audit tables, sidebars |
| `--bg-elevated` | `oklch(0.27 0.045 172)` | `#103029` | Modals, slide-over drawers, hover rows, active pills |
| `--bg-hud-overlay` | `oklch(0.16 0.032 172 / 0.80)` | `#051613CC` | Glassmorphic HUD overlays atop live camera feeds |
| `--border-subtle` | `oklch(0.36 0.055 172 / 0.45)` | `#1D4B4173` | Structural 1px dividers and card outlines |
| `--border-hud` | `oklch(0.55 0.095 172 / 0.55)` | `#357F6E8C` | Reticle guides and floating HUD containers |
| `--text-primary` | `oklch(0.98 0.012 172)` | `#F0FDF9` | Primary headings, tray IDs, critical values |
| `--text-secondary` | `oklch(0.80 0.032 172)` | `#A7C7BE` | Table metadata, secondary labels, timestamps |
| `--text-muted` | `oklch(0.63 0.038 172)` | `#6E948A` | Inactive placeholders, grid coordinates, helper copy |
| `--text-inverse` | `oklch(0.15 0.030 172)` | `#041411` | Text placed on solid luminous semantic fills |
| `--status-ok` | `oklch(0.79 0.155 162)` | `#34D399` | Verified component (`RICE [OK]`, `PROTEIN [OK]`) |
| `--status-ok-bg` | `oklch(0.79 0.155 162 / 0.14)` | `#34D39924` | Tinted fill for compliant compartment masks & badges |
| `--status-ok-border` | `oklch(0.79 0.155 162 / 0.55)` | `#34D3998C` | Reticle & badge border for verified items |
| `--status-warn` | `oklch(0.83 0.165 84)` | `#FBBF24` | Low confidence / portion borderline (`PORTION [WARN]`) |
| `--status-warn-bg` | `oklch(0.83 0.165 84 / 0.14)` | `#FBBF2424` | Tinted fill for warning overlays & badges |
| `--status-warn-border` | `oklch(0.83 0.165 84 / 0.55)` | `#FBBF248C` | Reticle & badge border for warnings |
| `--status-alert` | `oklch(0.71 0.185 22)` | `#F87171` | Missing/contaminated component (`MISSING: VEGETABLE [ALERT]`) |
| `--status-alert-bg` | `oklch(0.71 0.185 22 / 0.16)` | `#F8717129` | Tinted fill for alert compartment masks & toasts |
| `--status-alert-border` | `oklch(0.71 0.185 22 / 0.65)` | `#F87171A6` | High-visibility reticle & border for critical alerts |
| `--status-scanning` | `oklch(0.81 0.135 205)` | `#22D3EE` | Active AI inference sweep & telemetry link |
| `--status-offline` | `oklch(0.72 0.025 220)` | `#94A3B8` | Local edge-queued / offline sync state (`[QUEUED]`) |

### 2.2 Production CSS Token Block (`globals.css`)

```css
@import "tailwindcss";

@theme {
  /* Fonts */
  --font-sans: "Plus Jakarta Sans", "Inter", system-ui, -apple-system, sans-serif;
  --font-mono: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace;

  /* Surface Hierarchy */
  --color-canvas: oklch(0.16 0.032 172);
  --color-surface: oklch(0.21 0.038 172);
  --color-elevated: oklch(0.27 0.045 172);
  --color-hud-overlay: oklch(0.16 0.032 172 / 0.80);

  /* Borders */
  --color-border-subtle: oklch(0.36 0.055 172 / 0.45);
  --color-border-hud: oklch(0.55 0.095 172 / 0.55);

  /* Typography */
  --color-ink-primary: oklch(0.98 0.012 172);
  --color-ink-secondary: oklch(0.80 0.032 172);
  --color-ink-muted: oklch(0.63 0.038 172);
  --color-ink-inverse: oklch(0.15 0.030 172);

  /* CV Semantic Statuses */
  --color-status-ok: oklch(0.79 0.155 162);
  --color-status-ok-bg: oklch(0.79 0.155 162 / 0.14);
  --color-status-ok-border: oklch(0.79 0.155 162 / 0.55);

  --color-status-warn: oklch(0.83 0.165 84);
  --color-status-warn-bg: oklch(0.83 0.165 84 / 0.14);
  --color-status-warn-border: oklch(0.83 0.165 84 / 0.55);

  --color-status-alert: oklch(0.71 0.185 22);
  --color-status-alert-bg: oklch(0.71 0.185 22 / 0.16);
  --color-status-alert-border: oklch(0.71 0.185 22 / 0.65);

  --color-status-scanning: oklch(0.81 0.135 205);
  --color-status-offline: oklch(0.72 0.025 220);

  /* Radii */
  --radius-xs: 0.25rem;
  --radius-sm: 0.5rem;
  --radius-md: 0.75rem;
  --radius-lg: 1rem;
  --radius-full: 9999px;

  /* Shadows & Glows */
  --shadow-hud: 0 8px 24px -4px oklch(0.08 0.02 172 / 0.75);
  --shadow-glow-ok: 0 0 14px oklch(0.79 0.155 162 / 0.28);
  --shadow-glow-alert: 0 0 16px oklch(0.71 0.185 22 / 0.35);
  --shadow-glow-scan: 0 0 14px oklch(0.81 0.135 205 / 0.32);
}

:root,
.dark {
  /* shadcn/ui Semantic Variable Mapping */
  --background: var(--color-canvas);
  --foreground: var(--color-ink-primary);
  --card: var(--color-surface);
  --card-foreground: var(--color-ink-primary);
  --popover: var(--color-elevated);
  --popover-foreground: var(--color-ink-primary);
  --primary: var(--color-status-ok);
  --primary-foreground: var(--color-ink-inverse);
  --secondary: var(--color-elevated);
  --secondary-foreground: var(--color-ink-primary);
  --muted: var(--color-surface);
  --muted-foreground: var(--color-ink-secondary);
  --accent: var(--color-elevated);
  --accent-foreground: var(--color-ink-primary);
  --destructive: var(--color-status-alert);
  --destructive-foreground: var(--color-ink-inverse);
  --border: var(--color-border-subtle);
  --input: var(--color-border-hud);
  --ring: var(--color-status-scanning);
  --radius: 0.75rem;

  /* Signature Spectral Gradient (Strictly Restricted Usage) */
  --gradient-spectral: linear-gradient(
    90deg,
    oklch(0.79 0.155 162) 0%,
    oklch(0.81 0.135 205) 35%,
    oklch(0.83 0.165 84) 70%,
    oklch(0.73 0.180 42) 100%
  );
}
```

### 2.3 Color Usage Matrix (DO / DO NOT)

| Element / Context | DO | DO NOT |
| --- | --- | --- |
| **Spectral Gradient (`--gradient-spectral`)** | Use *exclusively* on active AI scan laser lines, primary "Scan Tray" / "Run AI QC" CTA border/accent, and active circuit-trace telemetry connectors. | Never apply to body text, secondary buttons, table rows, card backgrounds, or ambient page corners. |
| **Status Green (`--status-ok`)** | Use for verified food compartments (`RICE [OK]`), batch pass rates above threshold, and confirmed sync states. | Never use as a generic decorative background fill across large containers. |
| **Status Coral-Red (`--status-alert`)** | Use for missing food compartments (`MISSING: VEGETABLE [ALERT]`), foreign object detection, and reject actions. | Never use for neutral warnings or non-critical UI badges. |
| **Surface Hierarchy** | Step luminance strictly upward (`--bg-canvas` to `--bg-surface` to `--bg-elevated`) to separate cards without heavy drop shadows. | Never place `--text-muted` directly over live camera video without a `--bg-hud-overlay` backdrop. |

---

## 3. Typography & Telemetry Formatting

### 3.1 Font Pairing

* **Primary UI & Headings (`--font-sans`):** `Plus Jakarta Sans` (fallback: `Inter`). Chosen for open counters and crisp legibility under bright overhead kitchen lighting.
* **CV Telemetry & Monospace (`--font-mono`):** `JetBrains Mono`. Used for all bounding-box tags, bracketed statuses, confidence percentages, timestamps, batch IDs, and latency counters.

### 3.2 Modular Type Scale

| Token / Role | Font Family | Size (`rem` / `px`) | Line Height | Weight | Tracking | Rules |
| --- | --- | --- | --- | --- | --- | --- |
| `display-kpi` | `--font-sans` | `2.00rem` / `32px` | `1.15` | `700` | `-0.02em` | `tabular-nums` mandatory |
| `heading-lg` | `--font-sans` | `1.375rem` / `22px` | `1.25` | `600` | `-0.015em` | Page & drawer titles |
| `heading-md` | `--font-sans` | `1.0625rem` / `17px` | `1.35` | `600` | `-0.01em` | Card & section headers |
| `body-base` | `--font-sans` | `0.9375rem` / `15px` | `1.50` | `400` | `0em` | Standard operational copy |
| `body-sm` | `--font-sans` | `0.8125rem` / `13px` | `1.45` | `500` | `0em` | Table cells, secondary metadata |
| `hud-tag` | `--font-mono` | `0.75rem` / `12px` | `1.20` | `700` | `0.06em` | Uppercase, bracketed (`[OK]`, `[ALERT]`) |
| `telemetry-sm` | `--font-mono` | `0.6875rem` / `11px` | `1.20` | `500` | `0.04em` | `tabular-nums`, confidence & ms latency |

### 3.3 Telemetry & Bracketed Label Conventions

* **Numeric Alignment:** Every dynamic number (pass count, reject count, AI confidence `98.4%`, inference time `118ms`, timestamps) MUST apply `font-variant-numeric: tabular-nums;` so live updates never cause horizontal layout jitter.
* **Bracketed Status Syntax:** Follow the canonical format `[CATEGORY] [STATUS]` or `MISSING: [CATEGORY] [ALERT]`:
* Compliant compartment: `RICE [OK] · 99.1%`
* Borderline portion: `PROTEIN [WARN] · 74.2%`
* Missing item: `MISSING: VEGETABLE [ALERT]`
* Offline edge queue: `SYNC [QUEUED · 4]`

---

## 4. Surface Elevation, HUD Borders & Glow Physics

### 4.1 Technical Micro-Grid Canvas

The base application background (`--bg-canvas`) renders a subtle `24px x 24px` engineering grid that anchors spatial alignment without competing with data:

```css
.bg-telemetry-grid {
  background-color: var(--color-canvas);
  background-image:
    linear-gradient(to right, oklch(0.36 0.055 172 / 0.14) 1px, transparent 1px),
    linear-gradient(to bottom, oklch(0.36 0.055 172 / 0.14) 1px, transparent 1px);
  background-size: 24px 24px;
}
```

### 4.2 Glassmorphic HUD Overlays

Floating controls and status readouts positioned over live camera video feeds must guarantee legibility regardless of whether the camera sees bright white rice, dark sauces, or reflective stainless steel:

* **Fill:** `var(--color-hud-overlay)` (`oklch(0.16 0.032 172 / 0.80)`)
* **Backdrop Filter:** `backdrop-filter: blur(12px) saturate(140%);`
* **Border:** `1px solid var(--color-border-hud)`
* **Shadow:** `var(--shadow-hud)`

### 4.3 Restrained Glow Physics

Glows communicate active state—never ambient decoration. Cap blur radius at `16px` so adjacent bounding boxes do not bleed into one another:

* **Verified Compartment Reticle:** `box-shadow: var(--shadow-glow-ok), inset 0 0 12px oklch(0.79 0.155 162 / 0.12);`
* **Alert Compartment Reticle:** `box-shadow: var(--shadow-glow-alert), inset 0 0 16px oklch(0.71 0.185 22 / 0.18);`
* **Active Scan Beam:** `2px` height bar using `var(--gradient-spectral)` with `box-shadow: var(--shadow-glow-scan);`

---

## 5. Component Blueprints & Interactive State Matrices

### 5.1 Live CV Inspection Viewport

* **Anatomy:**
1. **Video / Frame Layer:** `16:9` (desktop) or `4:3` (tablet/mobile portrait) aspect container, `rounded-lg` (`16px`), `1px solid var(--color-border-hud)`.
2. **Tray Alignment Guide:** Centered dashed rounded-rectangle silhouette (`border: 1.5px dashed oklch(0.80 0.032 172 / 0.45)`) matching standard compartmentalized stainless-steel school/catering trays.
3. **Compartment Segmentation Polygons & Corner-Bracket Reticles:** Each detected tray zone renders a translucent polygon mask (`--status-ok-bg` or `--status-alert-bg`) framed by `16px x 16px` L-shaped corner brackets (`2px` stroke width).
4. **Floating Top Telemetry Bar:** Displays active model ID, inference latency (`112ms`), camera lock status, and connection pill inside a `--bg-hud-overlay` bar.
5. **Bottom Action Dock:** Freeze-frame toggle, manual compartment override, and primary `"VERIFY & LOG TRAY"` trigger (`min-height: 56px` for gloved thumbs).

| State | Visual & Structural Specification |
| --- | --- |
| `default` (Idle Alignment) | Subtle pulsing alignment guide (`opacity: 0.45 to 0.75`); top pill shows `READY · ALIGN TRAY`. |
| `scanning` (Inference Active) | Spectral scan line (`--gradient-spectral`) sweeps top-to-bottom (`900ms`); border shifts to `--status-scanning`. |
| `pass` (All `[OK]`) | All compartment reticles lock in solid `--status-ok` with `--shadow-glow-ok`; floating header reads `TRAY PASS [OK]`. |
| `alert` (Missing/Fail) | Non-compliant compartment renders dashed `--status-alert` reticle + 4-dot matrix warning bar; header pulses `ACTION REQUIRED [ALERT]`. |
| `frozen` (Frame Paused) | Video stream pauses; subtle amber border (`--status-warn-border`) + `FRAME FROZEN · MANUAL REVIEW` banner appears. |
| `disabled` (Camera Blocked) | `--bg-surface` fallback with high-contrast camera permission prompt and manual photo upload fallback (`48px` button). |

### 5.2 Bracketed Telemetry Badges & Dot-Matrix Indicators

Derived directly from the compartment labels (`RICE [OK]`, `MISSING: VEGETABLE [ALERT]`) and the 4-dot matrix indicator in the visual reference:

* **Anatomy:** Inline-flex container (`height: 28px`, `padding: 0 10px`, `border-radius: var(--radius-xs)` / `4px`), `1px` semantic border, `14px` leading icon, `hud-tag` uppercase monospace text, and optional 4-dot matrix strip (`4px` circles, `4px` gap) indicating compartment check completeness.

| Variant | Background | Border & Text Color | Leading Icon | Structural & Dot-Matrix Signature |
| --- | --- | --- | --- | --- |
| **`[OK]` Verified** | `--status-ok-bg` | `--status-ok-border` / `--status-ok` | `CheckCircle2` (`14px`) | Solid border + 4 filled emerald dots |
| **`[WARN]` Borderline** | `--status-warn-bg` | `--status-warn-border` / `--status-warn` | `AlertTriangle` (`14px`) | Solid border + 3 filled amber dots, 1 hollow |
| **`[ALERT]` Missing** | `--status-alert-bg` | `--status-alert-border` / `--status-alert` | `OctagonAlert` (`14px`) | Solid border + 4 pulsing coral-red dots |
| **`[QUEUED]` Offline** | `oklch(0.72 0.025 220 / 0.14)` | `--status-offline` | `CloudOff` (`14px`) | Dashed `1px` border + static slate dot |

### 5.3 Animated Feedback Toasts (Real-Time QC Events)

Toasts confirm completed tray logs or flag missing components without blocking camera sightlines.

* **Anatomy:** `min-width: 320px`, `max-width: 420px`, `padding: 14px 16px`, `background: var(--color-elevated)`, `border-radius: var(--radius-md)` (`12px`), `4px` solid left semantic accent bar, monospace status header, concise operator instruction, and a `48px x 48px` dismiss/undo touch button.
* **Motion Specifications:**
* **Pass Toast (`[OK]`):** Enters from bottom-right (desktop) or top-center (mobile) via `translateY(12px) to 0` + `opacity: 0 to 1` over `220ms` using `cubic-bezier(0.16, 1, 0.3, 1)`. Auto-dismisses after `2800ms`.
* **Alert Toast (`[ALERT]`):** Enters with crisp snap (`180ms`) followed by a single subtle horizontal attention micro-shake (`translateX(-4px, 4px, -2px, 0)` over `240ms`). **Persists until acknowledged or overridden** so critical missing-meal alerts are never silently missed.

| State | Visual & Interactive Behavior |
| --- | --- |
| `entering` | Hardware-accelerated `transform` & `opacity` transition; pauses auto-dismiss timer on pointer hover or touch hold. |
| `hover` | Surface lightens slightly (`oklch(0.30 0.048 172)`); close/undo button shows subtle border highlight. |
| `focus-visible` | `2px solid var(--color-status-scanning)` outline with `2px` offset around action button. |
| `active` | Action button scales to `0.97` (`80ms`) with immediate haptic/visual acknowledgment. |
| `exiting` | Fades out (`opacity: 1 to 0`, `scale: 1 to 0.98`) over `160ms` using `cubic-bezier(0.4, 0, 1, 1)`. |

### 5.4 Batch Inspection Logs & Summary Cards

* **KPI Summary Cards:** Display `Total Inspected`, `First-Pass Yield (%)`, `Missing Component Alerts`, and `Avg Inference Latency (ms)`. Built on `--bg-surface` with `1px solid var(--color-border-subtle)`, `padding: 16px 20px`, and a segmented nutritional completeness bar at the bottom (`6px` height, `rounded-full`).
* **High-Density Audit Table & Slide-Over Drawer:**
* Row height: `56px` minimum so operators can tap any row with gloved fingers to open the inspection detail drawer.
* Columns: `Tray Thumbnail (40x40px)`, `Tray / Batch ID (Mono)`, `Compartment Breakdown (Mini Badges)`, `Confidence (Tabular Mono)`, `Timestamp`, and `Verdict Badge`.

| Interactive State | Table Row & Action Control Behavior |
| --- | --- |
| `default` | `--bg-surface` background with `1px` bottom `--border-subtle`. |
| `hover` | Row transitions (`120ms`) to `--bg-elevated`; right chevron shifts `+3px`. |
| `focus-visible` | Full-row inset focus ring `2px solid var(--color-status-scanning)`. |
| `active / selected` | Row holds `--bg-elevated` with a `3px` left border in `--status-scanning` while detail drawer is open. |
| `disabled` | `opacity: 0.45`, `pointer-events: none`, cursor `not-allowed`. |
| `loading` | Skeleton shimmer bars in `oklch(0.27 0.045 172)` pulsing gently (`1.5s ease-in-out infinite`). |

---

## 6. Responsive Layout Architecture

### 6.1 Ergonomic Touch & Spacing Baseline

* **Minimum Interactive Target:** `48px x 48px` (`3rem`) for all buttons, filter chips, table row triggers, and modal close icons.
* **Primary Capture / Confirm Trigger:** `56px` to `64px` height, full-width or anchored within the lower thumb zone.
* **Action Separation:** Minimum `12px` (`0.75rem`) gap between adjacent interactive controls; minimum `24px` (`1.5rem`) separation between `"APPROVE PASS"` and `"REJECT / FLAG MISSING"` actions to prevent accidental mis-taps with gloves.

### 6.2 Breakpoint Behavior

| Viewport Mode | Breakpoint | Layout Architecture | Primary Operator Workflow |
| --- | --- | --- | --- |
| **Field Handheld Mode** | `< 768px` (Mobile) | Single-column full-bleed camera viewport (`62dvh`) pinned above a thumb-ergonomic control sheet (`38dvh`). Top status strip shows batch ID and offline sync counter. | One-handed rapid tray scanning along catering assembly lines. |
| **Station Tablet Mode** | `768px – 1023px` (Tablet) | Split `60% / 40%` horizontal layout: Live CV Viewport on the left; real-time compartment checklist & giant `Pass / Flag` triggers on the right. | Mounted kitchen pass-through inspection station. |
| **Supervisor Command Center** | `>= 1024px` (Desktop) | `240px` collapsible navigation rail + 12-column workspace: Top 4-card KPI strip, 7-column Live/Selected Tray Inspector, and 5-column real-time Batch Audit Log with slide-over detail drawer. | Multi-line QC monitoring, exception auditing, and batch export. |

---

## 7. Accessibility & AI Agent Guardrails

### 7.1 WCAG Contrast Compliance Matrix (Verified on Dark Emerald)

| Foreground Token | Background Token | Contrast Ratio | WCAG Rating |
| --- | --- | --- | --- |
| `--text-primary` (`#F0FDF9`) | `--bg-canvas` (`#051613`) | **17.4 : 1** | **AAA** |
| `--text-primary` (`#F0FDF9`) | `--bg-surface` (`#0A221D`) | **15.1 : 1** | **AAA** |
| `--text-secondary` (`#A7C7BE`) | `--bg-surface` (`#0A221D`) | **9.2 : 1** | **AAA** |
| `--status-ok` (`#34D399`) | `--bg-canvas` (`#051613`) | **10.3 : 1** | **AAA** |
| `--status-warn` (`#FBBF24`) | `--bg-canvas` (`#051613`) | **11.6 : 1** | **AAA** |
| `--status-alert` (`#F87171`) | `--bg-canvas` (`#051613`) | **6.9 : 1** | **AA (AAA Large)** |
| `--text-inverse` (`#041411`) | `--status-ok` (`#34D399`) | **10.8 : 1** | **AAA** |

### 7.2 Color-Blind Redundancy & Reduced Motion

* **Color-Blind Safety:** Deuteranopia and protanopia operators cannot distinguish green from red by hue alone. Every `[OK]` state MUST pair emerald color with a checkmark icon, solid border, and `[OK]` text tag; every `[ALERT]` state MUST pair coral-red with an octagon-alert icon, dashed/pulsing reticle, 4-dot matrix bar, and `[ALERT]` text tag.
* **Reduced Motion Support:** Include the following global reset so vestibular-sensitive users receive instant state updates without sweep animations or micro-shakes:

```css
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
```

### 7.3 AI Code Generation Rules (Strict Guardrails for Coding Agents)

When generating or modifying UI code for **Meal QC**, AI agents MUST obey these rules without exception:

1. **Use Semantic Tokens Only:** Never hardcode raw Tailwind palette classes like `bg-emerald-950`, `text-green-400`, or `bg-red-500`. Always reference the semantic tokens defined in Section 2 (`bg-canvas`, `bg-surface`, `bg-elevated`, `text-status-ok`, `text-status-alert`, `border-border-hud`).
2. **Enforce `48px` Minimum Touch Targets:** Every `<button>`, `<a role="button">`, `<input>`, and interactive table row MUST have `min-h-12 min-w-12` (`48px`).
3. **Tabular Numerals Everywhere:** Apply `tabular-nums font-mono` to every metric, percentage, latency readout, tray ID, and timestamp.
4. **Bracketed Monospace Statuses:** Format all CV detection tags in uppercase `JetBrains Mono` with square brackets (`RICE [OK]`, `MISSING: VEGETABLE [ALERT]`).
5. **Quarantine the Spectral Gradient:** Apply `var(--gradient-spectral)` *only* to the active CV scan line, focal telemetry connectors, and primary AI scan CTA buttons—never to cards, backgrounds, or text.
6. **Persistent Critical Alerts:** Never auto-dismiss `[ALERT]` toasts or missing-food warnings without explicit operator acknowledgment.
