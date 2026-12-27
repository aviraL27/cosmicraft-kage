import { sampleFor, specs, type Preset } from "./presets";
import { validate, type Payload } from "./schema";
import { apply, checkPatch, type Op } from "./transform";
import { synthesize } from "./synthesizer";

type Event = {
  id: string;
  at: number;
  input: Payload;
  output: Payload;
  errors: string[];
  status: "delivered" | "quarantined" | "replayed";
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
function initialize(spec: (typeof specs)[number]) {
  return {
    ...spec,
    events: [] as Event[],
    patches: [] as Op[],
    incident: null as Incident | null,
    audits: [] as Report[],
  };
}
type Pipeline = ReturnType<typeof initialize>;
const scope = globalThis as typeof globalThis & { driftguard?: Pipeline[] };
export const pipelines = (scope.driftguard ??= specs.map((spec) => {
  const pipeline = initialize(spec);
  for (let i = 0; i < 4; i++) ingest(pipeline, sampleFor(spec));
  return pipeline;
}));
export function requirePipeline(id: string) {
  const p = pipelines.find((p) => p.id === id);
  if (!p) throw new Error("Unknown pipeline");
  return p;
}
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
  const patch =
    candidate === undefined
      ? synthesize(
          queue(p).map((e) => apply(e.input, p.patches, p.schema)),
          p.schema,
        )
      : candidate;
  if (!checkPatch(patch, p.schema))
    throw new Error("Invalid transform operations");
  incident.patch = patch;
  incident.proof = verify(p, patch);
  incident.revision++;
  incident.trace = [
    "Detected contract drift",
    "Quarantined input",
    "Diagnosed invalid fields",
    "Synthesized patch · " + source,
    incident.proof.every((r) => !r.errors.length)
      ? "Sandbox verified"
      : "Sandbox verification failed",
  ].map((label, index) => ({
    label,
    at: index < 2 ? incident.opened : Date.now(),
  }));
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
    status: errors.length ? "quarantined" : "delivered",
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
export function inject(p: Pipeline, preset: Preset) {
  for (let i = 0; i < 6; i++) ingest(p, sampleFor(p, preset));
}
export function preview() {
  const pipeline = initialize(specs[0]);
  inject(pipeline, "rename");
  return pipeline;
}
export function approve(p: Pipeline, revision: unknown) {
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
    approver: "Sandbox operator",
    patch: structuredClone(incident.patch),
    proof,
    inputs: pending.map(({ id, input, errors }) => ({ id, input, errors })),
  };
  p.patches.push(...incident.patch);
  pending.forEach((e, i) => {
    e.status = "replayed";
    e.output = proof[i].output;
  });
  p.audits.unshift(report);
  p.incident = null;
  return report;
}
export function reset(p: Pipeline) {
  Object.assign(p, initialize(p), { audits: p.audits });
  ingest(p, sampleFor(p));
}
export type PipelineSnapshot = Pipeline;
