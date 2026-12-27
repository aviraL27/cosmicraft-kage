# How DriftGuard Works (Plain-English Guide)

DriftGuard is a safety net for automated messages between software apps (**webhooks**). When one app silently changes the shape of its message—say, renaming `customer_email` to `buyer.contact.email` or turning a number `4900` into text `"4900"`—your receiving app can silently break, drop orders, or fail billing.

DriftGuard catches that mismatch before it hurts a customer, holds the bad message aside, drafts and tests a repair, waits for a human to click **Approve**, and only then delivers the fixed message.

---

## The Paper Sorting Room Analogy

Think of DriftGuard like a calm **mailroom clerk** standing between your sender app (e.g., payments, CRM, checkout) and your receiver app (e.g., fulfillment, Slack alerts, database):

1. You hand the clerk **one good envelope** so they know what a valid order form looks like.
2. Normal envelopes pass straight through into the **Ready** tray for pickup.
3. One day, the sender moves the email address into a nested box (`buyer.contact.email`). Instead of forwarding a broken form and crashing your warehouse, the clerk gently sets it aside in a blue **Quarantined** tray.
4. The clerk writes down a simple sticky-note rule (*"copy `buyer.contact.email` → `customer_email`"*), **tests that rule on every waiting envelope**, and shows you the before/after proof (**Verified**).
5. You glance at the proof and press the **Approve & drain** stamp.
6. The waiting envelopes are repaired and placed in **Ready**. The clerk keeps the rule on the wall so **every future message** with that new layout is fixed automatically.
7. A message only flips to **Delivered** once your receiving app actually picks it up and sends back a signed receipt.

---

## End-to-End Orchestration Flow

```mermaid
flowchart TD
    A["Producer app sends JSON webhook"] --> B["POST /api/webhooks/:pipelineId<br/>Bearer producer key"]
    B --> C{"Matches contract<br/>(after installed patches)?"}
    C -- "Yes" --> R["Status: Ready<br/>(queued in outbox)"]
    C -- "No (drift detected)" --> Q["Status: Quarantined<br/>(held in blue tray)"]
    Q --> D["Open incident & run deterministic diagnosis<br/>(optional OPENAI_API_KEY refinement)"]
    D --> V["Dry-run replay against EVERY<br/>quarantined event in the incident"]
    V --> P{"All events pass<br/>contract validation?"}
    P -- "No" --> E["Stay Quarantined<br/>(operator edits patch & re-runs diagnose)"]
    E --> V
    P -- "Yes (Verified)" --> G["Human clicks Approve & drain<br/>POST /api/incidents/:incidentId/approve"]
    G --> I["Install patch for future events<br/>Write immutable audit JSON"]
    I --> R
    R --> CL["Consumer / Relay claims oldest event<br/>POST /api/outbox/:pipelineId/claim (60s lease)"]
    CL --> DEST["Relay POSTs payload to DESTINATION_URL<br/>with Idempotency-Key header"]
    DEST --> OK{"Destination returns<br/>HTTP 2xx?"}
    OK -- "No / Timeout" --> R
    OK -- "Yes" --> ACK["POST /api/outbox/:pipelineId/ack<br/>(id + receipt)"]
    ACK --> DEL["Status: Delivered<br/>(audit log downloadable)"]
```

Every webhook intake returns HTTP **`202`** with `{ id, status, errors }`. DriftGuard uses a **64 KiB** JSON payload limit and requires `Content-Type: application/json`.

---

## How Companies Actually Plug It In & Use It (3 Real Steps)

### Step 1 — Create a workspace & define one "known-good" message

1. Open `/app` and click **Create workspace**. Save the **recovery key** (it unlocks your workspace from any browser).
2. Enter your **source name** (e.g., `Checkout`), **destination name** (e.g., `Fulfillment`), and paste **one real, known-good JSON object** from your source.
3. Click **Create pipeline**. DriftGuard infers the required field paths and types, discards the sample payload, and starts your queue completely empty (`0` events).
4. Open **Connection details** and save your two separate keys:
   - **Producer (source) key** — can only send webhooks into this pipeline.
   - **Consumer (destination) key** — can only claim and acknowledge outbox events.

*(Both keys are shown once when issued. Rotating a key immediately invalidates the old key for that role.)*

### Step 2 — Point your sender webhook at DriftGuard

Configure your producer app (or a thin signature-verifying adapter if the provider uses custom headers/HMAC signatures) to `POST` JSON to:

```text
POST /api/webhooks/<pipeline-id>
Content-Type: application/json
Authorization: Bearer <producer-key>
```

PowerShell quick test:

```powershell
$webhook = Read-Host 'Webhook URL from Connection details'
$sourceKey = Read-Host 'Source key'
$eventFile = Read-Host 'Path to JSON payload'
Invoke-RestMethod -Method Post -Uri $webhook -ContentType 'application/json' `
  -Headers @{ Authorization = "Bearer $sourceKey" } -Body (Get-Content -Raw -LiteralPath $eventFile)
```

Valid events go straight into **Ready**. Drifted events are safely **Quarantined** and immediately diagnosed.

### Step 3 — Run the relay (or custom consumer) to deliver safely

Download [`public/driftguard-relay.mjs`](./public/driftguard-relay.mjs) (also linked in Connection details) and run it with **Node.js 22.13+** on any machine that can reach both DriftGuard and your destination (including private internal networks):

```powershell
$env:DRIFTGUARD_OUTBOX = Read-Host 'Outbox URL from Connection details'
$env:DRIFTGUARD_CONSUMER_KEY = Read-Host 'Destination key'
$env:DESTINATION_URL = Read-Host 'Receiving HTTP endpoint'
# Optional: if your receiver expects a Bearer token
# $env:DESTINATION_TOKEN = Read-Host 'Destination bearer token'
node ./driftguard-relay.mjs
```

What the relay actually does:
- Polls `POST <outbox-url>/claim` every `2.5s` when idle using `Authorization: Bearer <consumer-key>`.
- Receives the oldest ready, unleased event with a **60-second lease** (`{ id, payload, receipt }`).
- Sends the repaired JSON to `DESTINATION_URL` with `Idempotency-Key: <event.id>` so your receiver can safely deduplicate retries.
- Calls `POST <outbox-url>/ack` with `{ id, receipt }` **only after** your destination returns HTTP `2xx`. If your receiver is down or returns an error, the event stays **Ready** and becomes eligible for retry after the 60-second lease expires.
- Enforces **HTTPS** for remote endpoints (`http://` is allowed only on `localhost`, `127.0.0.1`, or `[::1]`).

---

## Demo vs. Real Agent Mode

| Feature | Landing Page Demo (`/`) | Real Agent Mode (`/app`) |
| --- | --- | --- |
| **Purpose** | 60-second interactive story explaining how DriftGuard thinks | Live webhook firewall & repair console backed by SQLite |
| **Data** | Isolated illustrative example (`maya@northwind.example`) | 100% real incoming HTTP requests (`data/driftguard.sqlite`); starts empty |
| **Side effects** | **None** — never touches workspace state or database | Persists pipelines, hashed keys, events, patches, leases, and audit logs |
| **Repair engine** | Static walkthrough tabs (*Original / Patch / Result*) | Deterministic patch synthesis + replay verification on **every** quarantined event |
| **Optional AI refinement** | Not used | If `OPENAI_API_KEY` is set (optional `OPENAI_MODEL`, default `gpt-4o-mini`), sends **only `{ schema, candidate, errors }`** (never raw customer payloads) with a `4.5s` timeout. Replays the model's candidate patch and automatically falls back to the deterministic patch if any event fails validation. |
| **Approval & audit** | Tactile replayable stamp animation | Calls `POST /api/incidents/:id/approve`, installs the patch for future events, and exports `repair-<incident>.json` via `GET /api/incidents/:id/audit` |

---

## Status Dictionary

Every event moves through clear, distinct states (readable in both color and grayscale):

- **`Quarantined`** — The incoming JSON failed the inferred contract (missing field, moved path, or wrong type). It is held in the blue acrylic tray and **blocked from delivery** until a verified patch is approved.
- **`Verified`** — A candidate transform patch has passed deterministic dry-run validation against **every** quarantined event in the open incident. *(This describes the patch proof; events stay `Quarantined` until approved.)*
- **`Ready`** — The event passed the contract (either directly on intake or after an approved patch) and is waiting in the outbox for a consumer/relay to claim it.
- **`Delivered`** — A consumer claimed the event, processed it, and explicitly acknowledged it via `POST /api/outbox/:pipelineId/ack`.

---

## 3-Minute Hackathon Demo Script

| Time | Screen | What to say & do |
| --- | --- | --- |
| **0:00–0:25** | `/` Hero | *"Every company glues its stack together with webhooks. When one vendor renames a field, downstream apps break silently. DriftGuard is a paper sorting room that catches contract drift before it reaches your customers."* |
| **0:25–0:55** | `/` Scenes 2–5 | Scroll slowly through the mismatch tray (`customer_email` → `buyer.contact.email`), click **Original / Patch / Result**, and tap **Approve example** → **Acknowledge receiver**. *"Notice this landing demo is isolated—now let's switch to a real empty workspace."* |
| **0:55–1:25** | `/app` Create pipeline | Create a workspace, paste a known-good JSON sample, and create a pipeline. Point out the **empty queue (`0` events)** and separate producer/consumer keys in **Connection details**. |
| **1:25–2:00** | Terminal + `/app` | Send one valid webhook (`202`, status `ready`), then send a drifted webhook with a moved nested field or type change (`202`, status `quarantined`). Show it held safely in the **Quarantined** tray with exact field errors. |
| **2:00–2:30** | `/app` Schema diff / Repair | Open the incident, show the deterministic patch + replay proof passing on every pending event (**Verified**). Mention optional `OPENAI_API_KEY` refinement sends only schema/errors, never raw payloads. Click **Approve & drain**—repaired event moves to **Ready**, **not** falsely `Delivered`. |
| **2:30–3:00** | Relay + Audit log | Start `node ./driftguard-relay.mjs` against a local receiver. Watch the console print `Delivered <id>` and the event flip to **Delivered**. Send a second drifted event to prove the installed patch heals it automatically, then download the `repair-<incident>.json` audit proof. |

---

## API Endpoint Reference (Exact)

All endpoints are served by [`src/app/api/[...path]/route.ts`](./src/app/api/[...path]/route.ts):

- `GET /api/workspace` — returns `{ id }` for the active session cookie (or `null`)
- `POST /api/workspace/create` — creates workspace, sets `httpOnly` `driftguard_session` cookie, returns `{ id, key }`
- `POST /api/workspace/open` — restores workspace session using `{ key }`
- `POST /api/workspace/close` — clears session cookie
- `GET /api/pipelines` — lists pipelines owned by the active workspace
- `POST /api/pipelines` — `{ source, target, sample }` → creates pipeline (`201`, `{ id, producer, consumer }`)
- `POST /api/pipelines/:id/rotate` — `{ role: "producer" | "consumer" }` → rotates and returns `{ key }`
- `POST /api/webhooks/:id` — Bearer producer key → ingests JSON event (`202`, `{ id, status, errors }`)
- `POST /api/outbox/:id/claim` — Bearer consumer key → claims oldest ready unleased event (`{ event: { id, payload, receipt } | null }`)
- `POST /api/outbox/:id/ack` — Bearer consumer key → `{ id, receipt }` → marks event `delivered`
- `POST /api/incidents/:id/diagnose` — `{ revision, patch? }` → runs deterministic diagnosis (or operator edit)
- `POST /api/incidents/:id/approve` — `{ revision }` → installs verified patch, releases repaired events to `ready`, records audit
- `GET /api/incidents/:id/audit` — downloads `repair-<incident>.json`
