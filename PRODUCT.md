# DriftGuard

People connect a JSON-producing application to a named downstream receiver. A workspace begins empty and owns its own contracts, events, transform approvals and delivery queue.

## Operator journey

Create a workspace and save its recovery key. Register a pipeline with a known-good payload. Connect its source key to a producer and its destination key to an HTTP relay or custom consumer. The console shows actual ingested inputs, contract failures and downstream acknowledgments.

## Repair contract

1. Persist the input and validate it against the user's inferred contract.
2. Quarantine failures with the original payload and field-level errors.
3. Diagnose changes, propose a declarative transform and verify every pending input.
4. Require operator approval of the current proposal revision.
5. Install the patch, expose repaired events to the consumer and record the replay proof.
6. Mark events delivered after acknowledgment. Retry abandoned deliveries using a time-limited lease.

## Surfaces

The landing page explains the workflow using an architectural illustration. The authenticated console supports pipeline creation, credentials, schema inspection, patch editing, verification, approval and audit export. SQLite on persistent disk retains workspace state across restarts.
