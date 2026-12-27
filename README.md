# DriftGuard

DriftGuard catches webhook contract changes that would otherwise drop billing, order or identity data. It preserves each broken input, proposes a field mapping, and tests that mapping against every event in the dead-letter queue. An operator can inspect or edit the transform before approving replay.

## Run locally

Use Node.js 22.13 or newer.

```sh
npm ci
npm run dev
```

Open [the landing page](http://localhost:3000) or [the operations console](http://localhost:3000/app). Three pipelines are seeded at startup. The landing-page preview runs against an isolated billing pipeline. The console and webhook API share live state.

For an optimized build, run `npm run build` followed by `npm start`. Run `npm run typecheck` for a standalone TypeScript check. Fonts ship with the application.

## Agent architecture

```mermaid
flowchart LR
  A[Webhook input] --> B[Apply installed transforms]
  B --> C{Contract valid?}
  C -->|Yes| D[Delivered event stream]
  C -->|No| E[Preserve input in DLQ]
  E --> F[Synthesize declarative patch]
  F --> G[Dry-run every queued event]
  G --> H{All pass?}
  H -->|No| F
  H -->|Yes| I[Operator review and approval]
  I --> J[Recheck revision and replay]
  J --> D
  J --> K[Append incident report]
```

The deterministic synthesizer matches field-name tokens, traverses nested objects, coerces numeric and boolean strings, normalizes enum case, and supports schema-declared defaults. Ambiguous matches stay in quarantine. Approval checks the proposal revision and reruns validation before changing live state. A schema pass confirms type and enum compatibility. The operator reviews whether the mapping preserves business meaning.

Optionally copy `.env.example` to `.env.local` and set `OPENAI_API_KEY`. Model review receives the contract, candidate and validation errors. Timeout, invalid output or a failed model proposal falls back to deterministic synthesis.

## Send a webhook

```sh
curl -X POST http://localhost:3000/api/webhooks/stripe \
  -H "Content-Type: application/json" \
  -d '{"buyer":{"contact":{"email":"mira@example.test"}},"amount":"4900","currency":"usd"}'
```

The response includes the event ID, original input, delivery status and field-level errors. A quarantined event returns HTTP 202. Open the Stripe pipeline in the console to review the incident.

| Method | Path | Operation |
| --- | --- | --- |
| GET | /api/pipelines | Pipeline contracts, stream, proofs and audit history |
| POST | /api/webhooks/{pipelineId} | Ingest one payload |
| POST | /api/pipelines/{pipelineId}/inject | Ingest six events using the selected preset |
| POST | /api/incidents/{incidentId}/diagnose | Synthesize and verify, or submit an edited patch with its revision |
| POST | /api/incidents/{incidentId}/approve | Submit the verified revision, install the patch and drain the queue |
| GET | /api/incidents/{incidentId}/audit | Download the approved repair report |
| POST | /api/pipelines/{pipelineId}/reset | Clear the selected stream, active incident and installed transforms |

Pipeline IDs are `stripe`, `shopify` and `auth`. Injection accepts a JSON object with a `preset` of `rename`, `nest`, `type_shift` or `combo`. Reset retains completed audit reports for the server session.

## Three-minute judging script

| Time | Action |
| --- | --- |
| 0:00–0:30 | On the landing page, run the drift preview. Show how a renamed email leaves an otherwise valid billing record unusable. |
| 0:30–1:00 | Launch the console. Select Stripe Billing, choose Nested object move, and inject drift with **I**. Inspect a quarantined event and its missing-field error. |
| 1:00–1:45 | Open Transform to inspect the source path and canonical destination. In Replay, compare the repaired output and the six individual validation checks. |
| 1:45–2:20 | Press **A** to approve. Watch the queue clear, inspect the replayed events, and download the audit JSON. |
| 2:20–3:00 | Inject the same drift again. The installed transform handles the next burst immediately. Switch pipelines or reset Stripe for the next judge. |

## Deployment

The included [Render blueprint](render.yaml) describes a single Node web service with the production build and start commands. Push the project to the configured repository, create a Render Blueprint from that repository and open the service URL after the build succeeds.

This hackathon sandbox uses synthetic fixtures, a simulated downstream destination, and one shared process-local store. Restarting the server clears events, patches and reports. Operators share the same approval identity. Use demo payloads on a public instance.

## Project map

- [Product brief](PRODUCT.md) and [design system](DESIGN.md)
- [Validation, synthesis and replay engine](src/lib)
- [HTTP routes](src/app/api)
- [Landing and console components](src/components)
