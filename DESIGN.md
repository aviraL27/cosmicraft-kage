# DriftGuard Design System

DriftGuard uses a **strictly light-mode warm paper sorting-room** aesthetic. It feels like a crisp, sunlit dispatch desk where physical webhook receipt strips are checked against a registration gauge, diverted into a translucent blue acrylic tray when fields drift, repaired cleanly, and stamped before delivery.

No dark mode. No pure `#000` or `#fff`.

## Color Tokens (OKLCH)

All colors are defined in [globals.css](file:///d:/Coding/hackathons/cosmicraft/src/app/globals.css) with `color-scheme: light` and mapped into Tailwind v4 via `@theme inline`.

| Token | OKLCH | Role |
|---|---|---|
| `--bg-paper` | `oklch(97.2% 0.011 85)` | Primary warm paper canvas |
| `--bg-paper-alt` | `oklch(94.6% 0.014 82)` | Recessed desk surface, hover rows, subtle bands |
| `--bg-card` | `oklch(98.6% 0.008 85)` | Lifted sheet of paper, panels, buttons, inputs |
| `--bg-code` | `oklch(92.8% 0.013 82)` | Light-mode typeset JSON & transform code panel |
| `--ink` | `oklch(18% 0.014 60)` | Primary near-black warm ink |
| `--ink-secondary` | `oklch(40% 0.014 60)` | Body copy, descriptions, secondary labels |
| `--ink-muted` | `oklch(54% 0.012 60)` | Captions, placeholders, metadata |
| `--rule` | `oklch(83% 0.014 80)` | Crisp hairline border |
| `--rule-strong` | `oklch(68% 0.016 75)` | Control borders, interactive edges |
| `--vermilion` | `oklch(58% 0.195 28)` | Brand registration mark, primary identity accent, focus rings |
| `--vermilion-soft` | `oklch(92% 0.045 28)` | Selection tint, Ready state pill fill |
| `--acrylic` | `oklch(72% 0.105 235 / 0.28)` | Blue translucent acrylic quarantine tray fill |
| `--acrylic-edge` | `oklch(52% 0.125 235)` | Quarantine tray rim, quarantined ink & pill border |
| `--acrylic-soft` | `oklch(92% 0.032 235)` | Quarantined status pill background |
| `--verified` | `oklch(43% 0.12 152)` | Dark green ink for Verified states and passing dry-run proofs |
| `--verified-soft` | `oklch(91% 0.04 152)` | Verified status pill background |
| `--amber-drift` | `oklch(56% 0.15 68)` | Drift / warning highlights |
| `--amber-soft` | `oklch(92% 0.05 68)` | Drift pill background |

## Typography

Loaded locally via `@fontsource-variable/*` in [layout.tsx](file:///d:/Coding/hackathons/cosmicraft/src/app/layout.tsx):

- **Display (`--font-display`)**: `"Bricolage Grotesque Variable", "Bricolage Grotesque", sans-serif` — headings (`680` weight, `-0.03em` tracking, crisp tight leading).
- **UI & Body (`--font-sans`)**: `"Geist Variable", "Geist", sans-serif` — body copy, navigation, buttons, workbench controls.
- **Mono (`--font-mono`)**: `"Geist Mono Variable", "Geist Mono", monospace` — JSON payloads, URLs, field paths, IDs, keyboard hints, tabular numerals (`font-variant-numeric: tabular-nums`).

## Material & Lighting Rules

- **Upper-left directional light**: soft warm-ink contact shadows (`--shadow-soft`, `--shadow-lift`) offset slightly down-right.
- **Matte paper thickness**: panels feel like crisp stacked sheets (`--bg-card`) separated by `--rule` hairlines—not glowing boxes.
- **Translucent blue acrylic tray**: quarantine states use `--acrylic` + `--acrylic-edge` + `--shadow-tray` so interior paper strips remain readable.
- **Grayscale legibility**: every status (`Verified`, `Ready`, `Delivered`, `Quarantined`) uses **distinct wording and border weight/fill contrast**, not color alone.
- **Motion**: snappy `180ms cubic-bezier(0.2, 0, 0, 1)` UI feedback; physics-crafted stamp press on approval; scroll-linked registration alignment (`useScroll` + `useTransform`); full `prefers-reduced-motion` support.

## Ghost Mascot Spec

The DriftGuard mascot is crafted from **one folded strip of warm-white receipt paper**:

- **Front**: two dark oval eyes, a slightly crooked folded top corner, and a tiny vermilion registration mark.
- **3/4 & side view**: paper curls back on itself for real dimensional depth.
- **Bottom edge**: two unequal folds.
- **Recognizability**: crooked corner + vermilion mark stay legible down to `32px`.
- **Poses**: `hero` (3/4 view, gentle desktop pointer tracking), `detect` (glances at incoming mismatch), `quarantine` (peering over the blue acrylic tray rim — eyes and crooked corner only), `verify` (watches gauge and gives one small nod when verified), `footer` (seated on the wordmark edge looking toward the CTA), `compact` (quiet mark inside `/app`).
- **Rule**: never render as a floating fixed assistant widget.

## Anti-Patterns to Ban

- Dark backgrounds, `color-scheme: dark`, pure `#000`/`#fff`
- Aurora gradients, neon blobs, glowing status pills, gradient headline text
- Frosted glass navbar pills, endless marquees, abstract spheres
- Identical card grids or decorative floating icon tiles
- Unverified third-party brand logos on illustrative payment artwork
