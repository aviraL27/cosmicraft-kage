import { NextRequest, NextResponse } from "next/server";
import {
  list,
  create,
  authorize,
  change,
  rotate,
  ownerOf,
  newWorkspace,
  secret,
} from "@/lib/database";
import { approve, diagnose, ingest, type PipelineSnapshot } from "@/lib/store";
import { object } from "@/lib/schema";
import { infer } from "@/lib/contract";
import { llmConfigured, refine } from "@/lib/model";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ path: string[] }> };
const fail = (message: string, status: number) =>
  NextResponse.json({ error: message }, { status });
const sessionName = "driftguard_session";
const workspace = (req: NextRequest) =>
  ownerOf(req.cookies.get(sessionName)?.value || "");
const bearer = (req: Request) =>
  req.headers.get("authorization")?.match(/^Bearer ([\w-]+)$/i)?.[1] || "";
function session(req: NextRequest, key: string, data: unknown) {
  const res = NextResponse.json(data);
  res.headers.set("Cache-Control", "no-store");
  res.cookies.set(sessionName, key, {
    httpOnly: true,
    sameSite: "strict",
    secure:
      req.nextUrl.protocol === "https:" ||
      req.headers.get("x-forwarded-proto") === "https",
    path: "/",
    maxAge: key ? 2592000 : 0,
  });
  return res;
}
async function bodyOf(req: Request) {
  const reader = req.body?.getReader();
  if (!reader) return {};
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const part = await reader.read();
    if (part.done) break;
    size += part.value.length;
    if (size > 65536) {
      await reader.cancel();
      throw new Error("JSON exceeds 64 KiB");
    }
    chunks.push(part.value);
  }
  const data: unknown = JSON.parse(
    Buffer.concat(chunks).toString("utf8") || "{}",
  );
  if (!object(data)) throw new Error("Expected a JSON object");
  return data;
}
async function review(owner: string, p: PipelineSnapshot) {
  if (!llmConfigured() || !p.incident) return;
  const { id, revision } = p.incident;
  await refine(p);
  if (p.incident.revision === revision) return;
  change(owner, p.id, (current) => {
    if (current.incident?.id === id && current.incident.revision === revision)
      current.incident = p.incident;
  });
}
export async function GET(req: NextRequest, { params }: Context) {
  const { path } = await params;
  const owner = workspace(req);
  if (path.join("/") === "workspace")
    return NextResponse.json({ id: owner ?? null });
  if (!owner) return fail("Open your workspace first", 401);
  const rows = list(owner);
  if (path.join("/") === "pipelines") return NextResponse.json(rows);
  if (path.length === 3 && path[0] === "incidents" && path[2] === "audit") {
    const report = rows
      .flatMap((p) => p.audits)
      .find((a) => a.incident === path[1]);
    if (report)
      return NextResponse.json(report, {
        headers: {
          "Content-Disposition":
            "attachment; filename=repair-" + report.incident + ".json",
        },
      });
  }
  return fail("Unknown resource", 404);
}
export async function POST(req: NextRequest, { params }: Context) {
  const { path } = await params;
  const [resource, id, action] = path;
  if (
    !req.headers
      .get("content-type")
      ?.toLowerCase()
      .startsWith("application/json")
  )
    return fail("Send application/json", 415);
  try {
    const body = await bodyOf(req);
    if (resource === "webhooks" && path.length === 2) {
      const owner = authorize(id, "producer", bearer(req));
      if (!owner) return fail("Invalid source credential", 401);
      const { event, p } = change(owner, id, (p) => ({
        event: ingest(p, body),
        p,
      }));
      if (event.status === "quarantined") await review(owner, p);
      return NextResponse.json(
        { id: event.id, status: event.status, errors: event.errors },
        { status: 202 },
      );
    }
    if (resource === "outbox" && path.length === 3) {
      const owner = authorize(id, "consumer", bearer(req));
      if (!owner) return fail("Invalid destination credential", 401);
      if (action === "claim") {
        const item = change(owner, id, (p) => {
          const now = Date.now();
          const e = p.events.findLast(
            (e) => e.status === "ready" && (!e.lease || e.lease.until <= now),
          );
          if (!e) return null;
          e.lease = { receipt: secret(), until: now + 60000 };
          return { id: e.id, payload: e.output, receipt: e.lease.receipt };
        });
        return NextResponse.json({ event: item });
      }
      if (action === "ack") {
        change(owner, id, (p) => {
          const e = p.events.find((e) => e.id === body.id);
          if (
            !e ||
            typeof body.receipt !== "string" ||
            e.lease?.receipt !== body.receipt
          )
            throw new Error("Delivery receipt changed");
          e.status = "delivered";
          e.deliveredAt ??= Date.now();
        });
        return NextResponse.json({ ok: true });
      }
      return fail("Unknown action", 404);
    }
    if (req.headers.get("sec-fetch-site") === "cross-site")
      return fail("Open the console on this origin", 403);
    if (path.join("/") === "workspace/create") {
      const w = newWorkspace();
      return session(req, w.key, w);
    }
    if (path.join("/") === "demo/start") {
      const w = newWorkspace();
      const sample = {
        order_id: "ord_1001",
        customer_email: "maya@northwind.example",
        amount_cents: 4900,
        currency: "usd",
      };
      const pipe = create(
        w.id,
        "Checkout API",
        "Fulfillment CRM",
        infer(sample),
      );
      change(w.id, pipe.id, (p) => {
        const first = ingest(p, {
          order_id: "ord_1001",
          customer_email: "maya@northwind.example",
          amount_cents: 4900,
          currency: "usd",
        });
        first.status = "delivered";
        first.deliveredAt = Date.now();
        ingest(p, {
          order_id: "ord_1002",
          customer_email: "arjun@brightlane.example",
          amount_cents: 12500,
          currency: "usd",
        });
      });
      return session(req, w.key, { id: w.id, pipelineId: pipe.id });
    }
    if (path.join("/") === "workspace/open") {
      const key = String(body.key || ""),
        owner = ownerOf(key);
      if (!owner) return fail("Unknown workspace key", 401);
      return session(req, key, { id: owner });
    }
    if (path.join("/") === "workspace/close")
      return session(req, "", { ok: true });
    const owner = workspace(req);
    if (!owner) return fail("Open your workspace first", 401);
    if (path.join("/") === "pipelines") {
      const source = typeof body.source === "string" ? body.source.trim() : "",
        target = typeof body.target === "string" ? body.target.trim() : "";
      if (!source || !target || source.length > 80 || target.length > 80)
        return fail(
          "Enter source and destination names up to 80 characters",
          400,
        );
      return NextResponse.json(
        create(owner, source, target, infer(body.sample)),
        { status: 201 },
      );
    }
    if (
      resource === "pipelines" &&
      path.length === 3 &&
      action === "rotate" &&
      (body.role === "producer" || body.role === "consumer")
    )
      return NextResponse.json({ key: rotate(owner, id, body.role) });
    if (resource === "pipelines" && path.length === 3 && action === "simulate") {
      const preset = String(body.preset || "rename");
      const seq = Math.floor(1000 + Math.random() * 9000);
      const result = change(owner, id, (p) => {
        if (preset === "deliver") {
          let count = 0;
          const now = Date.now();
          for (const e of p.events) {
            if (e.status === "ready") {
              e.status = "delivered";
              e.deliveredAt ??= now;
              count++;
            }
          }
          return { delivered: count };
        }
        const payload =
          preset === "healthy"
            ? {
                order_id: `ord_${seq}`,
                customer_email: `buyer${seq}@northwind.example`,
                amount_cents: 6400,
                currency: "usd",
              }
            : preset === "camel"
              ? {
                  orderId: `ord_${seq}`,
                  customerEmail: `camel${seq}@northwind.example`,
                  amountCents: "7900",
                  currency: "usd",
                }
              : preset === "nested"
                ? {
                    order_id: `ord_${seq}`,
                    buyer: {
                      contact: { email: `nested${seq}@northwind.example` },
                    },
                    amount_cents: "14900",
                    currency: "usd",
                  }
                : {
                    order_id: `ord_${seq}`,
                    buyer_email: `renamed${seq}@northwind.example`,
                    amount_cents: 4900,
                    currency: "usd",
                  };
        const event = ingest(p, payload);
        return { event, p };
      });
      if ("delivered" in result) {
        return NextResponse.json({ ok: true, delivered: result.delivered });
      }
      if (result.event.status === "quarantined") await review(owner, result.p);
      return NextResponse.json({
        ok: true,
        id: result.event.id,
        status: result.event.status,
        errors: result.event.errors,
      });
    }
    if (resource === "incidents" && path.length === 3) {
      const p = list(owner).find((p) => p.incident?.id === id);
      if (!p) return fail("Unknown open incident", 404);
      if (action === "approve")
        return NextResponse.json(
          change(owner, p.id, (current) =>
            approve(current, body.revision, owner),
          ),
        );
      if (action === "diagnose") {
        const updated = change(owner, p.id, (current) => {
          if (
            !current.incident ||
            current.incident.id !== id ||
            body.revision !== current.incident.revision
          )
            throw new Error("Proposal changed");
          diagnose(
            current,
            body.patch,
            body.patch === undefined ? "Deterministic rules" : "Operator edit",
          );
          return current;
        });
        if (body.patch === undefined) await review(owner, updated);
        return NextResponse.json({ ok: true });
      }
    }
    return fail("Unknown route", 404);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Request failed";
    if (
      msg.includes("SQLITE") ||
      msg.includes("database") ||
      msg.includes("ENOENT") ||
      msg.includes("EACCES")
    )
      return fail("Workspace storage unavailable", 503);
    return fail(
      msg,
      msg.includes("changed") || msg.startsWith("Every event")
        ? 409
        : msg === "Unknown pipeline"
          ? 404
          : 400,
    );
  }
}
