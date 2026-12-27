import {
  pipelines,
  requirePipeline,
  ingest,
  inject,
  approve,
  reset,
  diagnose,
  preview,
} from "@/lib/store";
import { presets } from "@/lib/presets";
import { refine } from "@/lib/model";
import { object } from "@/lib/schema";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ path: string[] }> };
const failure = (message: string, status: number) =>
  Response.json({ error: message }, { status });
export async function GET(_: Request, { params }: Context) {
  const { path } = await params;
  if (path.join("/") === "pipelines") return Response.json(pipelines);
  if (path.length === 3 && path[0] === "incidents" && path[2] === "audit") {
    const report = pipelines
      .flatMap((p) => p.audits)
      .find((a) => a.incident === path[1]);
    if (report)
      return Response.json(report, {
        headers: {
          "Content-Disposition":
            "attachment; filename=driftguard-" + report.incident + ".json",
        },
      });
  }
  return failure("Unknown resource", 404);
}
export async function POST(req: Request, { params }: Context) {
  const { path } = await params;
  try {
    const raw = await req.text();
    const body = raw ? JSON.parse(raw) : {};
    if (!object(body)) return failure("Expected a JSON object", 400);
    const [resource, id, action] = path;
    if (path.join("/") === "preview") return Response.json(preview());
    if (resource === "webhooks" && path.length === 2) {
      if (!raw) return failure("Expected a webhook payload", 400);
      const p = requirePipeline(id);
      const event = ingest(p, body);
      if (event.errors.length) await refine(p);
      return Response.json(event, { status: event.errors.length ? 202 : 200 });
    }
    if (path.length !== 3) return failure("Unknown route", 404);
    if (resource === "pipelines") {
      const p = requirePipeline(id);
      if (action === "reset") reset(p);
      else if (action === "inject") {
        const preset = presets.find((s) => s === body.preset);
        if (!preset) return failure("Unknown drift preset", 400);
        inject(p, preset);
        await refine(p);
      } else return failure("Unknown action", 404);
      return Response.json(p);
    }
    if (resource === "incidents") {
      const p = pipelines.find((p) => p.incident?.id === id);
      if (!p) return failure("Incident is closed or unknown", 404);
      if (action === "approve") return Response.json(approve(p, body.revision));
      if (action === "diagnose") {
        if (body.patch !== undefined && body.revision !== p.incident?.revision)
          return failure("Proposal changed", 409);
        diagnose(
          p,
          body.patch,
          body.patch === undefined ? "Deterministic rules" : "Operator edit",
        );
        if (body.patch === undefined) await refine(p);
        return Response.json(p.incident);
      }
    }
    return failure("Unknown route", 404);
  } catch (e) {
    const message = e instanceof Error ? e.message : "Request failed";
    return failure(
      message,
      message === "Unknown pipeline"
        ? 404
        : message.startsWith("Proposal") || message.startsWith("Every event")
          ? 409
          : 400,
    );
  }
}
