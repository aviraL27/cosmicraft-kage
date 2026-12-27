# DriftGuard

DriftGuard monitors JSON webhooks for contract changes inside a calm, bright **paper sorting room**. Instead of dumping operators into cryptic raw error logs, it catches broken payloads, holds them in a quarantine tray, synthesizes a declarative repair, proves the patch against every queued event, and waits for human approval before releasing the queue.

## Empty Workspace Rule

Every workspace starts **completely empty** with zero fake events, zero demo pipelines, and zero fabricated metrics. When a visitor opens `/app` for the first time, the console asks for one immediate action: create (or open) a workspace, then register a pipeline with a **source name**, **destination name**, and one **known-good JSON payload**. Real HTTP requests populate the stream, replay proofs, and audit history.

## Operator Workflow

1. **Create or open a workspace** at `/app` and store the recovery key.
2. **Connect a pipeline** using one known-good JSON object. DriftGuard infers required field paths and types, discards the sample, and starts the queue at zero.
3. **Configure source & receiver credentials** from Connection details. Keys are displayed once when issued; replacing a key immediately invalidates the old key for that role.
4. **Ingest real webhooks** via `POST /api/webhooks/<pipeline-id>` with `Authorization: Bearer <source key>`. Valid payloads pass straight to the **Ready** queue.
5. **Quarantine contract drift**: if a required field renames, nests differently, or changes type, failing events divert into the quarantine tray with field-level errors and original payloads preserved.
6. **Diagnose, verify, and approve**: inspect the diff, review or edit the declarative transform, run the deterministic dry-run against **every pending event**, and click **Approve & drain** to install the verified patch.
7. **Deliver & export audit proofs**: the relay or custom consumer claims and acknowledges events. Download the full audit JSON containing original inputs, patch, replay results, approving workspace ID, and timestamp.

## Status Distinctions

Every event state is distinct both visually and in plain text (readable even in grayscale):

- **Quarantined** (`acrylic` blue tray styling): payload failed the inferred contract and is held out of delivery until a verified patch is approved.
- **Verified** (`verified` dark green ink): a candidate patch passed deterministic dry-run validation against every pending quarantined event in the incident.
- **Ready** (`vermilion` soft stamp / solid border): event passed the contract (or an approved patch) and is queued for the downstream consumer to claim.
- **Delivered** (`ink` solid high-contrast badge): a consumer claimed the event and explicitly acknowledged successful processing (`POST /api/outbox/<id>/ack`).

## Surfaces

- **Landing page (`/`)**: a 7-scene editorial light-mode story introducing the sorting-room workflow with physical dimensional illustrations and an isolated interactive stamp example (never writes to real workspace state).
- **Workbench (`/app`)**: a live, light-mode-only operational console backed by transactional SQLite snapshots, role-separated bearer authentication, deterministic replay verification, and persistent audit exports.
