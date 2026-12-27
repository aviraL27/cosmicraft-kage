# DriftGuard

DriftGuard monitors JSON webhooks for contract changes. Each workspace starts empty. Its owner supplies the source, destination and a known-good payload. Real requests populate the event stream, replay proofs and audit history.

## Connect a pipeline

1. Open `/app`, choose **Create workspace** and save the recovery key. **Open workspace** restores access from another browser.
2. Name your source and destination. Paste one known-good JSON object from the source and choose **Create pipeline**. The server infers required field paths and types, discards the example and starts the queue at zero.
3. Open **Connection details** and save the source and destination keys. Each key is displayed when issued. Replacing a key invalidates the previous key for that role.
4. Configure your producer to POST JSON to the displayed webhook URL with `Content-Type: application/json` and `Authorization: Bearer <source key>`. Send an actual event. HTTP 202 confirms durable intake. The response gives the event ID, status and validation errors.
5. Configure delivery using the relay below. Valid payloads enter the **ready** queue. **Delivered** means a consumer acknowledged the event. The supplied relay acknowledges only after the destination returns HTTP 2xx.
6. If a field moves or changes type, inspect the quarantined event in **Schema diff**. Review **Transform** and **Replay**, then **Approve & drain**. Approval installs the verified patch and makes the repaired events available to the destination. The next matching event automatically uses the installed transform.
7. Open **Audit log** to download the original inputs, patch, replay results, approving workspace ID and timestamp.

### Send your first event from PowerShell

Use a file containing an actual JSON object from your source. Paste your issued URL and source key when prompted.

```powershell
$webhook = Read-Host 'Webhook URL from Connection details'
$sourceKey = Read-Host 'Source key'
$eventFile = Read-Host 'Path to JSON payload'
Invoke-RestMethod -Method Post -Uri $webhook -ContentType 'application/json' `
  -Headers @{ Authorization = "Bearer $sourceKey" } -Body (Get-Content -Raw -LiteralPath $eventFile)
```

The source must support JSON and bearer authentication. For providers with their own signature scheme or fixed headers, use a producer adapter that verifies the provider signature and forwards the JSON with the pipeline key.

### Deliver to your destination

Download **driftguard-relay.mjs** from Connection details. Run it with Node.js 22.13+ on a machine that can reach both DriftGuard and your receiving HTTP endpoint. This also supports private destinations. On PowerShell:

```powershell
$env:DRIFTGUARD_OUTBOX = Read-Host 'Outbox URL from Connection details'
$env:DRIFTGUARD_CONSUMER_KEY = Read-Host 'Destination key'
$env:DESTINATION_URL = Read-Host 'Receiving HTTP endpoint'
node ./driftguard-relay.mjs
```

Set `DESTINATION_TOKEN` when your receiver expects bearer authentication. Keep the relay running for continuous delivery. Use HTTPS for remote endpoints. Loopback HTTP is supported for local development.

For a custom consumer, POST `{}` to `<outbox URL>/claim` with the destination key as a Bearer token. An empty queue returns `{"event":null}`. A claim contains an event ID, payload and lease receipt. After processing succeeds, POST the ID and receipt to `<outbox URL>/ack`. Unacknowledged claims become eligible for retry after 60 seconds. Delivery is at least once. The relay sends an `Idempotency-Key` containing the stable event ID so receivers can deduplicate retries.

## Run locally

```sh
npm ci
npm run dev
```

Open [the console](http://localhost:3000/app). SQLite stores workspaces, hashed credentials, contracts, inputs, queued deliveries, approved patches and audit reports in `data/driftguard.sqlite`. For model-assisted review, set `OPENAI_API_KEY` in `.env.local`. The deterministic engine runs without credentials. Model review receives schema definitions, candidate operations and verification errors.

```sh
npm run build
npm run typecheck
node --test tests/workspace.mjs
```

The integration test starts an isolated temporary server and destination. It checks ownership, role separation, nested drift, approval, persistence across restart, real relay delivery, installed transforms and key replacement.

## Deployment

Run one Node web service backed by a persistent volume. Install dependencies with `npm ci --include=dev`, build with `npm run build` and serve with `npm start`. Set `DRIFTGUARD_DB` to a writable SQLite path on the volume. Terminate HTTPS at the host.

The [Render blueprint](render.yaml) declares a **paid Starter service and a 1 GB persistent disk**. Review the charges in Render before provisioning. Share the deployed `/app` URL. Each user creates their own workspace and configures their source and consumer. Back up the volume and protect access to it, since it contains webhook payloads. [Render persistent disks](https://render.com/docs/disks)

## Contract and scale

Nested object paths and primitive types are inferred from the owner's sample. Extra fields pass through. Arrays are checked as arrays, with their elements retained. A null example requires null at that path. Repairs copy or coerce values into canonical fields. Uncertain or unsuccessful repairs stay queued for review.

This implementation targets low-volume pipelines. It stores each pipeline as a transactional SQLite snapshot and loads its event history for inspection. A high-volume deployment needs paginated event storage, retention and quotas. One recovery key identifies a workspace, so approval history identifies the workspace rather than an individual team member.

