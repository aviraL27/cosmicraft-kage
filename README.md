# DriftGuard

**Catch broken webhook changes before they break your customers.** When a source app silently renames a field or changes a value's type, DriftGuard holds the bad message aside, builds and proves a repair against every waiting event, waits for human approval, and delivers the fixed JSON with a downloadable audit trail.

> New here? Read the plain-English walkthrough, analogy, and 3-minute demo script in **[FLOW.md](./FLOW.md)**.

## Try the Demo → Then Plug In Your Real Webhook

1. **Try the isolated demo (`/`)** — Walk through the 7-scene paper sorting room story, flip between **Original / Patch / Result**, and tap **Approve example**. It never touches real workspace data.
2. **Plug in your real webhook (`/app`)** — Create an empty workspace, paste **one known-good JSON sample**, grab your **producer** and **consumer** keys from **Connection details**, and send real HTTP events.

## How It Works

```mermaid
flowchart LR
    S["Source App"] -->|"POST /api/webhooks/:id"| W{"Matches<br/>contract?"}
    W -- "Yes" --> R["Ready"]
    W -- "No" --> Q["Quarantined"]
    Q --> V["Synthesize & Verify<br/>Patch (dry-run all)"]
    V -->|"Approve & drain"| R
    R -->|"claim (60s lease)"| REL["Relay / Consumer"]
    REL -->|"HTTP 2xx → ack"| D["Delivered"]
```

- **Quarantined** — Failed the contract; held out of delivery.
- **Verified** — Candidate patch passed dry-run validation on every pending event in the incident.
- **Ready** — Valid (or patch-approved) and waiting in the outbox.
- **Delivered** — Claimed by a consumer and explicitly acknowledged after HTTP `2xx`.

## Connect a Pipeline (Quick Start)

1. Open `/app`, choose **Create workspace**, and save the recovery key.
2. Name your source and destination, paste one known-good JSON object, and click **Create pipeline**. The queue starts at zero.
3. Open **Connection details** and save the **source (producer)** and **destination (consumer)** bearer keys. Rotating a key immediately invalidates the old one.
4. Send a real event (`application/json`, max 64 KiB). HTTP `202` confirms durable intake with `{ id, status, errors }`:

```powershell
$webhook = Read-Host 'Webhook URL from Connection details'
$sourceKey = Read-Host 'Source key'
$eventFile = Read-Host 'Path to JSON payload'
Invoke-RestMethod -Method Post -Uri $webhook -ContentType 'application/json' `
  -Headers @{ Authorization = "Bearer $sourceKey" } -Body (Get-Content -Raw -LiteralPath $eventFile)
```

5. Deliver validated events with [`public/driftguard-relay.mjs`](./public/driftguard-relay.mjs) (Node.js `22.13+`; supports private destinations via outbound polling and sends `Idempotency-Key: <event.id>`):

```powershell
$env:DRIFTGUARD_OUTBOX = Read-Host 'Outbox URL from Connection details'
$env:DRIFTGUARD_CONSUMER_KEY = Read-Host 'Destination key'
$env:DESTINATION_URL = Read-Host 'Receiving HTTP endpoint'
node ./driftguard-relay.mjs
```

Set `DESTINATION_TOKEN` if your receiver requires bearer auth. Remote endpoints must use HTTPS (loopback HTTP is allowed locally).

## Run Locally & Test

Requires **Node.js `22.13+`**.

```sh
npm ci
npm run dev
```

Open [http://localhost:3000/app](http://localhost:3000/app). SQLite persists workspaces, hashed credentials, contracts, events, patches, and audit reports in `data/driftguard.sqlite` (override with `DRIFTGUARD_DB`).

The deterministic repair engine runs with zero external credentials. For optional model-assisted refinement, set `OPENAI_API_KEY` (and optionally `OPENAI_MODEL`, default `gpt-4o-mini`) in `.env.local`. Only `{ schema, candidate, errors }` are sent—never raw customer payloads—and any failing proposal automatically rolls back to the deterministic patch.

### Verify Build & Run All Tests

Each test suite spins up an isolated temporary server and SQLite database, leaving `data/` and port `3000` untouched.

```sh
npm run typecheck
npm run build
node --test tests/workspace.mjs
node --test tests/smoke.mjs
node --test tests/edge-cases.mjs
```

*(You can also run `npm run test:all` if configured in `package.json`.)*

## Deployment

Run one Node web service backed by a persistent volume (`npm ci --include=dev`, `npm run build`, `npm start`), with `DRIFTGUARD_DB` pointing to a writable SQLite path on the volume and HTTPS terminated at the host. See [`render.yaml`](./render.yaml) for the Blueprint configuration (**paid Starter service + 1 GB persistent disk**—review Render charges before provisioning).

## Contract & Scale

Nested object paths and primitive types are inferred from the owner's sample. Extra fields pass through, arrays are checked as arrays, and a `null` example requires `null` at that path. This build targets low-volume pipelines using transactional SQLite snapshots; high-volume deployments would need paginated event storage, retention policies, and per-user identity.

## Project Docs

- **[FLOW.md](./FLOW.md)** — Plain-English guide, analogy, Mermaid flowchart, company plug-in steps, Demo vs. Real Agent Mode, status dictionary, and 3-minute hackathon demo script
- **[PRODUCT.md](./PRODUCT.md)** — Product principles, empty workspace rule, and status distinctions
- **[DESIGN.md](./DESIGN.md)** — Bright paper sorting room visual identity, tokens, and motion rules
- **[AGENT.md](./AGENT.md)** — Engineering context, architecture, and exact API contract
