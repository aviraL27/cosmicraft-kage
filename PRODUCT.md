# DriftGuard
DriftGuard catches upstream webhook contract changes before malformed events reach downstream systems. A judge can inject drift, inspect the proposed repair, verify every queued input and approve replay in one browser session.

## Repair contract
1. Accept a JSON object for a known pipeline and validate it against its canonical contract.
2. Preserve the original input and quarantine failures in a dead-letter queue.
3. Diagnose missing paths, moves, type changes and unsupported formats. Synthesize a declarative transform using configured model assistance or deterministic rules.
4. Run the candidate against every queued event. Display individual results and permit edits.
5. Require explicit human approval of the verified candidate, revalidate the queue and install the patch before draining.
6. Record original inputs, transformed outputs, replay proof, approver and timestamp in an append-only incident report.

## Surfaces
The editorial landing page introduces silent webhook failures with an interactive packet rail and a miniature sandbox. The console supports three seeded pipelines, an event inspector, diff studio, agent trace, approval gate, audit export and reset. Shortcuts include Cmd/Ctrl+K, I, A and Escape.

## Demo environment
Use one Node server and an in-memory store. Judges need no credentials. Delivered events represent a simulated downstream sink. Start with Stripe Billing → HubSpot, Shopify Orders → ERP and Auth Events → Analytics.
