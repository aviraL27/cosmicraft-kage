import type { Schema } from "./schema";
import { validate, type Payload } from "./schema";
import { apply, checkPatch, type Op } from "./transform";
import { synthesize } from "./synthesizer";

type Event = {
  id: string;
  at: number;
  input: Payload;
  output: Payload;
  errors: string[];
  status: "ready" | "quarantined" | "delivered";
  repaired?: boolean;
  lease?: { receipt: string; until: number };
  deliveredAt?: number;
};
type Proof = { id: string; output: Payload; errors: string[]; ms: number };
type Incident = {
  id: string;
  opened: number;
  revision: number;
  patch: Op[];
  proof: Proof[];
  trace: { at: number; label: string }[];
};
type Report = {
  incident: string;
  approved: number;
  opened: number;
  approver: string;
  patch: Op[];
  proof: Proof[];
  inputs: { id: string; input: Payload; errors: string[] }[];
};
export function initialize(spec: {
  id: string;
  source: string;
  target: string;
  schema: Schema;
}) {
  return {
    ...spec,
    events: [] as Event[],
    patches: [] as Op[],
    incident: null as Incident | null,
    audits: [] as Report[],
  };
}
type Pipeline = ReturnType<typeof initialize>;
export function queue(p: Pipeline) {
  return p.events.filter((e) => e.status === "quarantined");
}
function verify(p: Pipeline, patch: Op[]) {
  return queue(p).map((event) => {
    const start = performance.now();
    const output = apply(
      apply(event.input, p.patches, p.schema),
      patch,
      p.schema,
    );
    const errors = validate(output, p.schema);
    return {
      id: event.id,
      output,
      errors,
      ms: +(performance.now() - start).toFixed(3),
    };
  });
}
export function diagnose(
  p: Pipeline,
  candidate?: unknown,
  source = "Deterministic rules",
) {
  const incident = p.incident;
  if (!incident) throw new Error("No open incident");
  const pending = queue(p);
  const diagnosed = Date.now();
  const issues = [...new Set(pending.flatMap((event) => event.errors))];
  const patch =
    candidate === undefined
      ? synthesize(
          pending.map((e) => apply(e.input, p.patches, p.schema)),
          p.schema,
        )
      : candidate;
  if (!checkPatch(patch, p.schema))
    throw new Error("Invalid transform operations");
  incident.patch = patch;
  const proposed = Date.now();
  incident.proof = verify(p, patch);
  incident.revision++;
  const passed = incident.proof.filter((row) => !row.errors.length).length;
  incident.trace = [
    { at: incident.opened, label: "Opened incident on contract failure" },
    { at: pending[0].at, label: pending.length + " event(s) quarantined" },
    { at: diagnosed, label: issues.join(", ") },
    {
      at: proposed,
      label: source + " / " + patch.length + " transform operation(s)",
    },
    {
      at: Date.now(),
      label: passed + " of " + pending.length + " replay checks passed",
    },
  ];
}
export function ingest(p: Pipeline, input: Payload) {
  const output = apply(input, p.patches, p.schema);
  const errors = validate(output, p.schema);
  const event: Event = {
    id: crypto.randomUUID(),
    at: Date.now(),
    input,
    output,
    errors,
    status: errors.length ? "quarantined" : "ready",
  };
  p.events.unshift(event);
  if (errors.length) {
    p.incident ??= {
      id: crypto.randomUUID(),
      opened: event.at,
      revision: 0,
      patch: [],
      proof: [],
      trace: [],
    };
    diagnose(p);
  }
  return event;
}
export function approve(p: Pipeline, revision: unknown, approver: string) {
  const incident = p.incident;
  if (!incident || incident.revision !== revision)
    throw new Error("Proposal changed. Inspect the latest proof.");
  const proof = verify(p, incident.patch);
  if (!proof.length || proof.some((row) => row.errors.length))
    throw new Error("Every event must pass before approval");
  const pending = queue(p);
  const report: Report = {
    incident: incident.id,
    opened: incident.opened,
    approved: Date.now(),
    approver,
    patch: structuredClone(incident.patch),
    proof,
    inputs: pending.map(({ id, input, errors }) => ({ id, input, errors })),
  };
  p.patches.push(...incident.patch);
  pending.forEach((e, i) => {
    e.status = "ready";
    e.repaired = true;
    e.output = proof[i].output;
  });
  p.audits.unshift(report);
  p.incident = null;
  return report;
}
export type PipelineSnapshot = Pipeline;
