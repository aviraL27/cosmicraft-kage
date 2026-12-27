# DriftGuard

**Catch broken webhook changes before they silently drop your customers' data.**

When an upstream API renames `customer_email` to `buyer.contact.email`, switches to `camelCase`, or turns `4900` into `"4900"`, DriftGuard holds the mismatched event in quarantine, synthesizes a minimal transform patch, dry-run verifies it against **every** waiting event, waits for human approval, and delivers the repaired payload with an immutable audit packet.

**Live Demo:** [driftguard-kmnk.onrender.com](https://driftguard-kmnk.onrender.com) &nbsp;|&nbsp; **Console:** [/app](https://driftguard-kmnk.onrender.com/app) &nbsp;|&nbsp; **Walkthrough:** [FLOW.md](./FLOW.md)

> Built for **AI Agent Hackathon 2026** by Cosmicraft Labs (*"How can AI agents solve problems that existing solutions have overlooked?"*) — **Open Innovation Track**.

---

## Preview & Videos

![DriftGuard 3-second opening catch preview](./docs/media/opening-preview.gif)

**Full Videos:** [Desktop Opening Catch (MP4)](./docs/media/opening-desktop.mp4) &nbsp;|&nbsp; [Mobile Opening Catch (MP4)](./docs/media/opening-phone.mp4)

| Opening Frame | Mismatch & Buckle Catch | Settled Quarantine Tray | Mobile View |
| :---: | :---: | :---: | :---: |
| ![Opening frame](./docs/media/hero-desktop-start.png) | ![Field mismatch and paper buckle](./docs/media/hero-desktop-catch.png) | ![Settled in blue acrylic tray](./docs/media/hero-desktop-settled.png) | ![Mobile hero view](./docs/media/hero-mobile.png) |

---

## Try It in 30 Seconds (For Judges & Reviewers)

1. **Open [driftguard-kmnk.onrender.com](https://driftguard-kmnk.onrender.com)** — Watch the 3-second opening catch: the folded-paper ghost spots the mismatch, the receipt buckles, and the blue acrylic quarantine tray catches it. Scroll through the 7-scene sorting room story (`Original / Patch / Result`, tactile approval stamp).
2. **Click `Launch live demo`** *(top hero button, or go to `/app` → `Launch live demo`)* — Spins up a **real, isolated SQLite workspace** with a `Checkout API → Fulfillment CRM` pipeline (`1 Delivered`, `1 Ready`). Zero signup or setup required.
3. **Click any `Simulate` button in `/app`** — Every button sends a **real** JSON event through DriftGuard's backend:
   - **`+ Valid event`** → passes contract straight to **Ready**
   - **`Drift: rename`** → `customer_email` → `buyer_email`
   - **`Drift: camelCase`** → `orderId`, `customerEmail`, `amountCents`
   - **`Drift: nested + type`** → `buyer.contact.email` + `"14900"` string
4. **Inspect & approve** — Watch the topology branch into the blue **Quarantined** tray, inspect the **Schema diff**, synthesized **Patch**, and **`100% PASS` dry-run proof**, then click **`Approve & drain`** (or press `A`).
5. **Acknowledge delivery** — Click **`Acknowledge delivery (N)`** to transition **Ready → Delivered** and download the **Audit packet**.

---

## The Problem & How DriftGuard Solves It

Modern apps talk through webhooks (*"Maya just paid \$49"*). When a provider silently alters a field name or type:
- Nothing crashes loudly.
- Downstream systems quietly drop orders, receipts, or CRM updates.
- Standard automation tools fire cryptic alerts and dump engineers into raw JSON logs.

DriftGuard is an **autonomous, human-gated sorting room** that sits between sender and receiver:

```mermaid
flowchart LR
    S["Source App"] -->|"POST /api/webhooks/:id"| W{"Matches<br/>contract?"}
    W -- "Yes" --> R["Ready"]
    W -- "No" --> Q["Quarantined"]
    Q --> V["Synthesize & Verify<br/>(Deterministic + Optional Groq/OpenAI)"]
    V -->|"100% PASS → Approve & drain"| R
    R -->|"claim (60s lease)"| REL["Relay / Consumer"]
    REL -->|"HTTP 2xx → ack"| D["Delivered"]
```

### Status Dictionary (Strictly Distinguished)
| Status | Meaning |
|---|---|
| **Quarantined** | Failed the contract; held safely in the blue acrylic tray out of delivery. |
| **Verified** | Candidate transform patch passed dry-run validation on **every** pending event in the incident. |
| **Ready** | Valid (or approved & repaired) and queued in the durable outbox. |
| **Delivered** | Claimed by a consumer/relay and explicitly acknowledged after HTTP `2xx`. |

---

## Hybrid Agent Architecture (Zero Hallucinated Deploys)

- **Deterministic Core (`src/lib/synthesizer.ts`):** Handles snake_case, `camelCase`, hyphen/dot tokens, nested object moves, and primitive type coercion (`"4900"` → `4900`) locally with zero external API dependencies.
- **Optional LLM Review (`src/lib/model.ts`):** Natively supports **Groq** (`GROQ_API_KEY`, default `llama-3.3-70b-versatile`) or **OpenAI** (`OPENAI_API_KEY`, default `gpt-4o-mini`) or any custom OpenAI-compatible endpoint (`LLM_BASE_URL` / `LLM_MODEL`).
  - **Privacy-first:** Only `{ schema, candidate, errors }` are sent — never raw customer payloads.
  - **Safety-first:** Every model proposal must pass `checkPatch()` and **100% deterministic sandbox replay**; any failure automatically rolls back to the verified deterministic patch.
- **Human Approval Gate:** No patch ever mutates live traffic or drains the queue until an operator clicks **`Approve & drain`** (protected by revision conflict checking `409`).
- **Durable SQLite Storage (`src/lib/database.ts`):** Transactional storage (`node:sqlite`, WAL mode) for workspaces, SHA-256-hashed credentials, pipelines, events, patches, leases, and audit packets.

---

## Plug In a Real Company Pipeline

1. Open **`/app`** → click **`Create empty workspace`** → save your one-time recovery key.
2. Name your source & destination and paste **one known-good JSON payload** to infer the contract.
3. Open **Connection details** to copy your **Webhook URL**, **source (producer) key**, and **destination (consumer) key**. *(Key rotation invalidates the old key immediately.)*
4. Point your sender at `POST /api/webhooks/<pipeline-id>` (`application/json`, max `64 KiB`, `Authorization: Bearer <source-key>`).
5. Run [`public/driftguard-relay.mjs`](./public/driftguard-relay.mjs) near your destination (Node.js `22.13+`; outbound polling works behind private firewalls and sends `Idempotency-Key: <event.id>`):

```sh
DRIFTGUARD_OUTBOX="https://driftguard-kmnk.onrender.com/api/outbox/<pipeline-id>" \
DRIFTGUARD_CONSUMER_KEY="<consumer-key>" \
DESTINATION_URL="https://your-app.example/webhooks/orders" \
node ./driftguard-relay.mjs
```

---

## Tech Stack

- **Frontend:** Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS v4
- **Design System:** Light-mode-only OKLCH palette (warm paper, near-black ink, vermilion registration mark, blue translucent acrylic, dark green verified ink) — **Bricolage Grotesque**, **Geist**, **Geist Mono**
- **Motion & Character:** Custom folded-paper receipt ghost (`GhostMascot`), single-timeline 3-second opening catch, curved scroll-linked `<PaperHandoff />` connectors, Framer Motion (`useReducedMotion()` hydration-safe)
- **Workbench UX:** `cmdk` command palette (`Ctrl+K` / `⌘K` — works even on empty workspaces), live SVG topology, schema diff, editable patch studio, dry-run proof table, downloadable JSON audit packets
- **Backend & Storage:** Next.js Route Handlers (`runtime: "nodejs"`), built-in `node:sqlite` (Node `22.13+`), Groq / OpenAI optional patch review

---

## Run Locally & Verify

Requires **Node.js `22.13+`**.

```sh
git clone https://github.com/aviraL27/cosmicraft-kage.git
cd cosmicraft-kage
npm ci
cp .env.example .env.local   # optional: add GROQ_API_KEY or OPENAI_API_KEY
npm run dev
```

### Automated Test Suites (**27/27 Passing**)

Each suite spins up an isolated temporary server and SQLite DB (safe to run alongside a live dev/prod server):

```sh
npm run typecheck
npm run build
npm run test:all
```

| Suite | Tests | Covers |
|---|---|---|
| [`tests/workspace.mjs`](./tests/workspace.mjs) | `1/1` | Empty workspaces, drift quarantine, SQLite restart persistence, relay ack, key rotation |
| [`tests/smoke.mjs`](./tests/smoke.mjs) | `11/11` | Full narrated flow from workspace creation → valid/drifted webhooks → proof → approve → `ready` → real relay ack → `delivered` → audit export |
| [`tests/edge-cases.mjs`](./tests/edge-cases.mjs) | `13/13` | Auth rejections (`401`), malformed/empty JSON (`400`), nested + type-shift drift, `camelCase` rename drift, multi-event verification, invalid patch rejection, stale revision (`409`), cross-workspace isolation (`404`), double-approve safety, key rotation, failing sink staying `ready`, SQLite persistence |

*(Individual scripts: `npm run test:workspace`, `npm run test:smoke`, `npm run test:edge`.)*

---

## Deployment (Render)

Ready-to-deploy Blueprint included in [`render.yaml`](./render.yaml):
- **Runtime:** Node `22.23.0` (`npm ci --include=dev && npm run build` / `npm start`)
- **Database:** `DRIFTGUARD_DB=/var/data/driftguard.sqlite` (mounted persistent disk on Starter plan, or `/tmp/driftguard.sqlite` on free tier)
- **Optional Env Vars:** `GROQ_API_KEY`, `GROQ_MODEL` (`llama-3.3-70b-versatile`), `OPENAI_API_KEY`, `OPENAI_MODEL` (`gpt-4o-mini`)

*(Free-tier Render services sleep after 15 minutes of inactivity; upgrade to Starter + persistent disk or use an uptime monitor for zero cold starts during judging.)*

---

## Repository Structure

```text
src/
  app/
    api/[...path]/route.ts   # All REST endpoints (demo, simulate, webhooks, outbox, approvals, audit)
    app/page.tsx             # /app operations console route
    page.tsx                 # / 7-scene editorial landing route
    globals.css              # Light-mode-only OKLCH design tokens & styles
    layout.tsx               # Bricolage Grotesque, Geist & Geist Mono fonts
  components/
    landing.tsx              # 7-scene sorting room + paper handoffs + Launch live demo CTA
    mascot.tsx               # Original folded-paper ghost (6 poses, gaze tracking, reduced motion)
    objects.tsx              # 3s opening catch, incoming token, mismatch tray, repair bench, stamp, relay cutaway
    workbench.tsx            # /app operations console, Simulate toolbar, cmdk palette, diff/proof studio
    connect.tsx              # Workspace access (demo + empty + recovery), pipeline creation, connection keys
    brand.tsx                # 32px folded-paper ghost mark & wordmark
    use-reduced-motion.ts    # Hydration-safe reduced-motion hook
  lib/
    contract.ts              # Schema inference from sample JSON
    schema.ts                # Deterministic JSON contract validator
    transform.ts             # Safe declarative transform runner & validator
    synthesizer.ts           # Deterministic patch synthesizer (snake_case, camelCase, nested, types)
    model.ts                 # Optional Groq / OpenAI patch refinement with auto-rollback
    store.ts                 # Incident lifecycle (ingest, diagnose, verify, approve)
    database.ts              # SQLite persistence & SHA-256 credential hashing
public/
  driftguard-relay.mjs       # Lightweight outbound polling relay for private destinations
tests/
  workspace.mjs              # End-to-end persistence & isolation suite
  smoke.mjs                  # 11-step narrated smoke suite
  edge-cases.mjs             # 13-case failure & security suite
```

## Further Reading

- **[FLOW.md](./FLOW.md)** — Plain-English guide, analogy, full Mermaid flowchart, Demo vs. Real Agent Mode, and 3-minute hackathon demo script
- **[PRODUCT.md](./PRODUCT.md)** — Product principles, empty-workspace rule, and status semantics
- **[DESIGN.md](./DESIGN.md)** — Bright paper sorting room identity, OKLCH tokens, materials, and motion rules
- **[AGENT.md](./AGENT.md)** — Engineering context and exact API contract for AI coding agents
