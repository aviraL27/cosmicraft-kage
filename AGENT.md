# AGENT.md — DriftGuard Context & Engineering Rules

> Living context document for AI agents working on DriftGuard (`d:\Coding\hackathons\cosmicraft`). Read this before editing UI, copy, tokens, or API routes.

## 1. Hackathon Context

- **Event**: AI Agent Hackathon 2026 by Cosmicraft Labs (2-day online sprint, Day 2).
- **Theme**: *"How can AI agents solve problems that existing solutions have overlooked?"*
- **Track**: Open Innovation.
- **Scoring**: Idea/Dev/Feasibility 40%, UI/UX Design 25%, Deployment & Implementation 15%, Quiz 10%, Explanation & Presentation 10%.
- **Deliverables**: Public GitHub repo + README, live deployment URL, 3-minute demo video.
- **Concept**: DriftGuard is a narrow, state-changing autonomous agent loop that detects silent JSON webhook contract drift, quarantines broken events, proposes and deterministically verifies transform patches, gates production rollout behind human approval, and delivers repaired events with downloadable audit proof.

## 2. Core Product Rules

- **Empty workspace truth**: Every real workspace in `/app` starts empty. Never seed fake events, fake proofs, or fake metrics into real API responses or `/app` views.
- **Isolated landing demos**: Interactive examples on `/` (repair bench tabs, approval stamp, receiver acknowledgment) are strictly illustrative and MUST NEVER mutate real backend state.
- **Clear status vocabulary**:
  - **Quarantined**: held in the blue acrylic tray after failing the inferred contract.
  - **Verified**: deterministic dry-run passed on every pending event for the candidate patch (dark green ink `--verified`).
  - **Ready**: cleared for the downstream consumer outbox (valid or patch-approved).
  - **Delivered**: explicitly acknowledged by the consumer via `POST /api/outbox/<pipeline-id>/ack`.
- **No fabricated brands**: Illustrative payment cards/receipts use original DriftGuard artwork only—no third-party logos.

## 3. Visual Identity: Bright Paper Sorting Room

- **Strictly light mode only**: `color-scheme: light` in CSS and viewport metadata. Zero dark mode toggles, zero `#000`/`#fff`.
- **Canonical OKLCH tokens** (defined in `src/app/globals.css` and bridged into Tailwind v4 `@theme inline`):
  - Canvas: `--bg-paper` (`oklch(97.2% 0.011 85)`), `--bg-paper-alt` (`oklch(94.6% 0.014 82)`), `--bg-card` (`oklch(98.6% 0.008 85)`), `--bg-code` (`oklch(92.8% 0.013 82)`).
  - Ink & rules: `--ink` (`oklch(18% 0.014 60)`), `--ink-secondary`, `--ink-muted`, `--rule`, `--rule-strong`.
  - Identity: `--vermilion` (`oklch(58% 0.195 28)`), `--vermilion-soft`.
  - Quarantine tray: `--acrylic` (`oklch(72% 0.105 235 / 0.28)`), `--acrylic-edge`, `--acrylic-soft`.
  - Verified state: `--verified` (`oklch(43% 0.12 152)`), `--verified-soft`.
  - Drift warning: `--amber-drift`, `--amber-soft`.
  - Shadows: `--shadow-soft`, `--shadow-lift`, `--shadow-tray` (upper-left warm light source).
- **Fonts** (loaded via `@fontsource-variable/*` in `src/app/layout.tsx`):
  - Display: **Bricolage Grotesque Variable** (`--font-display`)
  - Body/UI: **Geist Variable** (`--font-sans`)
  - Code/metrics/IDs: **Geist Mono Variable** (`--font-mono`) with `tabular-nums`
- **Banned anti-patterns**: dark surfaces, aurora gradients, neon glows, gradient headline text, frosted glass navbar pills, endless marquees, abstract floating spheres, identical card grids.

## 4. Ghost Mascot Specification

- One folded strip of warm-white receipt paper.
- Front: two dark oval eyes, slightly crooked folded top corner, tiny vermilion registration mark.
- 3/4 view: paper curls back on itself for silhouette depth; two unequal bottom folds.
- Crooked corner + vermilion mark must stay recognizable at `32px`.
- Required poses: `hero`, `detect`, `quarantine` (eyes + folded corner peering over acrylic tray rim), `verify` (watches gauge, nods once when verified), `footer` (seated on wordmark edge), `compact` (quiet `/app` mark).
- Respect `prefers-reduced-motion`. Never render as a floating fixed widget.

## 5. 7-Scene Landing Page Rules (`/`)

1. **Hero**: Still headline (`"Catch the change before it reaches your customer."`) left (first on mobile) + 3/4 `HeroReaderScene` right; CTAs `Connect a pipeline` (`/app`) and `Follow an event` (`#incoming`).
2. **Incoming event (`#incoming`)**: Overhead original payment token tipping into reader; note artwork is illustrative.
3. **Mismatch (`#mismatch`)**: Scroll-driven (`useScroll` + `useTransform`) divergence of `customer_email` vs `buyer.contact.email` into the blue acrylic tray with `quarantine` ghost. No long pinned scroll traps.
4. **Repair bench (`#repair`)**: `RepairBenchObject` + accessible **Original / Patch / Result** controls keeping the same email value visible (`maya@northwind.example`).
5. **Approval gate (`#approval`)**: Tactile `ApprovalStampObject` with replayable **Approve example** (`Ready for delivery`) and **Acknowledge receiver** (`Delivered`) buttons.
6. **Connect (`#setup`)**: Quiet typographic 3-step setup guide with exact placeholder HTTP shape + `RelayCutawayObject`.
7. **Footer**: Large `DriftGuard` wordmark, seated `footer` ghost looking toward **Open workspace** CTA, repo/doc links.

## 6. `/app` Workbench Rules

- Preserve 100% of real backend features: workspace create/open/close, pipeline creation from known-good JSON, key rotation, webhook URL/outbox instructions, event stream inspection, diff/transform editing, deterministic dry-run proof, approval & drain, audit download, and `cmdk` palette.
- Light-mode native controls (`input`, `textarea`, `select`, `button`, `cmdk`), crisp focus rings, responsive at `390px`, `768px`, and `1440px`.
- Distinguish **Verified**, **Ready**, **Delivered**, and **Quarantined** clearly in color and grayscale.

## 7. Backend & API Contract (`src/app/api/[...path]/route.ts`)

Runtime: `nodejs`, `dynamic = "force-dynamic"`, SQLite persistence (`DRIFTGUARD_DB` or `data/driftguard.sqlite`), 64 KiB JSON body limit.

- `GET /api/workspace` → `{ id: string | null }`
- `POST /api/workspace/create` → creates workspace, sets `httpOnly` `driftguard_session` cookie, returns `{ id, key }`
- `POST /api/workspace/open` → validates recovery key, sets session cookie
- `POST /api/workspace/close` → clears session cookie
- `GET /api/pipelines` → lists pipelines owned by workspace
- `POST /api/pipelines` → `{ source, target, sample }` → infers schema (max 128 fields, 16 levels), creates pipeline (201)
- `POST /api/pipelines/:id/rotate` → `{ role: "producer" | "consumer" }` → rotates and returns new bearer key
- `POST /api/webhooks/:id` → `Authorization: Bearer <producer-key>` → ingests event (202 `{ id, status, errors }`); triggers optional `OPENAI_API_KEY` refinement if quarantined
- `POST /api/outbox/:id/claim` → `Authorization: Bearer <consumer-key>` → claims oldest ready unleased event with 60s lease (`{ event: { id, payload, receipt } | null }`)
- `POST /api/outbox/:id/ack` → `Authorization: Bearer <consumer-key>` → `{ id, receipt }` → marks event `delivered`
- `POST /api/incidents/:id/diagnose` → `{ revision, patch? }` → runs deterministic diagnosis or operator patch edit
- `POST /api/incidents/:id/approve` → `{ revision }` → installs verified patch, releases repaired events to `ready`, records audit
- `GET /api/incidents/:id/audit` → downloads `repair-<incident>.json` audit proof

Core libs (`src/lib/`): `contract.ts` (inference/path helpers), `schema.ts`, `transform.ts`, `synthesizer.ts`, `store.ts`, `database.ts`, `model.ts`.

## 8. Verification Checklist

```sh
npm run typecheck
npm run build
node --test tests/workspace.mjs
```

Also check:
- Zero leftover dark-mode classes or hex colors (`#000`, `#fff`, `color-scheme: dark`, `bg-black`, `bg-zinc-9`, `bg-slate-9`).
- Keyboard navigation, focus rings, and `prefers-reduced-motion`.
- Visual layout at `390px`, `768px`, and `1440px`.
